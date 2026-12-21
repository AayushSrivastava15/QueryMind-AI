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
 * Isolated Oracle database connectivity and bulk ALL_* catalog introspection adapter (Component 15).
 */
@Component
public class OracleDatabaseAdapter implements DatabaseAdapter {

    private static final String TABLES_SQL = """
            SELECT o.OWNER, o.OBJECT_NAME, o.OBJECT_TYPE, tc.COMMENTS
            FROM ALL_OBJECTS o
            LEFT JOIN ALL_TAB_COMMENTS tc
              ON tc.OWNER = o.OWNER AND tc.TABLE_NAME = o.OBJECT_NAME
            WHERE o.OWNER = ?
              AND o.OBJECT_TYPE IN ('TABLE', 'VIEW', 'MATERIALIZED VIEW')
              AND o.OBJECT_NAME NOT LIKE 'BIN$%'
              AND o.OBJECT_NAME <> 'FLYWAY_SCHEMA_HISTORY'
            ORDER BY o.OBJECT_NAME
            """;

    private static final String COLUMNS_SQL = """
            SELECT c.OWNER,
                   c.TABLE_NAME,
                   c.COLUMN_NAME,
                   c.DATA_TYPE,
                   c.NULLABLE,
                   cc.COMMENTS,
                   CASE WHEN pk.COLUMN_NAME IS NOT NULL THEN 1 ELSE 0 END AS IS_PK
            FROM ALL_TAB_COLUMNS c
            LEFT JOIN ALL_COL_COMMENTS cc
              ON cc.OWNER = c.OWNER AND cc.TABLE_NAME = c.TABLE_NAME AND cc.COLUMN_NAME = c.COLUMN_NAME
            LEFT JOIN (
                SELECT acc.OWNER, acc.TABLE_NAME, acc.COLUMN_NAME
                FROM ALL_CONSTRAINTS ac
                JOIN ALL_CONS_COLUMNS acc
                  ON acc.OWNER = ac.OWNER AND acc.CONSTRAINT_NAME = ac.CONSTRAINT_NAME
                WHERE ac.OWNER = ? AND ac.CONSTRAINT_TYPE = 'P'
            ) pk
              ON pk.OWNER = c.OWNER AND pk.TABLE_NAME = c.TABLE_NAME AND pk.COLUMN_NAME = c.COLUMN_NAME
            WHERE c.OWNER = ?
            ORDER BY c.TABLE_NAME, c.COLUMN_ID
            """;

    private static final String FOREIGN_KEYS_SQL = """
            SELECT ac.CONSTRAINT_NAME,
                   src.TABLE_NAME AS SRC_TABLE,
                   src.COLUMN_NAME AS SRC_COLUMN,
                   tgt.OWNER AS TGT_OWNER,
                   tgt.TABLE_NAME AS TGT_TABLE,
                   tgt.COLUMN_NAME AS TGT_COLUMN
            FROM ALL_CONSTRAINTS ac
            JOIN ALL_CONS_COLUMNS src
              ON src.OWNER = ac.OWNER AND src.CONSTRAINT_NAME = ac.CONSTRAINT_NAME
            JOIN ALL_CONS_COLUMNS tgt
              ON tgt.OWNER = ac.R_OWNER
             AND tgt.CONSTRAINT_NAME = ac.R_CONSTRAINT_NAME
             AND tgt.POSITION = src.POSITION
            WHERE ac.OWNER = ?
              AND ac.CONSTRAINT_TYPE = 'R'
            ORDER BY ac.CONSTRAINT_NAME, src.POSITION
            """;

    @Override
    public DatabaseEngine engine() {
        return DatabaseEngine.ORACLE;
    }

    @Override
    public HikariConfig buildPoolConfig(
            ConnectionTargetSpec spec,
            String password,
            AppProperties.ConnectionPool poolConfig
    ) {
        String serviceOrSid = JdbcMetadataHelper.requireSafeIdentifier(spec.databaseOrService(), "service_or_sid");
        OracleServiceMode serviceMode = spec.oracleServiceMode() != null
                ? spec.oracleServiceMode()
                : OracleServiceMode.SERVICE_NAME;

        String dialTarget = spec.sslMode() == SslMode.VERIFY_FULL
                ? spec.host()
                : JdbcMetadataHelper.formatHostForUrl(spec.pinnedIp());

        String jdbcUrl = buildDiscreteOracleJdbcUrl(dialTarget, spec.port(), serviceOrSid, serviceMode, spec.sslMode(), poolConfig.connectTimeoutMs());

        HikariConfig cfg = new HikariConfig();
        cfg.setPoolName("qm-ora-" + spec.connectionId().substring(0, Math.min(8, spec.connectionId().length())) + "-v" + spec.configVersion());
        cfg.setDriverClassName("oracle.jdbc.OracleDriver");
        cfg.setJdbcUrl(jdbcUrl);
        cfg.setUsername(spec.username().trim());
        cfg.setPassword(password);
        cfg.setMaximumPoolSize(poolConfig.maxPoolSizePerConnection());
        cfg.setMinimumIdle(0);
        cfg.setConnectionTimeout(poolConfig.connectTimeoutMs());
        cfg.setIdleTimeout(120_000L);
        cfg.setMaxLifetime(600_000L);
        cfg.setAutoCommit(false);

        Properties props = new Properties();
        props.setProperty("oracle.net.CONNECT_TIMEOUT", Long.toString(poolConfig.connectTimeoutMs()));
        props.setProperty("oracle.jdbc.ReadTimeout", Long.toString(poolConfig.connectTimeoutMs() * 2));
        if (spec.sslMode() == SslMode.VERIFY_FULL) {
            props.setProperty("oracle.net.ssl_server_dn_match", "true");
        }
        cfg.setDataSourceProperties(props);
        return cfg;
    }

    private String buildDiscreteOracleJdbcUrl(
            String target,
            int port,
            String serviceOrSid,
            OracleServiceMode mode,
            SslMode sslMode,
            long connectTimeoutMs
    ) {
        if (sslMode == SslMode.DISABLE) {
            if (mode == OracleServiceMode.SID) {
                return "jdbc:oracle:thin:@" + target + ":" + port + ":" + serviceOrSid;
            }
            return "jdbc:oracle:thin:@//" + target + ":" + port + "/" + serviceOrSid;
        }
        long timeoutSec = Math.max(1L, connectTimeoutMs / 1000L);
        String connectData = mode == OracleServiceMode.SID
                ? "(SID=" + serviceOrSid + ")"
                : "(SERVICE_NAME=" + serviceOrSid + ")";
        return "jdbc:oracle:thin:@(DESCRIPTION=(CONNECT_TIMEOUT=" + timeoutSec
                + ")(ADDRESS=(PROTOCOL=TCPS)(HOST=" + target + ")(PORT=" + port
                + "))(CONNECT_DATA=" + connectData + "))";
    }

    @Override
    public ConnectionProbeResult probe(DataSource dataSource, ConnectionTargetSpec spec) {
        long start = System.nanoTime();
        try (Connection conn = dataSource.getConnection();
             PreparedStatement ps = conn.prepareStatement("SELECT 1 FROM DUAL")) {
            ps.setQueryTimeout(5);
            try (ResultSet rs = ps.executeQuery()) {
                rs.next();
            }
            long latencyMs = (System.nanoTime() - start) / 1_000_000L;
            String version = conn.getMetaData().getDatabaseProductVersion();
            return new ConnectionProbeResult(true, DatabaseEngine.ORACLE, version, latencyMs, "Oracle connection verified.");
        } catch (SQLException ex) {
            throw new DatabaseConnectivityException(JdbcMetadataHelper.sanitizeSqlException(DatabaseEngine.ORACLE, ex));
        }
    }

    @Override
    public SchemaGraph introspectSchema(DataSource dataSource, ConnectionTargetSpec spec) {
        try (Connection conn = dataSource.getConnection()) {
            if (JdbcMetadataHelper.isH2Sandbox(conn)) {
                return JdbcMetadataHelper.introspectViaJdbcMetaData(conn, spec);
            }

            String targetOwner = resolveTargetOwner(conn, spec);
            if (JdbcMetadataHelper.isSystemSchema(targetOwner)) {
                throw new ConnectionSecurityException("SYSTEM_SCHEMA_BLOCKED", "Introspection of Oracle system schemas is prohibited.");
            }

            Map<String, JdbcMetadataHelper.TableBuilder> builders = new LinkedHashMap<>();
            try (PreparedStatement ps = conn.prepareStatement(TABLES_SQL)) {
                ps.setQueryTimeout(15);
                ps.setString(1, targetOwner);
                try (ResultSet rs = ps.executeQuery()) {
                    while (rs.next()) {
                        String owner = rs.getString("OWNER");
                        String tableName = rs.getString("OBJECT_NAME");
                        String objectType = rs.getString("OBJECT_TYPE");
                        String comments = rs.getString("COMMENTS");
                        builders.put(tableName, new JdbcMetadataHelper.TableBuilder(owner, tableName, objectType, comments));
                    }
                }
            }

            if (!builders.isEmpty()) {
                try (PreparedStatement ps = conn.prepareStatement(COLUMNS_SQL)) {
                    ps.setQueryTimeout(15);
                    ps.setString(1, targetOwner);
                    ps.setString(2, targetOwner);
                    try (ResultSet rs = ps.executeQuery()) {
                        while (rs.next()) {
                            JdbcMetadataHelper.TableBuilder tb = builders.get(rs.getString("TABLE_NAME"));
                            if (tb != null) {
                                String comments = rs.getString("COMMENTS");
                                tb.columns.add(new ColumnMetadata(
                                        rs.getString("COLUMN_NAME"),
                                        rs.getString("DATA_TYPE"),
                                        "Y".equalsIgnoreCase(rs.getString("NULLABLE")),
                                        rs.getInt("IS_PK") == 1,
                                        StringUtils.hasText(comments) ? comments : null
                                ));
                            }
                        }
                    }
                }

                try (PreparedStatement ps = conn.prepareStatement(FOREIGN_KEYS_SQL)) {
                    ps.setQueryTimeout(15);
                    ps.setString(1, targetOwner);
                    try (ResultSet rs = ps.executeQuery()) {
                        while (rs.next()) {
                            JdbcMetadataHelper.TableBuilder tb = builders.get(rs.getString("SRC_TABLE"));
                            if (tb != null) {
                                tb.foreignKeys.add(new ForeignKeyMetadata(
                                        rs.getString("CONSTRAINT_NAME"),
                                        rs.getString("SRC_COLUMN"),
                                        rs.getString("TGT_OWNER"),
                                        rs.getString("TGT_TABLE"),
                                        rs.getString("TGT_COLUMN")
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
                    DatabaseEngine.ORACLE,
                    OffsetDateTime.now(ZoneOffset.UTC),
                    tables
            );
        } catch (SQLException ex) {
            throw new DatabaseConnectivityException(JdbcMetadataHelper.sanitizeSqlException(DatabaseEngine.ORACLE, ex));
        }
    }

    private String resolveTargetOwner(Connection conn, ConnectionTargetSpec spec) throws SQLException {
        String configured = JdbcMetadataHelper.optionalSafeIdentifier(spec.defaultSchema(), "default_schema");
        if (configured != null) {
            return configured.toUpperCase(Locale.ROOT);
        }
        try (PreparedStatement ps = conn.prepareStatement("SELECT SYS_CONTEXT('USERENV', 'CURRENT_SCHEMA') FROM DUAL");
             ResultSet rs = ps.executeQuery()) {
            if (rs.next() && StringUtils.hasText(rs.getString(1))) {
                return rs.getString(1).trim().toUpperCase(Locale.ROOT);
            }
        }
        return spec.username().trim().toUpperCase(Locale.ROOT);
    }
}
