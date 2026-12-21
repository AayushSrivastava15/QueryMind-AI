package com.querymind.query;

import jakarta.validation.constraints.Size;

public record CreateQuerySessionRequest(
        @Size(max = 160, message = "Session title must not exceed 160 characters.")
        String title
) {
}
