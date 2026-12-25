package com.querymind.savedquery;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record SaveQueryRequest(
        @NotBlank(message = "Workspace ID is required.")
        @Size(max = 36, message = "Workspace ID must not exceed 36 characters.")
        String workspaceId,

        @NotBlank(message = "Query name is required.")
        @Size(max = 120, message = "Query name must not exceed 120 characters.")
        String name,

        @NotBlank(message = "Database engine is required.")
        @Pattern(regexp = "POSTGRESQL|ORACLE", message = "engine must be POSTGRESQL or ORACLE.")
        String engine,

        @NotBlank(message = "SQL text is required.")
        @Size(max = 50000, message = "SQL text must not exceed 50000 characters.")
        String sql
) {
}
