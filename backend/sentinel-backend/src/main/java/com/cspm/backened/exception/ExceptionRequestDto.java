package com.cspm.backened.exception;

import java.time.LocalDateTime;

public record ExceptionRequestDto(
        Long id,
        String reason,
        String status,
        LocalDateTime requestedAt,
        LocalDateTime expiresAt,
        FindingSummaryDto finding,
        UserSummaryDto requestedBy
) {
    public record FindingSummaryDto(
            Long id,
            String title,
            String description,
            String severity,
            String status,
            String ruleId,
            Long accountId,
            String accountName
    ) {}

    public record UserSummaryDto(
            Long id,
            String email,
            String name,
            String role
    ) {}

    public static ExceptionRequestDto from(ExceptionRequest req) {
        FindingSummaryDto findingDto = null;
        if (req.getFinding() != null) {
            var f = req.getFinding();
            Long accId = null;
            String accName = null;
            if (f.getCloudResource() != null && f.getCloudResource().getCloudAccount() != null) {
                accId = f.getCloudResource().getCloudAccount().getId();
                accName = f.getCloudResource().getCloudAccount().getAccountName();
            }
            findingDto = new FindingSummaryDto(
                    f.getId(),
                    f.getTitle(),
                    f.getDescription(),
                    f.getSeverity(),
                    f.getStatus(),
                    f.getRuleId(),
                    accId,
                    accName
            );
        }

        UserSummaryDto userDto = null;
        if (req.getRequestedBy() != null) {
            var u = req.getRequestedBy();
            userDto = new UserSummaryDto(
                    u.getId(),
                    u.getEmail(),
                    u.getName(),
                    u.getRole()
            );
        }

        return new ExceptionRequestDto(
                req.getId(),
                req.getReason(),
                req.getStatus(),
                req.getRequestedAt(),
                req.getExpiresAt(),
                findingDto,
                userDto
        );
    }
}
