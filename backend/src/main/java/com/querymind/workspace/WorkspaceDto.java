package com.querymind.workspace;

import java.time.OffsetDateTime;

/**
 * Public workspace summary DTO returned by Workspace APIs.
 */
public record WorkspaceDto(
        String id,
        String name,
        String aiModePreference,
        String environment,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt
) {
    public WorkspaceDto(
            String id,
            String name,
            String aiModePreference,
            OffsetDateTime createdAt,
            OffsetDateTime updatedAt
    ) {
        this(id, name, aiModePreference, "Development", createdAt, updatedAt);
    }

    public static WorkspaceDto from(WorkspaceEntity entity) {
        return new WorkspaceDto(
                entity.getId(),
                entity.getName(),
                entity.getAiModePreference(),
                entity.getEnvironment(),
                entity.getCreatedAt(),
                entity.getUpdatedAt()
        );
    }
}
