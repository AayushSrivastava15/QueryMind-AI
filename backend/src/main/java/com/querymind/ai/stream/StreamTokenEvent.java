package com.querymind.ai.stream;

/**
 * Incremental token delta emitted while the AI provider is generating structured output.
 */
public record StreamTokenEvent(
        String field,
        String delta,
        String timestamp
) {
}
