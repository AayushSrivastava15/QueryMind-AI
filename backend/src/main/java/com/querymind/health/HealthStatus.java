package com.querymind.health;

/**
 * Non-sensitive health summary DTO returned by the health-check endpoint.
 */
public record HealthStatus(
        String status,
        String service,
        String version,
        String environment
) {
}
