package com.cspm.backened;

import com.cspm.backened.auth.AuthService;
import com.cspm.backened.auth.RegisterRequest;
import com.cspm.backened.org.Invitation;
import com.cspm.backened.org.Organization;
import com.cspm.backened.org.OrganizationService;
import com.cspm.backened.users.UserRepository;
import com.cspm.backened.users.user;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
public class OrganizationAndAuthTest {

    @Autowired
    private AuthService authService;

    @Autowired
    private OrganizationService organizationService;

    @Autowired
    private UserRepository userRepository;

    @Test
    @Transactional
    @DisplayName("User Registration automatically provisions Organization and ORG_ADMIN membership")
    void testRegistrationCreatesOrg() {
        String email = "orgtest_" + System.currentTimeMillis() + "@sentinel.local";
        RegisterRequest req = new RegisterRequest();
        req.setName("DevSecOps Lead");
        req.setEmail(email);
        req.setPassword("Password123!");

        user created = authService.register(req);
        assertNotNull(created.getId());
        assertEquals(email, created.getEmail());

        List<OrganizationService.OrgSummaryDto> orgs = organizationService.getMyOrganizations(email);
        assertFalse(orgs.isEmpty(), "User should have at least one organization after registration");
        assertEquals("ORG_ADMIN", orgs.get(0).role(), "Registered user should be ORG_ADMIN of their primary team");
    }

    @Test
    @Transactional
    @DisplayName("Password Reset Token Lifecycle: Creation, Validation, and Password Update")
    void testPasswordResetFlow() {
        String email = "resettest_" + System.currentTimeMillis() + "@sentinel.local";
        RegisterRequest req = new RegisterRequest();
        req.setName("Reset Tester");
        req.setEmail(email);
        req.setPassword("InitialPass123!");
        authService.register(req);

        // Request reset
        String token = authService.createPasswordResetToken(email);
        assertNotNull(token);
        assertNotEquals("TOKEN_REQUEST_RECEIVED", token);

        // Execute reset
        authService.resetPassword(token, "NewUpdatedPassword123!");

        // Token should now be spent
        assertThrows(RuntimeException.class, () -> authService.resetPassword(token, "AnotherPassword123!"));
    }

    @Test
    @Transactional
    @DisplayName("Organization Invitation & Member Join Lifecycle")
    void testOrganizationInvitationWorkflow() {
        // Create Org Owner
        String ownerEmail = "owner_" + System.currentTimeMillis() + "@sentinel.local";
        RegisterRequest ownerReq = new RegisterRequest();
        ownerReq.setName("Org Owner");
        ownerReq.setEmail(ownerEmail);
        ownerReq.setPassword("Password123!");
        authService.register(ownerReq);

        List<OrganizationService.OrgSummaryDto> orgs = organizationService.getMyOrganizations(ownerEmail);
        Long orgId = orgs.get(0).id();

        // Create second user
        String inviteeEmail = "invitee_" + System.currentTimeMillis() + "@sentinel.local";
        RegisterRequest inviteeReq = new RegisterRequest();
        inviteeReq.setName("Security Analyst");
        inviteeReq.setEmail(inviteeEmail);
        inviteeReq.setPassword("Password123!");
        authService.register(inviteeReq);

        // Owner invites second user
        Invitation invitation = organizationService.createInvitation(orgId, inviteeEmail, "SECURITY_ANALYST", ownerEmail);
        assertNotNull(invitation.getToken());
        assertEquals("PENDING", invitation.getStatus());

        // Invitee accepts
        OrganizationService.OrgSummaryDto acceptedOrg = organizationService.acceptInvitation(invitation.getToken(), inviteeEmail);
        assertEquals(orgId, acceptedOrg.id());
        assertEquals("SECURITY_ANALYST", acceptedOrg.role());

        // Verify membership list
        List<OrganizationService.MemberDto> members = organizationService.getMembers(orgId, ownerEmail);
        assertEquals(2, members.size());
    }
}
