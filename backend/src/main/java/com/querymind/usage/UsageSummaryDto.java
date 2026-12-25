package com.querymind.usage;

/**
 * Aggregated server-side usage & trial credit balance summary for the authenticated user.
 */
public record UsageSummaryDto(
        boolean managedApiConfigured,
        int managedTrialLimit,
        long managedCreditsUsed,
        long managedCreditsRemaining,
        long byokTotalCalls,
        int activeByokKeys,
        int managedWorkspaces,
        int byokWorkspaces
) {
}
