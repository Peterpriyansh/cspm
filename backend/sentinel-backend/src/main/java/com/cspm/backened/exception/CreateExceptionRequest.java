package com.cspm.backened.exception;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.LocalDateTime;

public class CreateExceptionRequest {

    @NotBlank(message = "Exception reason is required")
    @Size(
            max = 2000,
            message = "Exception reason must not exceed 2000 characters"
    )
    private String reason;

    private LocalDateTime expiresAt;

    public CreateExceptionRequest() {
    }

    public String getReason() {
        return reason;
    }

    public void setReason(String reason) {
        this.reason = reason;
    }

    public LocalDateTime getExpiresAt() {
        return expiresAt;
    }

    public void setExpiresAt(LocalDateTime expiresAt) {
        this.expiresAt = expiresAt;
    }
}