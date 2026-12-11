package com.cspm.backened.exception;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/findings/{findingId}/exceptions")
public class ExceptionRequestController {

    private final ExceptionRequestService exceptionRequestService;

    public ExceptionRequestController(
            ExceptionRequestService exceptionRequestService) {

        this.exceptionRequestService = exceptionRequestService;
    }

    @PostMapping
    public ResponseEntity<?> createRequest(
            @PathVariable Long findingId,
            @Valid @RequestBody CreateExceptionRequest request,
            Authentication authentication) {

        if (authentication == null || authentication.getName() == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        try {
            ExceptionRequestDto exceptionRequest =
                    exceptionRequestService.createRequestDto(
                            findingId,
                            authentication.getName(),
                            request.getReason(),
                            request.getExpiresAt()
                    );

            return ResponseEntity
                    .status(HttpStatus.CREATED)
                    .body(exceptionRequest);

        } catch (RuntimeException e) {

            if (e.getMessage() != null && e.getMessage().toLowerCase().contains("access denied")) {
                return ResponseEntity
                        .status(HttpStatus.FORBIDDEN)
                        .body(java.util.Map.of("message", "Access denied"));
            }

            if ("Exception reason is required".equals(e.getMessage())
                    || "Expiration date must be in the future".equals(e.getMessage())
                    || "Cannot create exception for a resolved finding".equals(e.getMessage())) {
                return ResponseEntity
                        .status(HttpStatus.BAD_REQUEST)
                        .body(java.util.Map.of("message", e.getMessage()));
            }

            return ResponseEntity
                    .status(HttpStatus.NOT_FOUND)
                    .body(java.util.Map.of("message", e.getMessage()));
        }
    }

    @GetMapping
    public ResponseEntity<?> getRequestsForFinding(
            @PathVariable Long findingId,
            Authentication authentication) {

        if (authentication == null || authentication.getName() == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        try {
            List<ExceptionRequestDto> requests =
                    exceptionRequestService.getRequestsForFinding(
                            findingId,
                            authentication.getName()
                    );

            return ResponseEntity.ok(requests);

        } catch (RuntimeException e) {
            if (e.getMessage() != null && e.getMessage().toLowerCase().contains("access denied")) {
                return ResponseEntity
                        .status(HttpStatus.FORBIDDEN)
                        .body(java.util.Map.of("message", "Access denied"));
            }
            return ResponseEntity
                    .status(HttpStatus.NOT_FOUND)
                    .body(java.util.Map.of("message", e.getMessage()));
        }
    }
}
