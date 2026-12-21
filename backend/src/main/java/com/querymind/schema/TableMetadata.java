package com.querymind.schema;

import java.util.List;

/**
 * Canonical normalized table/view metadata across Oracle and PostgreSQL (C6).
 */
public record TableMetadata(
        String schemaName,
        String tableName,
        String tableType,
        String untrustedComment,
        List<ColumnMetadata> columns,
        List<ForeignKeyMetadata> foreignKeys
) {
    public TableMetadata {
        columns = columns == null ? List.of() : List.copyOf(columns);
        foreignKeys = foreignKeys == null ? List.of() : List.copyOf(foreignKeys);
    }

    public String qualifiedName() {
        if (schemaName == null || schemaName.isBlank()) {
            return tableName;
        }
        return schemaName + "." + tableName;
    }
}
