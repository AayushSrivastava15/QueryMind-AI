-- Phase 10 operational schema: persisted workspace environment and cross-device saved SQL queries.
-- Compatible with Oracle Database (Cloud & Free/XE) and H2 Oracle compatibility mode.

ALTER TABLE workspaces ADD environment VARCHAR2(20) DEFAULT 'Development' NOT NULL;

CREATE TABLE saved_queries (
    id VARCHAR2(36) NOT NULL,
    workspace_id VARCHAR2(36) NOT NULL,
    owner_user_id VARCHAR2(36) NOT NULL,
    name VARCHAR2(120) NOT NULL,
    engine VARCHAR2(30) NOT NULL,
    sql_text CLOB NOT NULL,
    created_at TIMESTAMP(6) WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP(6) WITH TIME ZONE NOT NULL,
    CONSTRAINT pk_saved_queries PRIMARY KEY (id),
    CONSTRAINT fk_saved_queries_workspace FOREIGN KEY (workspace_id) REFERENCES workspaces (id) ON DELETE CASCADE,
    CONSTRAINT fk_saved_queries_owner FOREIGN KEY (owner_user_id) REFERENCES users (id)
);

CREATE INDEX idx_saved_queries_owner ON saved_queries (owner_user_id, updated_at);
CREATE INDEX idx_saved_queries_ws ON saved_queries (workspace_id, updated_at);
