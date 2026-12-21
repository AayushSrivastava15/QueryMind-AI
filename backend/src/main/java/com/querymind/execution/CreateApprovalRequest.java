package com.querymind.execution;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CreateApprovalRequest(
        @NotBlank(message = "SQL is required.")
        @Size(max = 32000, message = "SQL must not exceed 32,000 characters.")
        String sql,

        @Size(max = 36, message = "generatedQueryId must not exceed 36 characters.")
        String generatedQueryId
) {
}
