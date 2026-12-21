package com.querymind.byok;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Lob;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "byok_credentials")
public class ByokCredentialEntity {

    @Id
    @Column(name = "id", nullable = false, length = 36)
    private String id;

    @Column(name = "workspace_id", nullable = false, length = 36)
    private String workspaceId;

    @Column(name = "owner_user_id", nullable = false, length = 36)
    private String ownerUserId;

    @Column(name = "label", nullable = false, length = 120)
    private String label;

    @Column(name = "provider_type", nullable = false, length = 30)
    private String providerType;

    @Column(name = "base_url", length = 500)
    private String baseUrl;

    @Column(name = "model_name", nullable = false, length = 120)
    private String modelName;

    @Column(name = "key_fingerprint", nullable = false, length = 64)
    private String keyFingerprint;

    @Column(name = "masked_hint", nullable = false, length = 32)
    private String maskedHint;

    @Lob
    @Column(name = "encrypted_api_key", nullable = false)
    private String encryptedApiKey;

    @Column(name = "encryption_iv", nullable = false, length = 64)
    private String encryptionIv;

    @JdbcTypeCode(SqlTypes.NUMERIC)
    @Column(name = "is_active", nullable = false)
    private int active;

    @Column(name = "status", nullable = false, length = 20)
    private String status;

    @JdbcTypeCode(SqlTypes.NUMERIC)
    @Column(name = "usage_count", nullable = false)
    private long usageCount;

    @Column(name = "last_used_at")
    private Instant lastUsedAt;

    @Column(name = "last_used_status", length = 20)
    private String lastUsedStatus;

    @Column(name = "last_error_code", length = 64)
    private String lastErrorCode;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @Column(name = "revoked_at")
    private Instant revokedAt;

    protected ByokCredentialEntity() {
    }

    public ByokCredentialEntity(
            String id,
            String workspaceId,
            String ownerUserId,
            String label,
            String providerType,
            String baseUrl,
            String modelName,
            String keyFingerprint,
            String maskedHint,
            String encryptedApiKey,
            String encryptionIv,
            boolean active
    ) {
        Instant now = Instant.now();
        this.id = id != null ? id : UUID.randomUUID().toString();
        this.workspaceId = workspaceId;
        this.ownerUserId = ownerUserId;
        this.label = label;
        this.providerType = providerType;
        this.baseUrl = baseUrl;
        this.modelName = modelName;
        this.keyFingerprint = keyFingerprint;
        this.maskedHint = maskedHint;
        this.encryptedApiKey = encryptedApiKey;
        this.encryptionIv = encryptionIv;
        this.active = active ? 1 : 0;
        this.status = "ACTIVE";
        this.usageCount = 0L;
        this.createdAt = now;
        this.updatedAt = now;
    }

    public String getId() { return id; }
    public String getWorkspaceId() { return workspaceId; }
    public String getOwnerUserId() { return ownerUserId; }
    public String getLabel() { return label; }
    public String getProviderType() { return providerType; }
    public String getBaseUrl() { return baseUrl; }
    public String getModelName() { return modelName; }
    public String getKeyFingerprint() { return keyFingerprint; }
    public String getMaskedHint() { return maskedHint; }
    public String getEncryptedApiKey() { return encryptedApiKey; }
    public String getEncryptionIv() { return encryptionIv; }
    public boolean isActive() { return active == 1; }
    public String getStatus() { return status; }
    public long getUsageCount() { return usageCount; }
    public Instant getLastUsedAt() { return lastUsedAt; }
    public String getLastUsedStatus() { return lastUsedStatus; }
    public String getLastErrorCode() { return lastErrorCode; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public Instant getRevokedAt() { return revokedAt; }

    public void setActive(boolean active) {
        this.active = active ? 1 : 0;
        this.updatedAt = Instant.now();
    }

    public void rotateSecret(
            String newFingerprint,
            String newMaskedHint,
            String newCiphertext,
            String newIv,
            String newModelName,
            String newBaseUrl
    ) {
        this.keyFingerprint = newFingerprint;
        this.maskedHint = newMaskedHint;
        this.encryptedApiKey = newCiphertext;
        this.encryptionIv = newIv;
        if (newModelName != null) {
            this.modelName = newModelName;
        }
        this.baseUrl = newBaseUrl;
        this.lastErrorCode = null;
        this.updatedAt = Instant.now();
    }

    public void recordUsage(String outcome, String errorCode) {
        Instant now = Instant.now();
        this.usageCount += 1;
        this.lastUsedAt = now;
        this.lastUsedStatus = outcome;
        this.lastErrorCode = errorCode;
        this.updatedAt = now;
    }

    public void revoke() {
        Instant now = Instant.now();
        this.status = "REVOKED";
        this.active = 0;
        this.encryptedApiKey = "REVOKED";
        this.encryptionIv = "REVOKED";
        this.revokedAt = now;
        this.updatedAt = now;
    }
}
