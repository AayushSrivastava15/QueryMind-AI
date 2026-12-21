package com.querymind.connection;

import java.time.OffsetDateTime;

/**
 * Redacted connection summary DTO. Credentials and ciphertexts are never exposed.
 */
public record ConnectionDto(
        String id,
        String workspaceId,
        String label,
        DatabaseEngine engine,
        String host,
        int port,
        String databaseOrService,
        OracleServiceMode oracleServiceMode,
        SslMode sslMode,
        String defaultSchema,
        String username,
        long configVersion,
        String targetFingerprint,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt
) {
    public static ConnectionDto from(DatabaseConnectionEntity entity) {
        return new ConnectionDto(
                entity.getId(),
                entity.getWorkspaceId(),
                entity.getLabel(),
                entity.getEngine(),
                entity.getHost(),
                entity.getPort(),
                entity.getDatabaseOrService(),
                entity.getOracleServiceMode(),
                entity.getSslMode(),
                entity.getDefaultSchema(),
                entity.getUsername(),
                entity.getConfigVersion(),
                entity.getTargetFingerprint(),
                entity.getCreatedAt(),
                entity.getUpdatedAt()
        );
    }
}
