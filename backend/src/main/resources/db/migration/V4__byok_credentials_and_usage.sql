-- Phase 9 operational schema: workspace-scoped encrypted BYOK API key vault and immutable usage audit history.
-- Plaintext API keys are never persisted; ciphertexts use AES-256-GCM bound to (workspace_id|owner_user_id|id) AAD.
-- Compatible with Oracle Database (Cloud & Free/XE) and H2 Oracle compatibility mode.

CREATE TABLE byok_credentials (
    id VARCHAR2(36) NOT NULL,
    workspace_id VARCHAR2(36) NOT NULL,
    owner_user_id VARCHAR2(36) NOT NULL,
    label VARCHAR2(120) NOT NULL,
    provider_type VARCHAR2(30) NOT NULL,
    base_url VARCHAR2(500),
    model_name VARCHAR2(120) NOT NULL,
    key_fingerprint VARCHAR2(64) NOT NULL,
    masked_hint VARCHAR2(32) NOT NULL,
    encrypted_api_key CLOB NOT NULL,
    encryption_iv VARCHAR2(64) NOT NULL,
    is_active NUMBER(1) NOT NULL,
    status VARCHAR2(20) NOT NULL,
    usage_count NUMBER(19) NOT NULL,
    last_used_at TIMESTAMP(6) WITH TIME ZONE,
    last_used_status VARCHAR2(20),
    last_error_code VARCHAR2(64),
    created_at TIMESTAMP(6) WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP(6) WITH TIME ZONE NOT NULL,
    revoked_at TIMESTAMP(6) WITH TIME ZONE,
    CONSTRAINT pk_byok_credentials PRIMARY KEY (id),
    CONSTRAINT fk_byok_workspace FOREIGN KEY (workspace_id) REFERENCES workspaces (id) ON DELETE CASCADE,
    CONSTRAINT fk_byok_owner FOREIGN KEY (owner_user_id) REFERENCES users (id)
);

CREATE INDEX idx_byok_ws_active ON byok_credentials (workspace_id, status, is_active);

CREATE TABLE byok_usage_events (
    id VARCHAR2(36) NOT NULL,
    credential_id VARCHAR2(36) NOT NULL,
    workspace_id VARCHAR2(36) NOT NULL,
    actor_user_id VARCHAR2(36) NOT NULL,
    event_type VARCHAR2(40) NOT NULL,
    outcome VARCHAR2(20) NOT NULL,
    model_name VARCHAR2(120),
    connection_id VARCHAR2(36),
    session_id VARCHAR2(36),
    latency_ms NUMBER(19),
    error_code VARCHAR2(64),
    created_at TIMESTAMP(6) WITH TIME ZONE NOT NULL,
    CONSTRAINT pk_byok_usage_events PRIMARY KEY (id),
    CONSTRAINT fk_byoku_credential FOREIGN KEY (credential_id) REFERENCES byok_credentials (id) ON DELETE CASCADE,
    CONSTRAINT fk_byoku_workspace FOREIGN KEY (workspace_id) REFERENCES workspaces (id) ON DELETE CASCADE,
    CONSTRAINT fk_byoku_actor FOREIGN KEY (actor_user_id) REFERENCES users (id)
);

CREATE INDEX idx_byoku_cred_time ON byok_usage_events (credential_id, created_at);
CREATE INDEX idx_byoku_ws_time ON byok_usage_events (workspace_id, created_at);
