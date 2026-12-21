package com.querymind.governance;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record SqlValidateRequest(
        @NotBlank(message = "SQL is required.")
        @Size(max = 32000, message = "SQL must not exceed 32,000 characters.")
        String sql
) {
}
