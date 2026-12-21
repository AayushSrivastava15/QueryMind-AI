package com.querymind.ai;

/**
 * Provider-replaceable AI Gateway boundary (Component 7, ADR-002).
 */
public interface AiGateway {

    AiSqlCandidate generateSqlCandidate(AiGenerationRequest request);
}
