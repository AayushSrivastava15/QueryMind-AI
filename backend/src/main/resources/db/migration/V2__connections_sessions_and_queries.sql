-- Phase 3 & Phase 5 operational schema: isolated database connections, query sessions, and generated queries
-- Compatible with Oracle Database (Cloud & Free/XE) and H2 Oracle compatibility mode

CREATE TABLE database_connections (
    id VARCHAR2(36) NOT NULL,
    workspace_id VARCHAR2(36) NOT NULL,
    owner_user_id VARCHAR2(36) NOT NULL,
    label VARCHAR2(120) NOT NULL,
    engine VARCHAR2(20) NOT NULL,
    host VARCHAR2(255) NOT NULL,
    port NUMBER(10) NOT NULL,
    database_or_service VARCHAR2(128) NOT NULL,
    oracle_service_mode VARCHAR2(20),
    ssl_mode VARCHAR2(20) NOT NULL,
    default_schema VARCHAR2(128),
    username VARCHAR2(128) NOT NULL,
    encrypted_password VARCHAR2(1024) NOT NULL,
    encryption_iv VARCHAR2(64) NOT NULL,
    config_version NUMBER(19) NOT NULL,
    target_fingerprint VARCHAR2(128) NOT NULL,
    created_at TIMESTAMP(6) WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP(6) WITH TIME ZONE NOT NULL,
    CONSTRAINT pk_database_connections PRIMARY KEY (id),
    CONSTRAINT fk_db_conn_workspace FOREIGN KEY (workspace_id) REFERENCES workspaces (id) ON DELETE CASCADE,
    CONSTRAINT fk_db_conn_owner FOREIGN KEY (owner_user_id) REFERENCES users (id)
);

CREATE INDEX idx_db_conn_workspace ON database_connections (workspace_id);

CREATE TABLE query_sessions (
    id VARCHAR2(36) NOT NULL,
    workspace_id VARCHAR2(36) NOT NULL,
    connection_id VARCHAR2(36) NOT NULL,
    owner_user_id VARCHAR2(36) NOT NULL,
    title VARCHAR2(160) NOT NULL,
    status VARCHAR2(30) NOT NULL,
    created_at TIMESTAMP(6) WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP(6) WITH TIME ZONE NOT NULL,
    CONSTRAINT pk_query_sessions PRIMARY KEY (id),
    CONSTRAINT fk_qs_workspace FOREIGN KEY (workspace_id) REFERENCES workspaces (id) ON DELETE CASCADE,
    CONSTRAINT fk_qs_connection FOREIGN KEY (connection_id) REFERENCES database_connections (id) ON DELETE CASCADE,
    CONSTRAINT fk_qs_owner FOREIGN KEY (owner_user_id) REFERENCES users (id)
);

CREATE INDEX idx_qs_workspace_conn ON query_sessions (workspace_id, connection_id);

CREATE TABLE generated_queries (
    id VARCHAR2(36) NOT NULL,
    session_id VARCHAR2(36) NOT NULL,
    workspace_id VARCHAR2(36) NOT NULL,
    connection_id VARCHAR2(36) NOT NULL,
    owner_user_id VARCHAR2(36) NOT NULL,
    prompt_text CLOB NOT NULL,
    sanitized_error_context VARCHAR2(500),
    needs_clarification NUMBER(1) NOT NULL,
    clarification_questions_json CLOB,
    candidate_sql CLOB,
    explanation CLOB,
    operation_type VARCHAR2(30),
    policy_decision VARCHAR2(30),
    policy_warnings_json CLOB,
    referenced_tables_json CLOB,
    ast_hash VARCHAR2(64),
    created_at TIMESTAMP(6) WITH TIME ZONE NOT NULL,
    CONSTRAINT pk_generated_queries PRIMARY KEY (id),
    CONSTRAINT fk_gq_session FOREIGN KEY (session_id) REFERENCES query_sessions (id) ON DELETE CASCADE
);

CREATE INDEX idx_gq_session_time ON generated_queries (session_id, created_at);
