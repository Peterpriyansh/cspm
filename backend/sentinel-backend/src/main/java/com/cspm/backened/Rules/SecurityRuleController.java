package com.cspm.backened.Rules;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping({"/api/security-rules", "/api/rules"})
public class SecurityRuleController {

    private final SecurityRuleService securityRuleService;

    public SecurityRuleController(
            SecurityRuleService securityRuleService) {

        this.securityRuleService = securityRuleService;
    }

    @PostMapping
    public ResponseEntity<SecurityRuleResponse> createRule(
            @Valid @RequestBody CreateSecurityRuleRequest request) {

        SecurityRule rule =
                securityRuleService.createRule(
                        request.getRuleId(),
                        request.getName(),
                        request.getDescription(),
                        request.getSeverity(),
                        request.getResourceType()
                );

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(toResponse(rule));
    }

    @GetMapping
    public ResponseEntity<List<SecurityRuleResponse>> getAllRules() {

        List<SecurityRuleResponse> rules =
                securityRuleService
                        .getAllRules()
                        .stream()
                        .map(this::toResponse)
                        .toList();

        return ResponseEntity.ok(rules);
    }

    @GetMapping("/{ruleId}")
    public ResponseEntity<SecurityRuleResponse> getRule(
            @PathVariable String ruleId) {

        SecurityRule rule =
                securityRuleService.getRule(ruleId);

        return ResponseEntity.ok(toResponse(rule));
    }

    private SecurityRuleResponse toResponse(
            SecurityRule rule) {

        return new SecurityRuleResponse(
                rule.getId(),
                rule.getRuleId(),
                rule.getName(),
                rule.getDescription(),
                rule.getSeverity(),
                rule.getResourceType(),
                rule.isEnabled()
        );
    }
}