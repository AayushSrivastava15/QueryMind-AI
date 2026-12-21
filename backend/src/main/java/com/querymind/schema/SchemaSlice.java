package com.querymind.schema;

import com.querymind.connection.DatabaseEngine;
import java.util.List;

/**
 * Minimal FK-expanded subset of SchemaGraph selected for an NL-to-SQL prompt (C6).
 */
public record SchemaSlice(
        DatabaseEngine engine,
        int totalTablesInSchema,
        List<TableMetadata> relevantTables
) {
    public SchemaSlice {
        relevantTables = relevantTables == null ? List.of() : List.copyOf(relevantTables);
    }
}
