package com.querymind.ai;

/**
 * Provider-agnostic inference request supporting server-managed QueryMind API or request-scoped BYOK.
 */
public record AiGenerationRequest(
        String aiMode,
        String systemPrompt,
        String userPrompt,
        String byokProviderType,
        String byokBaseUrl,
        String byokApiKey,
        String byokModel
) {
}
