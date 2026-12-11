package com.cspm.backened.settings;

import com.cspm.backened.audit.AuditLogService;
import com.cspm.backened.users.UserRepository;
import com.cspm.backened.users.user;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.*;

@RestController
@RequestMapping("/api/settings")
public class SettingsController {

    private final UserSettingsRepository settingsRepository;
    private final UserRepository userRepository;
    private final AuditLogService auditLogService;

    public SettingsController(
            UserSettingsRepository settingsRepository,
            UserRepository userRepository,
            AuditLogService auditLogService) {
        this.settingsRepository = settingsRepository;
        this.userRepository = userRepository;
        this.auditLogService = auditLogService;
    }

    public record SettingFieldDto(
            String key,
            String label,
            String kind,
            Object value,
            List<String> options
    ) {}

    public record UpdateSettingsRequest(
            String name,
            String timezone,
            Boolean mfa,
            String session,
            Boolean critEmail,
            Boolean scanDone,
            Boolean digest,
            String freq,
            Boolean autoNew,
            String threshold,
            String framework
    ) {}

    @GetMapping
    public ResponseEntity<Map<String, List<SettingFieldDto>>> getSettings(Authentication authentication) {
        if (authentication == null || authentication.getName() == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        String email = authentication.getName();
        user currentUser = userRepository.findByEmail(email).orElse(null);
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        UserSettings s = settingsRepository.findByUser(currentUser)
                .orElseGet(() -> settingsRepository.save(new UserSettings(currentUser)));

        Map<String, List<SettingFieldDto>> result = new LinkedHashMap<>();

        result.put("Profile", List.of(
                new SettingFieldDto("name", "Display Name", "text", s.getDisplayName(), null),
                new SettingFieldDto("email", "Email Address", "text", currentUser.getEmail(), null),
                new SettingFieldDto("tz", "Time Zone", "select", s.getTimezone(), List.of("UTC", "Asia/Kolkata", "America/New_York", "Europe/London"))
        ));

        result.put("Security", List.of(
                new SettingFieldDto("mfa", "Require MFA for Sentinel Login", "toggle", s.isRequireMfa(), null),
                new SettingFieldDto("session", "Session Timeout", "select", s.getSessionTimeoutMinutes() + " minutes", List.of("15 minutes", "30 minutes", "60 minutes"))
        ));

        result.put("Notifications", List.of(
                new SettingFieldDto("critEmail", "Alert on Critical Findings", "toggle", s.isCritAlertEmail(), null),
                new SettingFieldDto("scanDone", "Notify on Scan Completion", "toggle", s.isScanDoneNotify(), null),
                new SettingFieldDto("digest", "Weekly Security Digest", "toggle", s.isWeeklyDigest(), null)
        ));

        result.put("Scanning", List.of(
                new SettingFieldDto("freq", "Scheduled Scan Cadence", "select", s.getScanCadence(), List.of("Hourly", "Daily", "Weekly")),
                new SettingFieldDto("autoNew", "Scan newly connected accounts automatically", "toggle", s.isAutoScanNewAccounts(), null)
        ));

        result.put("Risk", List.of(
                new SettingFieldDto("threshold", "Alert Severity Threshold", "select", s.getAlertSeverityThreshold(), List.of("Critical only", "High and above", "Medium and above")),
                new SettingFieldDto("weightExposure", "Prioritize Internet Exposed Resources", "toggle", true, null)
        ));

        result.put("Compliance", List.of(
                new SettingFieldDto("framework", "Primary Benchmark", "select", s.getPrimaryBenchmark(), List.of("CIS AWS Foundations v3.0.0", "NIST CSF", "SOC 2")),
                new SettingFieldDto("coverage", "Minimum Target Compliance", "select", "85%", List.of("75%", "85%", "95%"))
        ));

        result.put("Appearance", List.of(
                new SettingFieldDto("theme", "Interface Theme", "select", "Dark Mode", List.of("Dark Mode")),
                new SettingFieldDto("density", "Table Display Density", "select", "Comfortable", List.of("Comfortable", "Compact"))
        ));

        return ResponseEntity.ok(result);
    }

    @PutMapping
    public ResponseEntity<Map<String, Object>> updateSettings(
            @RequestBody Map<String, Object> payload,
            Authentication authentication) {
        if (authentication == null || authentication.getName() == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        String email = authentication.getName();
        user currentUser = userRepository.findByEmail(email).orElse(null);
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        UserSettings s = settingsRepository.findByUser(currentUser)
                .orElseGet(() -> new UserSettings(currentUser));

        // Update fields if present in flat payload or categorized payload
        if (payload.containsKey("name") && payload.get("name") != null) {
            s.setDisplayName(payload.get("name").toString());
        }
        if (payload.containsKey("tz") && payload.get("tz") != null) {
            s.setTimezone(payload.get("tz").toString());
        }
        if (payload.containsKey("mfa")) {
            s.setRequireMfa(Boolean.parseBoolean(payload.get("mfa").toString()));
        }
        if (payload.containsKey("session") && payload.get("session") != null) {
            String val = payload.get("session").toString().replace(" minutes", "");
            try { s.setSessionTimeoutMinutes(Integer.parseInt(val)); } catch (Exception ignored) {}
        }
        if (payload.containsKey("critEmail")) {
            s.setCritAlertEmail(Boolean.parseBoolean(payload.get("critEmail").toString()));
        }
        if (payload.containsKey("scanDone")) {
            s.setScanDoneNotify(Boolean.parseBoolean(payload.get("scanDone").toString()));
        }
        if (payload.containsKey("digest")) {
            s.setWeeklyDigest(Boolean.parseBoolean(payload.get("digest").toString()));
        }
        if (payload.containsKey("freq") && payload.get("freq") != null) {
            s.setScanCadence(payload.get("freq").toString());
        }
        if (payload.containsKey("autoNew")) {
            s.setAutoScanNewAccounts(Boolean.parseBoolean(payload.get("autoNew").toString()));
        }
        if (payload.containsKey("threshold") && payload.get("threshold") != null) {
            s.setAlertSeverityThreshold(payload.get("threshold").toString());
        }
        if (payload.containsKey("framework") && payload.get("framework") != null) {
            s.setPrimaryBenchmark(payload.get("framework").toString());
        }

        settingsRepository.save(s);

        try {
            auditLogService.logAction(
                    "UPDATE_SETTINGS",
                    "User updated security and platform preferences.",
                    currentUser
            );
        } catch (Exception ignored) {}

        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "User settings updated and persisted successfully."
        ));
    }
}
