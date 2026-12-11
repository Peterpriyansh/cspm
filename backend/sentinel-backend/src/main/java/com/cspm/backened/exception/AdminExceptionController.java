package com.cspm.backened.exception;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/admin/exceptions")
public class AdminExceptionController {

    private final ExceptionRequestService exceptionRequestService;

    public AdminExceptionController(
            ExceptionRequestService exceptionRequestService) {

        this.exceptionRequestService = exceptionRequestService;
    }

    @GetMapping
    public ResponseEntity<List<ExceptionRequestDto>> getAllRequests(
            @RequestParam(required = false) Long accountId,
            Authentication authentication) {

        List<ExceptionRequestDto> requests =
                exceptionRequestService.getAllRequestDtos(
                        authentication.getName(),
                        accountId
                );

        return ResponseEntity.ok(requests);
    }

    @PutMapping("/{exceptionId}/status")
    public ResponseEntity<ExceptionRequestDto> updateStatus(
            @PathVariable Long exceptionId,
            @RequestParam String status,
            Authentication authentication) {

        ExceptionRequestDto updatedRequest =
                exceptionRequestService.updateStatusDto(
                        exceptionId,
                        authentication.getName(),
                        status.toUpperCase()
                );

        return ResponseEntity.ok(updatedRequest);
    }
}
