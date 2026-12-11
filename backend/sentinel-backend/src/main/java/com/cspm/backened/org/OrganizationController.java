package com.cspm.backened.org;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/org")
public class OrganizationController {

    private final OrganizationService organizationService;

    public OrganizationController(OrganizationService organizationService) {
        this.organizationService = organizationService;
    }

    @GetMapping("/my")
    public ResponseEntity<List<OrganizationService.OrgSummaryDto>> getMyOrganizations(Authentication authentication) {
        if (authentication == null || authentication.getName() == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        return ResponseEntity.ok(organizationService.getMyOrganizations(authentication.getName()));
    }

    @PostMapping
    public ResponseEntity<?> createOrganization(
            @RequestBody Map<String, String> body,
            Authentication authentication) {
        if (authentication == null || authentication.getName() == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        String name = body.get("name");
        Organization org = organizationService.createOrganization(name, authentication.getName());
        return ResponseEntity.status(HttpStatus.CREATED).body(org);
    }

    @GetMapping("/{id}/members")
    public ResponseEntity<List<OrganizationService.MemberDto>> getMembers(
            @PathVariable Long id,
            Authentication authentication) {
        if (authentication == null || authentication.getName() == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        return ResponseEntity.ok(organizationService.getMembers(id, authentication.getName()));
    }

    @PostMapping("/{id}/invitations")
    public ResponseEntity<?> createInvitation(
            @PathVariable Long id,
            @RequestBody Map<String, String> body,
            Authentication authentication) {
        if (authentication == null || authentication.getName() == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        String email = body.get("email");
        if (email == null || email.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Email is required"));
        }

        String role = body.getOrDefault("role", "VIEWER");
        Invitation inv = organizationService.createInvitation(id, email, role, authentication.getName());
        return ResponseEntity.status(HttpStatus.CREATED).body(inv);
    }

    @GetMapping("/{id}/invitations")
    public ResponseEntity<List<OrganizationService.InvitationDto>> getInvitations(
            @PathVariable Long id,
            Authentication authentication) {
        if (authentication == null || authentication.getName() == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        return ResponseEntity.ok(organizationService.getInvitations(id, authentication.getName()));
    }

    @PostMapping("/invitations/{token}/accept")
    public ResponseEntity<?> acceptInvitation(
            @PathVariable String token,
            Authentication authentication) {
        if (authentication == null || authentication.getName() == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        try {
            OrganizationService.OrgSummaryDto org = organizationService.acceptInvitation(token, authentication.getName());
            return ResponseEntity.ok(org);
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
        }
    }

    @DeleteMapping("/{id}/members/{membershipId}")
    public ResponseEntity<?> removeMember(
            @PathVariable Long id,
            @PathVariable Long membershipId,
            Authentication authentication) {
        if (authentication == null || authentication.getName() == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        organizationService.removeMember(id, membershipId, authentication.getName());
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/{id}/members/{membershipId}/role")
    public ResponseEntity<?> updateMemberRole(
            @PathVariable Long id,
            @PathVariable Long membershipId,
            @RequestBody Map<String, String> body,
            Authentication authentication) {
        if (authentication == null || authentication.getName() == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        String newRole = body.get("role");
        if (newRole == null || newRole.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Role is required"));
        }

        OrganizationService.MemberDto updated = organizationService.updateMemberRole(id, membershipId, newRole, authentication.getName());
        return ResponseEntity.ok(updated);
    }
}
