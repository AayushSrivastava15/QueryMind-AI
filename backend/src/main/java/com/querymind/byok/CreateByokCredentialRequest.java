package com.querymind.byok;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CreateByokCredentialRequest(
        @NotBlank(message = "Label is required.")
        @Size(max = 120, message = "Label must not exceed 120 characters.")
        String label,

        @NotBlank(message = "Provider type is required.")
        String providerType,

        @Size(max = 500, message = "Base URL must not exceed 500 characters.")
        String baseUrl,

        @NotBlank(message = "Model name is required.")
        @Size(max = 120, message = "Model name must not exceed 120 characters.")
        String modelName,

        @NotBlank(message = "API key is required.")
        @Size(max = 512, message = "API key must not exceed 512 characters.")
        String apiKey,

        Boolean setAsActive
) {
}
