package com.querymind.connection;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.HexFormat;
import java.util.Locale;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/**
 * Workspace-scoped database connection metadata and AEAD-encrypted credential envelope (C5).
 */
@Entity
@Table(name = "database_connections")
public class DatabaseConnectionEntity {

    @Id
    @Column(name = "id", length = 36, nullable = false, updatable = false)
    private String id;

    @Column(name = "workspace_id", length = 36, nullable = false, updatable = false)
    private String workspaceId;

    @Column(name = "owner_user_id", length = 36, nullable = false, updatable = false)
    private String ownerUserId;

    @Column(name = "label", length = 120, nullable = false)
    private String label;

    @Enumerated(EnumType.STRING)
    @Column(name = "engine", length = 20, nullable = false)
    private DatabaseEngine engine;

    @Column(name = "host", length = 255, nullable = false)
    private String host;

    @JdbcTypeCode(SqlTypes.NUMERIC)
    @Column(name = "port", nullable = false)
    private int port;

    @Column(name = "database_or_service", length = 128, nullable = false)
    private String databaseOrService;

    @Enumerated(EnumType.STRING)
    @Column(name = "oracle_service_mode", length = 20)
    private OracleServiceMode oracleServiceMode;

    @Enumerated(EnumType.STRING)
    @Column(name = "ssl_mode", length = 20, nullable = false)
    private SslMode sslMode;

    @Column(name = "default_schema", length = 128)
    private String defaultSchema;

    @Column(name = "username", length = 128, nullable = false)
    private String username;

    @Column(name = "encrypted_password", length = 1024, nullable = false)
    private String encryptedPassword;

    @Column(name = "encryption_iv", length = 64, nullable = false)
    private String encryptionIv;

    @JdbcTypeCode(SqlTypes.NUMERIC)
    @Column(name = "config_version", nullable = false)
    private long configVersion;

    @Column(name = "target_fingerprint", length = 128, nullable = false)
    private String targetFingerprint;

    @Column(name = "created_at", nullable = false, updatable = false)
    private OffsetDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt;

    protected DatabaseConnectionEntity() {
    }

    public DatabaseConnectionEntity(
            String id,
            String workspaceId,
            String ownerUserId,
            String label,
            DatabaseEngine engine,
            String host,
            int port,
            String databaseOrService,
            OracleServiceMode oracleServiceMode,
            SslMode sslMode,
            String defaultSchema,
            String username,
            String encryptedPassword,
            String encryptionIv
    ) {
        this.id = id;
        this.workspaceId = workspaceId;
        this.ownerUserId = ownerUserId;
        this.label = label;
        this.engine = engine;
        this.host = host;
        this.port = port;
        this.databaseOrService = databaseOrService;
        this.oracleServiceMode = oracleServiceMode;
        this.sslMode = sslMode;
        this.defaultSchema = defaultSchema;
        this.username = username;
        this.encryptedPassword = encryptedPassword;
        this.encryptionIv = encryptionIv;
        this.configVersion = 1L;
        this.targetFingerprint = computeFingerprint(
                engine, host, port, databaseOrService, oracleServiceMode, sslMode, defaultSchema, username
        );
    }

    public static String computeFingerprint(
            DatabaseEngine engine,
            String host,
            int port,
            String databaseOrService,
            OracleServiceMode oracleServiceMode,
            SslMode sslMode,
            String defaultSchema,
            String username
    ) {
        String canonical = String.join(
                "|",
                engine.name(),
                host.trim().toLowerCase(Locale.ROOT),
                Integer.toString(port),
                databaseOrService.trim(),
                oracleServiceMode != null ? oracleServiceMode.name() : "",
                sslMode.name(),
                defaultSchema != null ? defaultSchema.trim() : "",
                username.trim()
        );
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(digest.digest(canonical.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 unavailable", ex);
        }
    }

    public void applyUpdate(
            String label,
            String host,
            int port,
            String databaseOrService,
            OracleServiceMode oracleServiceMode,
            SslMode sslMode,
            String defaultSchema,
            String username,
            String newEncryptedPassword,
            String newEncryptionIv
    ) {
        this.label = label;
        this.host = host;
        this.port = port;
        this.databaseOrService = databaseOrService;
        this.oracleServiceMode = oracleServiceMode;
        this.sslMode = sslMode;
        this.defaultSchema = defaultSchema;
        this.username = username;
        if (newEncryptedPassword != null && newEncryptionIv != null) {
            this.encryptedPassword = newEncryptedPassword;
            this.encryptionIv = newEncryptionIv;
        }
        this.configVersion = this.configVersion + 1L;
        this.targetFingerprint = computeFingerprint(
                this.engine, host, port, databaseOrService, oracleServiceMode, sslMode, defaultSchema, username
        );
    }

    @PrePersist
    void onCreate() {
        OffsetDateTime now = OffsetDateTime.now(ZoneOffset.UTC);
        this.createdAt = now;
        this.updatedAt = now;
    }

    @PreUpdate
    void onUpdate() {
        this.updatedAt = OffsetDateTime.now(ZoneOffset.UTC);
    }

    public String getId() {
        return id;
    }

    public String getWorkspaceId() {
        return workspaceId;
    }

    public String getOwnerUserId() {
        return ownerUserId;
    }

    public String getLabel() {
        return label;
    }

    public DatabaseEngine getEngine() {
        return engine;
    }

    public String getHost() {
        return host;
    }

    public int getPort() {
        return port;
    }

    public String getDatabaseOrService() {
        return databaseOrService;
    }

    public OracleServiceMode getOracleServiceMode() {
        return oracleServiceMode;
    }

    public SslMode getSslMode() {
        return sslMode;
    }

    public String getDefaultSchema() {
        return defaultSchema;
    }

    public String getUsername() {
        return username;
    }

    public String getEncryptedPassword() {
        return encryptedPassword;
    }

    public String getEncryptionIv() {
        return encryptionIv;
    }

    public long getConfigVersion() {
        return configVersion;
    }

    public String getTargetFingerprint() {
        return targetFingerprint;
    }

    public OffsetDateTime getCreatedAt() {
        return createdAt;
    }

    public OffsetDateTime getUpdatedAt() {
        return updatedAt;
    }
}
