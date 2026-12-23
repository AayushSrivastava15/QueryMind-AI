package com.querymind.ai.stream;

/**
 * Real backend workflow stages emitted over SSE during AI query generation and governance.
 */
public enum ActivityStage {
    UNDERSTANDING_REQUEST("Understanding your request"),
    INSPECTING_CONNECTION("Inspecting database connection"),
    GATHERING_SCHEMA("Gathering relevant schema information"),
    ANALYSING_TABLES("Analysing tables and relationships"),
    GENERATING_SQL("Generating SQL query"),
    VALIDATING_SQL("Validating SQL security and permissions"),
    AWAITING_APPROVAL("Awaiting user approval"),
    EXECUTING_QUERY("Executing query"),
    PROCESSING_RESULTS("Processing database results"),
    GENERATING_RESPONSE("Generating final response");

    private final String defaultLabel;

    ActivityStage(String defaultLabel) {
        this.defaultLabel = defaultLabel;
    }

    public String defaultLabel() {
        return defaultLabel;
    }
}
