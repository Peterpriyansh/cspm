package com.cspm.backened.users;

import com.cspm.backened.audit.AuditLogService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/users")
@CrossOrigin(origins = "*")
public class UserController {

    private final UserRepository userRepository;
    private final AuditLogService auditLogService;

    public UserController(UserRepository userRepository, AuditLogService auditLogService) {
        this.userRepository = userRepository;
        this.auditLogService = auditLogService;
    }

    public record UserDto(Long id, String email, String name, String role) {}

    @GetMapping
    public ResponseEntity<List<UserDto>> getUsers(Authentication authentication) {
        if (authentication == null || authentication.getName() == null) {
            return ResponseEntity.status(org.springframework.http.HttpStatus.UNAUTHORIZED).build();
        }
        List<UserDto> users = userRepository.findAll().stream()
                .map(u -> new UserDto(
                        u.getId(),
                        u.getEmail(),
                        u.getName() != null ? u.getName() : u.getEmail(),
                        u.getRole() != null ? u.getRole() : "USER"
                ))
                .toList();

        return ResponseEntity.ok(users);
    }

    @PutMapping("/{id}/role")
    public ResponseEntity<?> updateUserRole(
            @PathVariable Long id,
            @RequestBody Map<String, String> body,
            Authentication authentication) {
        if (authentication == null || authentication.getName() == null) {
            return ResponseEntity.status(org.springframework.http.HttpStatus.UNAUTHORIZED).build();
        }
        String newRole = body.get("role");
        if (newRole == null || (!newRole.equalsIgnoreCase("ADMIN") && !newRole.equalsIgnoreCase("USER"))) {
            return ResponseEntity.badRequest().body(Map.of("message", "Role must be either ADMIN or USER"));
        }

        String targetRole = newRole.toUpperCase().trim();

        return userRepository.findById(id).map(targetUser -> {
            String oldRole = targetUser.getRole();

            // Safety check: Do not allow demoting the last active administrator
            if ("ADMIN".equalsIgnoreCase(oldRole) && "USER".equalsIgnoreCase(targetRole)) {
                long adminCount = userRepository.countByRole("ADMIN");
                if (adminCount <= 1) {
                    return ResponseEntity.badRequest().body(Map.of("message", "Cannot demote the sole active administrator in the system."));
                }
            }

            targetUser.setRole(targetRole);
            user saved = userRepository.save(targetUser);

            String actorEmail = authentication != null ? authentication.getName() : "ADMIN";
            user actor = userRepository.findByEmail(actorEmail).orElse(null);

            auditLogService.logAction(
                    "USER_ROLE_UPDATED",
                    String.format("Updated role for user '%s' from %s to %s by admin '%s'",
                            targetUser.getEmail(), oldRole, targetRole, actorEmail),
                    actor
            );

            return ResponseEntity.ok(new UserDto(saved.getId(), saved.getEmail(), saved.getName(), saved.getRole()));
        }).orElse(ResponseEntity.notFound().build());
    }
}
