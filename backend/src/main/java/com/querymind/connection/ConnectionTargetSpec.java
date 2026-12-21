package com.querymind.connection;

/**
 * Validated, SSRF-checked discrete target specification used to configure an isolated pool.
 */
public record ConnectionTargetSpec(
        String workspaceId,
        String connectionId,
        long configVersion,
        DatabaseEngine engine,
        String host,
        String pinnedIp,
        int port,
        String databaseOrService,
        OracleServiceMode oracleServiceMode,
        SslMode sslMode,
        String defaultSchema,
        String username
) {
}
