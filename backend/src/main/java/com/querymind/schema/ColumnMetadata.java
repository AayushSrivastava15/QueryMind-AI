package com.querymind.schema;

/**
 * Canonical column metadata. Any catalog comment is treated as untrusted external data (ADR-006).
 */
public record ColumnMetadata(
        String name,
        String dataType,
        boolean nullable,
        boolean primaryKey,
        String untrustedComment
) {
}
