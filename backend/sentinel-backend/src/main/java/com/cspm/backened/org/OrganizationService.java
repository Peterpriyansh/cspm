package com.cspm.backened.org;

import com.cspm.backened.audit.AuditLogService;
import com.cspm.backened.users.UserRepository;
import com.cspm.backened.users.user;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Service
public class OrganizationService {

    private final OrganizationRepository organizationRepository;
    private final OrganizationMembershipRepository membershipRepository;
    private final InvitationRepository invitationRepository;
    private final UserRepository userRepository;
    private final AuditLogService auditLogService;

    public OrganizationService(
            OrganizationRepository organizationRepository,
            OrganizationMembershipRepository membershipRepository,
            InvitationRepository invitationRepository,
            UserRepository userRepository,
            AuditLogService auditLogService) {
        this.organizationRepository = organizationRepository;
        this.membershipRepository = membershipRepository;
        this.invitationRepository = invitationRepository;
        this.userRepository = userRepository;
        this.auditLogService = auditLogService;
    }

    public record OrgSummaryDto(
            Long id,
            String name,
            String slug,
            String role,
            LocalDateTime joinedAt,
            int memberCount
    ) {}

    public record MemberDto(
            Long membershipId,
            Long userId,
            String name,
            String email,
            String role,
            LocalDateTime joinedAt
    ) {}

    public record InvitationDto(
            Long id,
            String email,
            String role,
            String status,
            String token,
            LocalDateTime expiresAt,
            LocalDateTime createdAt
    ) {}

    public List<OrgSummaryDto> getMyOrganizations(String userEmail) {
        user u = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new RuntimeException("User not found: " + userEmail));

        List<OrganizationMembership> memberships = membershipRepository.findByUser(u);

        return memberships.stream().map(m -> {
            Organization org = m.getOrganization();
            int count = membershipRepository.findByOrganization(org).size();
            return new OrgSummaryDto(
                    org.getId(),
                    org.getName(),
                    org.getSlug(),
                    m.getRole(),
                    m.getJoinedAt(),
                    count
            );
        }).toList();
    }

    @Transactional
    public Organization createOrganization(String name, String userEmail) {
        user u = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new RuntimeException("User not found: " + userEmail));

        String sanitized = (name != null && !name.isBlank()) ? name.trim() : "My Organization";
        String baseSlug = sanitized.toLowerCase().replaceAll("[^a-z0-9]", "-");
        String uniqueSlug = "org-" + u.getId() + "-" + (baseSlug.length() > 20 ? baseSlug.substring(0, 20) : baseSlug) + "-" + UUID.randomUUID().toString().substring(0, 6);

        Organization org = new Organization(sanitized, uniqueSlug);
        Organization savedOrg = organizationRepository.save(org);

        OrganizationMembership membership = new OrganizationMembership(savedOrg, u, "ORG_ADMIN");
        membershipRepository.save(membership);

        auditLogService.logAction(
                "ORG_CREATED",
                String.format("Created organization '%s' (%s)", savedOrg.getName(), savedOrg.getSlug()),
                u
        );

        return savedOrg;
    }

    public List<MemberDto> getMembers(Long orgId, String userEmail) {
        ensureMembership(orgId, userEmail);

        return membershipRepository.findByOrganization_Id(orgId).stream().map(m -> new MemberDto(
                m.getId(),
                m.getUser().getId(),
                m.getUser().getName(),
                m.getUser().getEmail(),
                m.getRole(),
                m.getJoinedAt()
        )).toList();
    }

    @Transactional
    public Invitation createInvitation(Long orgId, String email, String role, String userEmail) {
        OrganizationMembership callerMembership = ensureAdmin(orgId, userEmail);
        Organization org = callerMembership.getOrganization();

        String normalizedEmail = email.trim().toLowerCase();
        String assignedRole = (role != null && !role.isBlank()) ? role.trim().toUpperCase() : "VIEWER";

        // Check if already a member
        Optional<user> targetUserOpt = userRepository.findByEmail(normalizedEmail);
        if (targetUserOpt.isPresent() && membershipRepository.existsByOrganizationAndUser(org, targetUserOpt.get())) {
            throw new RuntimeException("User is already a member of this organization.");
        }

        String token = UUID.randomUUID().toString();
        Invitation invitation = new Invitation(
                org,
                normalizedEmail,
                assignedRole,
                token,
                LocalDateTime.now().plusDays(7)
        );

        Invitation saved = invitationRepository.save(invitation);

        auditLogService.logAction(
                "INVITATION_SENT",
                String.format("Invited '%s' with role %s to organization %s", normalizedEmail, assignedRole, org.getName()),
                callerMembership.getUser()
        );

        return saved;
    }

    public List<InvitationDto> getInvitations(Long orgId, String userEmail) {
        ensureAdmin(orgId, userEmail);

        return invitationRepository.findByOrganization_Id(orgId).stream()
                .filter(i -> "PENDING".equalsIgnoreCase(i.getStatus()))
                .map(i -> new InvitationDto(
                        i.getId(),
                        i.getEmail(),
                        i.getRole(),
                        i.getStatus(),
                        i.getToken(),
                        i.getExpiresAt(),
                        i.getCreatedAt()
                )).toList();
    }

    @Transactional
    public OrgSummaryDto acceptInvitation(String token, String userEmail) {
        Invitation invitation = invitationRepository.findByToken(token)
                .orElseThrow(() -> new RuntimeException("Invalid invitation token"));

        if (!"PENDING".equalsIgnoreCase(invitation.getStatus())) {
            throw new RuntimeException("Invitation is no longer valid: " + invitation.getStatus());
        }

        if (invitation.getExpiresAt().isBefore(LocalDateTime.now())) {
            invitation.setStatus("EXPIRED");
            invitationRepository.save(invitation);
            throw new RuntimeException("Invitation has expired");
        }

        user u = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new RuntimeException("User not found: " + userEmail));

        Organization org = invitation.getOrganization();

        if (membershipRepository.existsByOrganizationAndUser(org, u)) {
            invitation.setStatus("ACCEPTED");
            invitationRepository.save(invitation);
            throw new RuntimeException("User is already a member of this organization");
        }

        OrganizationMembership membership = new OrganizationMembership(org, u, invitation.getRole());
        membershipRepository.save(membership);

        invitation.setStatus("ACCEPTED");
        invitationRepository.save(invitation);

        auditLogService.logAction(
                "INVITATION_ACCEPTED",
                String.format("User %s joined organization %s as %s", u.getEmail(), org.getName(), invitation.getRole()),
                u
        );

        return new OrgSummaryDto(
                org.getId(),
                org.getName(),
                org.getSlug(),
                membership.getRole(),
                membership.getJoinedAt(),
                membershipRepository.findByOrganization(org).size()
        );
    }

    @Transactional
    public void removeMember(Long orgId, Long membershipId, String userEmail) {
        ensureAdmin(orgId, userEmail);

        OrganizationMembership target = membershipRepository.findById(membershipId)
                .orElseThrow(() -> new RuntimeException("Membership not found: " + membershipId));

        if (!target.getOrganization().getId().equals(orgId)) {
            throw new RuntimeException("Membership does not belong to this organization.");
        }

        if ("ORG_ADMIN".equalsIgnoreCase(target.getRole())) {
            long adminCount = membershipRepository.findByOrganization_Id(orgId).stream()
                    .filter(m -> "ORG_ADMIN".equalsIgnoreCase(m.getRole()))
                    .count();
            if (adminCount <= 1) {
                throw new RuntimeException("Cannot remove the sole Organization Administrator.");
            }
        }

        membershipRepository.delete(target);
    }

    @Transactional
    public MemberDto updateMemberRole(Long orgId, Long membershipId, String newRole, String userEmail) {
        ensureAdmin(orgId, userEmail);

        OrganizationMembership target = membershipRepository.findById(membershipId)
                .orElseThrow(() -> new RuntimeException("Membership not found: " + membershipId));

        if (!target.getOrganization().getId().equals(orgId)) {
            throw new RuntimeException("Membership does not belong to this organization.");
        }

        String validRole = newRole != null ? newRole.trim().toUpperCase() : "VIEWER";
        target.setRole(validRole);
        OrganizationMembership saved = membershipRepository.save(target);

        return new MemberDto(
                saved.getId(),
                saved.getUser().getId(),
                saved.getUser().getName(),
                saved.getUser().getEmail(),
                saved.getRole(),
                saved.getJoinedAt()
        );
    }

    private OrganizationMembership ensureMembership(Long orgId, String userEmail) {
        return membershipRepository.findByOrganization_IdAndUser_Email(orgId, userEmail)
                .orElseThrow(() -> new RuntimeException("Access denied: User is not a member of organization " + orgId));
    }

    private OrganizationMembership ensureAdmin(Long orgId, String userEmail) {
        OrganizationMembership m = ensureMembership(orgId, userEmail);
        user u = m.getUser();
        boolean isPlatformAdmin = "ADMIN".equalsIgnoreCase(u.getRole());
        boolean isOrgAdmin = "ORG_ADMIN".equalsIgnoreCase(m.getRole());

        if (!isPlatformAdmin && !isOrgAdmin) {
            throw new RuntimeException("Access denied: Organization Administrator permission required.");
        }
        return m;
    }
}
