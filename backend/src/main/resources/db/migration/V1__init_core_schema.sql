-- Core operational store schema for QueryMind AI (Oracle Cloud Database)
-- Follows LOGICAL_ARCHITECTURE.md §10 and §10.1 (decoupled immutable audit retention)

CREATE TABLE users (
    id VARCHAR2(36) NOT NULL,
    firebase_uid VARCHAR2(128) NOT NULL,
    email VARCHAR2(320) NOT NULL,
    display_name VARCHAR2(150),
    role VARCHAR2(40) NOT NULL,
    status VARCHAR2(30) NOT NULL,
    created_at TIMESTAMP(6) WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP(6) WITH TIME ZONE NOT NULL,
    CONSTRAINT pk_users PRIMARY KEY (id),
    CONSTRAINT uq_users_firebase_uid UNIQUE (firebase_uid)
);

CREATE TABLE workspaces (
    id VARCHAR2(36) NOT NULL,
    owner_user_id VARCHAR2(36) NOT NULL,
    name VARCHAR2(120) NOT NULL,
    ai_mode_preference VARCHAR2(30) NOT NULL,
    created_at TIMESTAMP(6) WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP(6) WITH TIME ZONE NOT NULL,
    CONSTRAINT pk_workspaces PRIMARY KEY (id),
    CONSTRAINT fk_workspaces_owner FOREIGN KEY (owner_user_id) REFERENCES users (id)
);

CREATE INDEX idx_workspaces_owner ON workspaces (owner_user_id);

-- Append-only audit events: intentionally decoupled from workspaces/connections (no FK cascade/restrict)
-- so deletions purge sensitive resources while preserving immutable audit snapshots (§10.1).
CREATE TABLE audit_events (
    id VARCHAR2(36) NOT NULL,
    workspace_id VARCHAR2(36),
    connection_id VARCHAR2(36),
    actor_user_id VARCHAR2(36),
    event_type VARCHAR2(80) NOT NULL,
    outcome VARCHAR2(40) NOT NULL,
    connection_engine VARCHAR2(30),
    connection_label VARCHAR2(120),
    trace_id VARCHAR2(64),
    details_json CLOB,
    created_at TIMESTAMP(6) WITH TIME ZONE NOT NULL,
    CONSTRAINT pk_audit_events PRIMARY KEY (id)
);

CREATE INDEX idx_audit_events_ws_time ON audit_events (workspace_id, created_at);
CREATE INDEX idx_audit_events_actor_time ON audit_events (actor_user_id, created_at);
