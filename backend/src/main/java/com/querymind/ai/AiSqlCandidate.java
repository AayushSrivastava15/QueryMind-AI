package com.querymind.ai;

import java.util.List;

/**
 * Untrusted structured output returned by the AI Gateway (C7) prior to C11/C12 governance.
 */
public record AiSqlCandidate(
        boolean needsClarification,
        List<String> clarificationQuestions,
        String sql,
        String explanation
) {
    public AiSqlCandidate {
        clarificationQuestions = clarificationQuestions == null ? List.of() : List.copyOf(clarificationQuestions);
    }
}
