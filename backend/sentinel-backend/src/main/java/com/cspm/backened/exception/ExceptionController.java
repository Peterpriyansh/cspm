package com.cspm.backened.exception;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/exceptions")
public class ExceptionController {

    private final ExceptionRequestService exceptionRequestService;

    public ExceptionController(ExceptionRequestService exceptionRequestService) {
        this.exceptionRequestService = exceptionRequestService;
    }

    @GetMapping
    public ResponseEntity<List<ExceptionRequestDto>> getMyAccountExceptions(
            @RequestParam(required = false) Long accountId,
            Authentication authentication) {
        if (authentication == null || authentication.getName() == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        List<ExceptionRequestDto> list = exceptionRequestService.getExceptionsForUserAccount(
                authentication.getName(),
                accountId
        );
        return ResponseEntity.ok(list);
    }

    @PutMapping("/{exceptionId}/status")
    public ResponseEntity<ExceptionRequestDto> updateExceptionStatus(
            @PathVariable Long exceptionId,
            @RequestParam String status,
            Authentication authentication) {
        if (authentication == null || authentication.getName() == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        ExceptionRequestDto updated = exceptionRequestService.updateStatusDto(
                exceptionId,
                authentication.getName(),
                status
        );
        return ResponseEntity.ok(updated);
    }
}
