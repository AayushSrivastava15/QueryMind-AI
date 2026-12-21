package com.querymind.query;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * Validated NL-to-SQL turn request. Optional BYOK fields are transient per-request and never persisted or logged.
 */
public record GenerateSqlRequest(
        @NotBlank(message = "Natural-language question is required.")
        @Size(max = 4000, message = "Question must not exceed 4,000 characters.")
        String prompt,

        @Size(max = 1000, message = "Error context must not exceed 1,000 characters.")
        String errorFeedback,

        @Pattern(regexp = "OPENAI_COMPATIBLE|GEMINI", message = "byokProviderType must be OPENAI_COMPATIBLE or GEMINI.")
        String byokProviderType,

        @Size(max = 300, message = "byokBaseUrl must not exceed 300 characters.")
        String byokBaseUrl,

        @Size(max = 512, message = "byokApiKey must not exceed 512 characters.")
        String byokApiKey,

        @Size(max = 120, message = "byokModel must not exceed 120 characters.")
        String byokModel
) {
}
