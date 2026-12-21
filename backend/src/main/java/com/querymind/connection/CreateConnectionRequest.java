package com.querymind.connection;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Discrete, structured connection creation/test DTO (raw TNS or multi-host URLs are prohibited).
 */
public record CreateConnectionRequest(
        @NotBlank(message = "Connection label is required.")
        @Size(max = 120, message = "Connection label must not exceed 120 characters.")
        String label,

        @NotNull(message = "Database engine is required.")
        DatabaseEngine engine,

        @NotBlank(message = "Host is required.")
        @Size(max = 255, message = "Host must not exceed 255 characters.")
        String host,

        @NotNull(message = "Port is required.")
        @Min(value = 1, message = "Port must be between 1 and 65535.")
        @Max(value = 65535, message = "Port must be between 1 and 65535.")
        Integer port,

        @NotBlank(message = "Database name or Oracle service/SID is required.")
        @Size(max = 128, message = "Database or service name must not exceed 128 characters.")
        String databaseOrService,

        OracleServiceMode oracleServiceMode,

        @NotNull(message = "SSL mode is required.")
        SslMode sslMode,

        @Size(max = 128, message = "Default schema must not exceed 128 characters.")
        String defaultSchema,

        @NotBlank(message = "Username is required.")
        @Size(max = 128, message = "Username must not exceed 128 characters.")
        String username,

        @NotBlank(message = "Password is required.")
        @Size(max = 512, message = "Password must not exceed 512 characters.")
        String password
) {
}
