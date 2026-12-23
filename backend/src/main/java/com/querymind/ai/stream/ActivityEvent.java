package com.querymind.ai.stream;

import java.time.Instant;

/**
 * Structured execution event emitted over SSE so clients display real backend
 * progress,
 * timestamps, and durations without fake loading states or leaking internal
 * prompts/credentials.
 */
public record ActivityEvent(
                String id,
                String stage,
                String label,
                String message,
                ActivityEventStatus status,
                Instant timestamp,
                Long durationMs) {
        public static ActivityEvent of(
                        ActivityStage stage,
                        ActivityEventStatus status,
                        String message,
                        Long durationMs) {
                return new ActivityEvent(
                                stage.name().toLowerCase(),
                                stage.name(),
                                stage.defaultLabel(),
                                message,
                                status,
                                Instant.now(),
                                durationMs);
        }
}
