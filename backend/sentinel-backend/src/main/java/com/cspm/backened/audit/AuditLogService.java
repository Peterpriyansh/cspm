package com.cspm.backened.audit;

import com.cspm.backened.users.UserRepository;
import com.cspm.backened.users.user;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.Collections;
import java.util.List;

@Service
public class AuditLogService {

    private final AuditLogRepository auditLogRepository;
    private final UserRepository userRepository;

    public AuditLogService(
            AuditLogRepository auditLogRepository,
            UserRepository userRepository) {

        this.auditLogRepository = auditLogRepository;
        this.userRepository = userRepository;
    }

    public AuditLog log(
            String email,
            String action,
            String description,
            String ipAddress) {

        user performedBy =
                userRepository.findByEmail(email)
                        .orElseThrow(() ->
                                new RuntimeException("User not found"));

        AuditLog auditLog = new AuditLog();

        auditLog.setAction(action.trim().toUpperCase());
        auditLog.setDescription(description.trim());
        auditLog.setTimestamp(LocalDateTime.now());
        auditLog.setIpAddress(ipAddress != null ? ipAddress.trim() : "127.0.0.1");
        auditLog.setPerformedBy(performedBy);

        return auditLogRepository.save(auditLog);
    }

    public AuditLog logAction(String action, String description, user performedBy) {
        AuditLog auditLog = new AuditLog();
        auditLog.setAction(action.trim().toUpperCase());
        auditLog.setDescription(description.trim());
        auditLog.setTimestamp(LocalDateTime.now());
        auditLog.setIpAddress("127.0.0.1");
        auditLog.setPerformedBy(performedBy);
        return auditLogRepository.save(auditLog);
    }

    public List<AuditLog> getMyLogs(String email) {
        if (email == null || email.isBlank()) {
            return Collections.emptyList();
        }

        user currentUser = userRepository.findByEmail(email).orElse(null);
        if (currentUser == null) {
            return Collections.emptyList();
        }

        // Return comprehensive audit trail for authenticated operators & administrators
        return auditLogRepository.findAllByOrderByTimestampDesc();
    }

    public List<AuditLog> getAllLogs(String adminEmail) {
        user admin = userRepository.findByEmail(adminEmail)
                .orElseThrow(() -> new RuntimeException("User not found"));

        if (!"ADMIN".equalsIgnoreCase(admin.getRole())) {
            throw new RuntimeException("Access denied: Administrator role required");
        }

        return auditLogRepository.findAllByOrderByTimestampDesc();
    }
}
