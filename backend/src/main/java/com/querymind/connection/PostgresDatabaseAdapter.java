package com.querymind.connection;

import com.querymind.common.config.AppProperties;
import com.querymind.schema.ColumnMetadata;
import com.querymind.schema.ForeignKeyMetadata;
import com.querymind.schema.SchemaGraph;
import com.querymind.schema.TableMetadata;
import com.zaxxer.hikari.HikariConfig;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Properties;
import javax.sql.DataSource;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

/**
 * Isolated PostgreSQL database connectivity and privilege-filtered pg_catalog introspection adapter (Component 16).
 */
@Component
public class PostgresDatabaseAdapter implements DatabaseAdapter {

    private static final String TABLES_SQL = """
            SELECT n.nspname AS schema_name,
                   c.relname AS table_name,
                   CASE c.relkind
                       WHEN 'v' THEN 'VIEW'
                       WHEN 'm' THEN 'MATERIALIZED VIEW'
                       ELSE 'TABLE'
                   END AS table_type,
                   obj_description(c.oid, 'pg_class') AS table_comment
            FROM pg_catalog.pg_class c
            JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
            WHERE c.relkind IN ('r', 'p', 'v', 'm')
              AND n.nspname NOT IN ('pg_catalog', 'information_schema')
              AND n.nspname NOT LIKE 'pg_toast%'
              AND c.relname <> 'flyway_schema_history'
              AND has_schema_privilege(n.oid, 'USAGE')
              AND has_table_privilege(c.oid, 'SELECT')
              AND (? IS NULL OR n.nspname = ?)
            ORDER BY n.nspname, c.relname
            """;

    private static final String COLUMNS_SQL = """
            SELECT n.nspname AS schema_name,
                   c.relname AS table_name,
                   a.attname AS column_name,
                   pg_catalog.format_type(a.atttypid, a.atttypmod) AS data_type,
                   NOT a.attnotnull AS is_nullable,
                   col_description(c.oid, a.attnum) AS col_comment,
                   EXISTS (
                       SELECT 1
                       FROM pg_catalog.pg_index i
                       WHERE i.indrelid = c.oid
                         AND i.indisprimary
                         AND a.attnum = ANY(i.indkey)
                   ) AS is_pk
            FROM pg_catalog.pg_attribute a
            JOIN pg_catalog.pg_class c ON c.oid = a.attrelid
            JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
            WHERE a.attnum > 0
              AND NOT a.attisdropped
              AND c.relkind IN ('r', 'p', 'v', 'm')
              AND n.nspname NOT IN ('pg_catalog', 'information_schema')
              AND n.nspname NOT LIKE 'pg_toast%'
              AND has_table_privilege(c.oid, 'SELECT')
              AND (? IS NULL OR n.nspname = ?)
            ORDER BY n.nspname, c.relname, a.attnum
            """;

    private static final String FOREIGN_KEYS_SQL = """
            SELECT con.conname AS constraint_name,
                   ns_src.nspname AS src_schema,
                   cl_src.relname AS src_table,
                   att_src.attname AS src_column,
                   ns_tgt.nspname AS tgt_schema,
                   cl_tgt.relname AS tgt_table,
                   att_tgt.attname AS tgt_column
            FROM pg_catalog.pg_constraint con
            JOIN pg_catalog.pg_class cl_src ON cl_src.oid = con.conrelid
            JOIN pg_catalog.pg_namespace ns_src ON ns_src.oid = cl_src.relnamespace
            JOIN pg_catalog.pg_class cl_tgt ON cl_tgt.oid = con.confrelid
            JOIN pg_catalog.pg_namespace ns_tgt ON ns_tgt.oid = cl_tgt.relnamespace
            JOIN LATERAL unnest(con.conkey, con.confkey) WITH ORDINALITY AS k(src_attnum, tgt_attnum, ord) ON TRUE
            JOIN pg_catalog.pg_attribute att_src ON att_src.attrelid = cl_src.oid AND att_src.attnum = k.src_attnum
            JOIN pg_catalog.pg_attribute att_tgt ON att_tgt.attrelid = cl_tgt.oid AND att_tgt.attnum = k.tgt_attnum
            WHERE con.contype = 'f'
              AND has_table_privilege(cl_src.oid, 'SELECT')
              AND (? IS NULL OR ns_src.nspname = ?)
            ORDER BY con.conname, k.ord
            """;

    @Override
    public DatabaseEngine engine() {
        return DatabaseEngine.POSTGRESQL;
    }

    @Override
    public HikariConfig buildPoolConfig(
            ConnectionTargetSpec spec,
            String password,
            AppProperties.ConnectionPool poolConfig
    ) {
        String dbName = JdbcMetadataHelper.requireSafeIdentifier(spec.databaseOrService(), "database_name");
        String defaultSchema = JdbcMetadataHelper.optionalSafeIdentifier(spec.defaultSchema(), "default_schema");

        String dialTarget = spec.sslMode() == SslMode.VERIFY_FULL
                ? spec.host()
                : JdbcMetadataHelper.formatHostForUrl(spec.pinnedIp());

        String jdbcUrl = "jdbc:postgresql://" + dialTarget + ":" + spec.port() + "/" + dbName;

        HikariConfig cfg = new HikariConfig();
        cfg.setPoolName("qm-pg-" + spec.connectionId().substring(0, Math.min(8, spec.connectionId().length())) + "-v" + spec.configVersion());
        cfg.setDriverClassName("org.postgresql.Driver");
        cfg.setJdbcUrl(jdbcUrl);
        cfg.setUsername(spec.username().trim());
        cfg.setPassword(password);
        cfg.setMaximumPoolSize(poolConfig.maxPoolSizePerConnection());
        cfg.setMinimumIdle(0);
        cfg.setConnectionTimeout(poolConfig.connectTimeoutMs());
        cfg.setIdleTimeout(120_000L);
        cfg.setMaxLifetime(600_000L);
        cfg.setAutoCommit(false);

        long timeoutSec = Math.max(1L, poolConfig.connectTimeoutMs() / 1000L);
        Properties props = new Properties();
        props.setProperty("ApplicationName", "QueryMindAI");
        props.setProperty("connectTimeout", Long.toString(timeoutSec));
        props.setProperty("socketTimeout", Long.toString(timeoutSec * 2));
        props.setProperty("sslmode", switch (spec.sslMode()) {
            case DISABLE -> "disable";
            case REQUIRE -> "require";
            case VERIFY_FULL -> "verify-full";
        });
        if (defaultSchema != null) {
            props.setProperty("currentSchema", defaultSchema);
        }
        cfg.setDataSourceProperties(props);
        return cfg;
    }

    @Override
    public ConnectionProbeResult probe(DataSource dataSource, ConnectionTargetSpec spec) {
        long start = System.nanoTime();
        try (Connection conn = dataSource.getConnection();
             PreparedStatement ps = conn.prepareStatement("SELECT 1")) {
            ps.setQueryTimeout(5);
            try (ResultSet rs = ps.executeQuery()) {
                rs.next();
            }
            long latencyMs = (System.nanoTime() - start) / 1_000_000L;
            String version = conn.getMetaData().getDatabaseProductVersion();
            return new ConnectionProbeResult(true, DatabaseEngine.POSTGRESQL, version, latencyMs, "PostgreSQL connection verified.");
        } catch (SQLException ex) {
            throw new DatabaseConnectivityException(JdbcMetadataHelper.sanitizeSqlException(DatabaseEngine.POSTGRESQL, ex));
        }
    }

    @Override
    public SchemaGraph introspectSchema(DataSource dataSource, ConnectionTargetSpec spec) {
        try (Connection conn = dataSource.getConnection()) {
            if (JdbcMetadataHelper.isH2Sandbox(conn)) {
                return JdbcMetadataHelper.introspectViaJdbcMetaData(conn, spec);
            }

            String schemaFilter = JdbcMetadataHelper.optionalSafeIdentifier(spec.defaultSchema(), "default_schema");
            if (schemaFilter != null && JdbcMetadataHelper.isSystemSchema(schemaFilter)) {
                throw new ConnectionSecurityException("SYSTEM_SCHEMA_BLOCKED", "Introspection of PostgreSQL system schemas is prohibited.");
            }

            Map<String, JdbcMetadataHelper.TableBuilder> builders = new LinkedHashMap<>();
            try (PreparedStatement ps = conn.prepareStatement(TABLES_SQL)) {
                ps.setQueryTimeout(15);
                ps.setString(1, schemaFilter);
                ps.setString(2, schemaFilter);
                try (ResultSet rs = ps.executeQuery()) {
                    while (rs.next()) {
                        String schema = rs.getString("schema_name");
                        String table = rs.getString("table_name");
                        builders.put(
                                key(schema, table),
                                new JdbcMetadataHelper.TableBuilder(
                                        schema,
                                        table,
                                        rs.getString("table_type"),
                                        rs.getString("table_comment")
                                )
                        );
                    }
                }
            }

            if (!builders.isEmpty()) {
                try (PreparedStatement ps = conn.prepareStatement(COLUMNS_SQL)) {
                    ps.setQueryTimeout(15);
                    ps.setString(1, schemaFilter);
                    ps.setString(2, schemaFilter);
                    try (ResultSet rs = ps.executeQuery()) {
                        while (rs.next()) {
                            JdbcMetadataHelper.TableBuilder tb = builders.get(
                                    key(rs.getString("schema_name"), rs.getString("table_name"))
                            );
                            if (tb != null) {
                                String comment = rs.getString("col_comment");
                                tb.columns.add(new ColumnMetadata(
                                        rs.getString("column_name"),
                                        rs.getString("data_type"),
                                        rs.getBoolean("is_nullable"),
                                        rs.getBoolean("is_pk"),
                                        StringUtils.hasText(comment) ? comment : null
                                ));
                            }
                        }
                    }
                }

                try (PreparedStatement ps = conn.prepareStatement(FOREIGN_KEYS_SQL)) {
                    ps.setQueryTimeout(15);
                    ps.setString(1, schemaFilter);
                    ps.setString(2, schemaFilter);
                    try (ResultSet rs = ps.executeQuery()) {
                        while (rs.next()) {
                            JdbcMetadataHelper.TableBuilder tb = builders.get(
                                    key(rs.getString("src_schema"), rs.getString("src_table"))
                            );
                            if (tb != null) {
                                tb.foreignKeys.add(new ForeignKeyMetadata(
                                        rs.getString("constraint_name"),
                                        rs.getString("src_column"),
                                        rs.getString("tgt_schema"),
                                        rs.getString("tgt_table"),
                                        rs.getString("tgt_column")
                                ));
                            }
                        }
                    }
                }
            }

            List<TableMetadata> tables = builders.values().stream()
                    .map(tb -> new TableMetadata(
                            tb.schemaName,
                            tb.tableName,
                            tb.tableType,
                            StringUtils.hasText(tb.comment) ? tb.comment : null,
                            tb.columns,
                            tb.foreignKeys
                    ))
                    .toList();

            return new SchemaGraph(
                    spec.workspaceId(),
                    spec.connectionId(),
                    spec.configVersion(),
                    DatabaseEngine.POSTGRESQL,
                    OffsetDateTime.now(ZoneOffset.UTC),
                    tables
            );
        } catch (SQLException ex) {
            throw new DatabaseConnectivityException(JdbcMetadataHelper.sanitizeSqlException(DatabaseEngine.POSTGRESQL, ex));
        }
    }

    private String key(String schema, String table) {
        return schema.toLowerCase(Locale.ROOT) + "." + table.toLowerCase(Locale.ROOT);
    }
}
