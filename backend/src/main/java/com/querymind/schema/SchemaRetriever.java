package com.querymind.schema;

/**
 * Pluggable relevant-schema retrieval strategy (ADR-006).
 */
public interface SchemaRetriever {

    SchemaSlice retrieve(SchemaGraph graph, String naturalLanguagePrompt, int maxTables);
}
