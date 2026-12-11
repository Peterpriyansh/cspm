package com.cspm.backened.audit;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/audit-logs")
public class AuditLogController {

    private final AuditLogService auditLogService;

    public AuditLogController(AuditLogService auditLogService) {
        this.auditLogService = auditLogService;
    }

    @GetMapping
    public ResponseEntity<List<AuditLog>> getMyLogs(Authentication authentication) {
        if (authentication == null || authentication.getName() == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        List<AuditLog> logs = auditLogService.getMyLogs(authentication.getName());
        return ResponseEntity.ok(logs);
    }

    @GetMapping("/admin")
    public ResponseEntity<List<AuditLog>> getAllLogs(Authentication authentication) {
        if (authentication == null || authentication.getName() == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        List<AuditLog> logs = auditLogService.getAllLogs(authentication.getName());
        return ResponseEntity.ok(logs);
    }
}
