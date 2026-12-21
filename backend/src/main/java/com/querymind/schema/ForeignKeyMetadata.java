package com.querymind.schema;

public record ForeignKeyMetadata(
        String constraintName,
        String sourceColumn,
        String targetSchema,
        String targetTable,
        String targetColumn
) {
}
