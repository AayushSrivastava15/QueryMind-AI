package com.querymind.savedquery;

import java.time.OffsetDateTime;

public record SavedQueryDto(
        String id,
        String workspaceId,
        String name,
        String engine,
        String sql,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt
) {
    public static SavedQueryDto from(SavedQueryEntity entity) {
        return new SavedQueryDto(
                entity.getId(),
                entity.getWorkspaceId(),
                entity.getName(),
                entity.getEngine(),
                entity.getSqlText(),
                entity.getCreatedAt(),
                entity.getUpdatedAt()
        );
    }
}
