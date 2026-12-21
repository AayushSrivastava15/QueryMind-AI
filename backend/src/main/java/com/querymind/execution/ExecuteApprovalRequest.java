package com.querymind.execution;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ExecuteApprovalRequest(
        @NotBlank(message = "idempotencyKey is required.")
        @Size(max = 128, message = "idempotencyKey must not exceed 128 characters.")
        String idempotencyKey
) {
}
