package com.cspm.backened.config;

import com.cspm.backened.org.OrganizationMembershipRepository;
import com.cspm.backened.users.UserRepository;
import com.cspm.backened.users.user;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api")
public class MeController {

    private final UserRepository userRepository;
    private final OrganizationMembershipRepository membershipRepository;

    public MeController(UserRepository userRepository, OrganizationMembershipRepository membershipRepository) {
        this.userRepository = userRepository;
        this.membershipRepository = membershipRepository;
    }

    public record OrgBrief(Long id, String name, String slug, String role) {}

    public record MeResponse(
            Long id,
            String name,
            String email,
            String role,
            List<OrgBrief> organizations
    ) {}

    @GetMapping("/me")
    public ResponseEntity<?> getCurrentUser(Authentication authentication) {
        if (authentication == null || authentication.getName() == null) {
            return ResponseEntity.status(401).body(java.util.Map.of("message", "Unauthorized"));
        }

        String email = authentication.getName();
        user currentUser = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("User not found"));

        List<OrgBrief> orgs = membershipRepository.findByUser(currentUser).stream()
                .map(m -> new OrgBrief(
                        m.getOrganization().getId(),
                        m.getOrganization().getName(),
                        m.getOrganization().getSlug(),
                        m.getRole()
                ))
                .toList();

        return ResponseEntity.ok(
                new MeResponse(
                        currentUser.getId(),
                        currentUser.getName(),
                        currentUser.getEmail(),
                        currentUser.getRole(),
                        orgs
                )
        );
    }
}
