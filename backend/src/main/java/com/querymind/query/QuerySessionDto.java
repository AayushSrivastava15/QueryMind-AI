package com.querymind.query;

import java.time.OffsetDateTime;
import java.util.List;

public record QuerySessionDto(
        String id,
        String workspaceId,
        String connectionId,
        String title,
        String status,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt,
        List<GeneratedQueryDto> queries
) {
    public QuerySessionDto {
        queries = queries == null ? List.of() : List.copyOf(queries);
    }

    public static QuerySessionDto summary(QuerySessionEntity entity) {
        return new QuerySessionDto(
                entity.getId(),
                entity.getWorkspaceId(),
                entity.getConnectionId(),
                entity.getTitle(),
                entity.getStatus(),
                entity.getCreatedAt(),
                entity.getUpdatedAt(),
                List.of()
        );
    }
}
