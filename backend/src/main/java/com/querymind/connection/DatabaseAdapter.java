package com.querymind.connection;

import com.querymind.common.config.AppProperties;
import com.querymind.schema.SchemaGraph;
import com.zaxxer.hikari.HikariConfig;
import javax.sql.DataSource;

/**
 * Provider-isolated database adapter contract for Oracle (C15) and PostgreSQL (C16) (ADR-004).
 */
public interface DatabaseAdapter {

    DatabaseEngine engine();

    HikariConfig buildPoolConfig(
            ConnectionTargetSpec spec,
            String password,
            AppProperties.ConnectionPool poolConfig
    );

    ConnectionProbeResult probe(DataSource dataSource, ConnectionTargetSpec spec);

    SchemaGraph introspectSchema(DataSource dataSource, ConnectionTargetSpec spec);
}
