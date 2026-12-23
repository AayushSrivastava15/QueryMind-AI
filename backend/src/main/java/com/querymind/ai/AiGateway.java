package com.querymind.ai;

import java.util.function.BiConsumer;
import java.util.function.BooleanSupplier;

/**
 * Provider-replaceable AI Gateway boundary (Component 7, ADR-002).
 */
public interface AiGateway {

    AiSqlCandidate generateSqlCandidate(AiGenerationRequest request);

    /**
     * Streams structured field deltas ({@code sql}, {@code explanation}, {@code clarification})
     * from the provider in real time while honouring cooperative cancellation.
     * Falls back to a single non-streaming call for test doubles or custom adapters.
     */
    default AiSqlCandidate streamSqlCandidate(
            AiGenerationRequest request,
            BiConsumer<String, String> onFieldDelta,
            BooleanSupplier cancelled
    ) {
        AiSqlCandidate candidate = generateSqlCandidate(request);
        if (onFieldDelta != null && !cancelled.getAsBoolean()) {
            if (candidate.needsClarification()) {
                for (String q : candidate.clarificationQuestions()) {
                    onFieldDelta.accept("clarification", q + "\n");
                }
            } else {
                if (candidate.sql() != null && !candidate.sql().isEmpty()) {
                    onFieldDelta.accept("sql", candidate.sql());
                }
                if (candidate.explanation() != null && !candidate.explanation().isEmpty()) {
                    onFieldDelta.accept("explanation", candidate.explanation());
                }
            }
        }
        return candidate;
    }
}
