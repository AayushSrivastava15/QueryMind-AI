package com.querymind.ai.stream;

/**
 * Execution status of a structured AI workflow activity event.
 */
public enum ActivityEventStatus {
    PENDING,
    RUNNING,
    COMPLETED,
    FAILED,
    CANCELLED
}
