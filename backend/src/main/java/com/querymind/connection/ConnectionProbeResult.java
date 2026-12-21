package com.querymind.connection;

public record ConnectionProbeResult(
        boolean reachable,
        DatabaseEngine engine,
        String serverVersion,
        long latencyMs,
        String message
) {
}
