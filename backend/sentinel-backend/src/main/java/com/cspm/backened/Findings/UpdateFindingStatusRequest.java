package com.cspm.backened.Findings;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public class UpdateFindingStatusRequest {

    @NotBlank(message = "Finding status is required")
    @Size(max = 50, message = "Finding status must not exceed 50 characters")
    private String status;

    public UpdateFindingStatusRequest() {
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }
}