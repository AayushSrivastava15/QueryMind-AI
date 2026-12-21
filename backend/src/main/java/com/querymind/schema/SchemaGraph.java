package com.querymind.schema;

import com.querymind.connection.DatabaseEngine;
import java.time.OffsetDateTime;
import java.util.List;

/**
 * Partitioned canonical schema graph for a single (workspaceId, connectionId, configVersion).
 */
public record SchemaGraph(
        String workspaceId,
        String connectionId,
        long configVersion,
        DatabaseEngine engine,
        OffsetDateTime introspectedAt,
        List<TableMetadata> tables
) {
    public SchemaGraph {
        tables = tables == null ? List.of() : List.copyOf(tables);
    }
}
