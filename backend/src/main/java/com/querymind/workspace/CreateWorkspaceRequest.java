package com.querymind.workspace;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * Validated request payload for creating a workspace.
 */
public record CreateWorkspaceRequest(
        @NotBlank(message = "Workspace name is required.")
        @Size(max = 120, message = "Workspace name must not exceed 120 characters.")
        String name,

        @Pattern(regexp = "QUERYMIND_API|BYOK", message = "aiModePreference must be QUERYMIND_API or BYOK.")
        String aiModePreference,

        @Pattern(regexp = "Development|Staging|Production", message = "environment must be Development, Staging, or Production.")
        String environment
) {
    public CreateWorkspaceRequest(String name, String aiModePreference) {
        this(name, aiModePreference, null);
    }
}
