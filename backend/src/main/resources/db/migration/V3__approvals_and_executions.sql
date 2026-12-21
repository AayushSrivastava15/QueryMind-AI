-- Phase 7 & Phase 8 operational schema: immutable SQL approval binding and execution metadata
-- No confidential result rows are ever persisted in these tables (rows live only in TTL-bound memory buffers).
-- Compatible with Oracle Database (Cloud & Free/XE) and H2 Oracle compatibility mode.

CREATE TABLE sql_approvals (
    id VARCHAR2(36) NOT NULL,
    workspace_id VARCHAR2(36) NOT NULL,
    connection_id VARCHAR2(36) NOT NULL,
    owner_user_id VARCHAR2(36) NOT NULL,
    generated_query_id VARCHAR2(36),
    sql_text CLOB NOT NULL,
    sql_sha256 VARCHAR2(64) NOT NULL,
    ast_hash VARCHAR2(64) NOT NULL,
    operation_type VARCHAR2(30) NOT NULL,
    policy_decision VARCHAR2(30) NOT NULL,
    connection_config_version NUMBER(19) NOT NULL,
    target_fingerprint VARCHAR2(128) NOT NULL,
    status VARCHAR2(30) NOT NULL,
    idempotency_key VARCHAR2(128),
    expires_at TIMESTAMP(6) WITH TIME ZONE NOT NULL,
    decided_at TIMESTAMP(6) WITH TIME ZONE,
    created_at TIMESTAMP(6) WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP(6) WITH TIME ZONE NOT NULL,
    CONSTRAINT pk_sql_approvals PRIMARY KEY (id),
    CONSTRAINT fk_sqla_workspace FOREIGN KEY (workspace_id) REFERENCES workspaces (id) ON DELETE CASCADE,
    CONSTRAINT fk_sqla_connection FOREIGN KEY (connection_id) REFERENCES database_connections (id) ON DELETE CASCADE,
    CONSTRAINT fk_sqla_owner FOREIGN KEY (owner_user_id) REFERENCES users (id),
    CONSTRAINT uq_sqla_idempotency_key UNIQUE (idempotency_key)
);

CREATE INDEX idx_sqla_ws_conn_status ON sql_approvals (workspace_id, connection_id, status);

CREATE TABLE sql_executions (
    id VARCHAR2(36) NOT NULL,
    approval_id VARCHAR2(36) NOT NULL,
    workspace_id VARCHAR2(36) NOT NULL,
    connection_id VARCHAR2(36) NOT NULL,
    owner_user_id VARCHAR2(36) NOT NULL,
    operation_type VARCHAR2(30) NOT NULL,
    outcome VARCHAR2(30) NOT NULL,
    row_count NUMBER(19) NOT NULL,
    truncated NUMBER(1) NOT NULL,
    duration_ms NUMBER(19) NOT NULL,
    sanitized_error VARCHAR2(500),
    created_at TIMESTAMP(6) WITH TIME ZONE NOT NULL,
    CONSTRAINT pk_sql_executions PRIMARY KEY (id),
    CONSTRAINT uq_sqle_approval UNIQUE (approval_id),
    CONSTRAINT fk_sqle_approval FOREIGN KEY (approval_id) REFERENCES sql_approvals (id) ON DELETE CASCADE,
    CONSTRAINT fk_sqle_workspace FOREIGN KEY (workspace_id) REFERENCES workspaces (id) ON DELETE CASCADE,
    CONSTRAINT fk_sqle_connection FOREIGN KEY (connection_id) REFERENCES database_connections (id) ON DELETE CASCADE,
    CONSTRAINT fk_sqle_owner FOREIGN KEY (owner_user_id) REFERENCES users (id)
);

CREATE INDEX idx_sqle_ws_time ON sql_executions (workspace_id, created_at);
