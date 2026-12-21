package com.querymind.governance;

import java.util.List;

/**
 * Deterministic AST validation and policy governance result (C11 / C12, ADR-003).
 */
public record SqlGovernanceResult(
        boolean valid,
        PolicyDecisionType decision,
        SqlOperationType operationType,
        String canonicalSql,
        String astHash,
        String violationCode,
        String summary,
        List<String> warnings,
        List<String> referencedTables,
        int appliedSelectRowCap
) {
    public SqlGovernanceResult {
        warnings = warnings == null ? List.of() : List.copyOf(warnings);
        referencedTables = referencedTables == null ? List.of() : List.copyOf(referencedTables);
    }

    public static SqlGovernanceResult deny(
            SqlOperationType opType,
            String violationCode,
            String summary,
            List<String> referencedTables
    ) {
        return new SqlGovernanceResult(
                false,
                PolicyDecisionType.DENY,
                opType,
                null,
                null,
                violationCode,
                summary,
                List.of(summary),
                referencedTables,
                0
        );
    }
}
