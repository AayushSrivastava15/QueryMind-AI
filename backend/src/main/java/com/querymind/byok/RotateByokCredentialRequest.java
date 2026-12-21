package com.querymind.byok;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record RotateByokCredentialRequest(
        @NotBlank(message = "New API key is required.")
        @Size(max = 512, message = "API key must not exceed 512 characters.")
        String apiKey,

        @Size(max = 120, message = "Model name must not exceed 120 characters.")
        String modelName,

        @Size(max = 500, message = "Base URL must not exceed 500 characters.")
        String baseUrl
) {
}
