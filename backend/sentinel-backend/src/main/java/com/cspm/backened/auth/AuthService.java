package com.cspm.backened.auth;

import com.cspm.backened.audit.AuditLogService;
import com.cspm.backened.org.Organization;
import com.cspm.backened.org.OrganizationMembership;
import com.cspm.backened.org.OrganizationMembershipRepository;
import com.cspm.backened.org.OrganizationRepository;
import com.cspm.backened.users.user;
import com.cspm.backened.users.UserRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.Optional;
import java.util.UUID;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final OrganizationRepository organizationRepository;
    private final OrganizationMembershipRepository membershipRepository;
    private final PasswordResetTokenRepository passwordResetTokenRepository;
    private final AuditLogService auditLogService;

    public AuthService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            OrganizationRepository organizationRepository,
            OrganizationMembershipRepository membershipRepository,
            PasswordResetTokenRepository passwordResetTokenRepository,
            AuditLogService auditLogService) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.organizationRepository = organizationRepository;
        this.membershipRepository = membershipRepository;
        this.passwordResetTokenRepository = passwordResetTokenRepository;
        this.auditLogService = auditLogService;
    }

    @Transactional
    public user register(RegisterRequest request) {
        String normalizedEmail = request.getEmail().trim().toLowerCase();
        if (userRepository.existsByEmail(normalizedEmail)) {
            throw new RuntimeException("Email already registered");
        }

        user newUser = new user();
        String displayName = request.getName() != null && !request.getName().isBlank() ? request.getName().trim() : "Sentinel User";
        newUser.setName(displayName);
        newUser.setEmail(normalizedEmail);
        newUser.setPassword(passwordEncoder.encode(request.getPassword()));
        newUser.setRole("USER");

        user savedUser = userRepository.save(newUser);

        // Provision default tenant organization & ORG_ADMIN membership
        try {
            String orgName = displayName + "'s Organization";
            String slug = "org-" + savedUser.getId() + "-" + UUID.randomUUID().toString().substring(0, 8);
            Organization org = new Organization(orgName, slug);
            Organization savedOrg = organizationRepository.save(org);

            OrganizationMembership membership = new OrganizationMembership(savedOrg, savedUser, "ORG_ADMIN");
            membershipRepository.save(membership);
        } catch (Exception e) {
            // Non-fatal if organization already exists in edge case
        }

        try {
            auditLogService.logAction(
                    "USER_REGISTERED",
                    String.format("User %s successfully registered.", normalizedEmail),
                    savedUser
            );
        } catch (Exception ignored) {}

        return savedUser;
    }

    public user login(LoginRequest request) {
        String normalizedEmail = request.getEmail() != null ? request.getEmail().trim().toLowerCase() : "";
        user user = userRepository.findByEmail(normalizedEmail)
                .orElseThrow(() -> new RuntimeException("Invalid email or password"));

        if (!passwordEncoder.matches(request.getPassword(), user.getPassword())) {
            throw new RuntimeException("Invalid email or password");
        }

        try {
            auditLogService.logAction(
                    "USER_LOGIN",
                    String.format("User %s logged in successfully.", normalizedEmail),
                    user
            );
        } catch (Exception ignored) {}

        return user;
    }

    public String generateToken(user user) {
        return jwtService.generateToken(user);
    }

    @Transactional
    public String createPasswordResetToken(String email) {
        String normalized = email != null ? email.trim().toLowerCase() : "";
        Optional<user> userOpt = userRepository.findByEmail(normalized);
        if (userOpt.isEmpty()) {
            return "TOKEN_REQUEST_RECEIVED";
        }

        user u = userOpt.get();
        String token = UUID.randomUUID().toString();
        PasswordResetToken resetToken = new PasswordResetToken(
                u,
                token,
                LocalDateTime.now().plusHours(1)
        );
        passwordResetTokenRepository.save(resetToken);

        try {
            auditLogService.logAction(
                    "PASSWORD_RESET_REQUESTED",
                    String.format("Password reset token generated for %s", normalized),
                    u
            );
        } catch (Exception ignored) {}

        return token;
    }

    @Transactional
    public void resetPassword(String token, String newPassword) {
        if (newPassword == null || newPassword.trim().length() < 8) {
            throw new RuntimeException("Password must be at least 8 characters");
        }

        PasswordResetToken resetToken = passwordResetTokenRepository.findByToken(token)
                .orElseThrow(() -> new RuntimeException("Invalid or expired password reset token"));

        if (resetToken.isUsed()) {
            throw new RuntimeException("This password reset token has already been used");
        }

        if (resetToken.getExpiresAt().isBefore(LocalDateTime.now())) {
            throw new RuntimeException("Password reset token has expired");
        }

        user u = resetToken.getUser();
        u.setPassword(passwordEncoder.encode(newPassword.trim()));
        userRepository.save(u);

        resetToken.setUsed(true);
        passwordResetTokenRepository.save(resetToken);

        try {
            auditLogService.logAction(
                    "PASSWORD_RESET_COMPLETED",
                    String.format("Password successfully reset for %s", u.getEmail()),
                    u
            );
        } catch (Exception ignored) {}
    }
}
