package com.querymind.connection;

import com.querymind.schema.ColumnMetadata;
import com.querymind.schema.ForeignKeyMetadata;
import com.querymind.schema.SchemaGraph;
import com.querymind.schema.TableMetadata;
import java.sql.Connection;
import java.sql.DatabaseMetaData;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;
import org.springframework.util.StringUtils;

/**
 * Shared identifier validation, error sanitization, and standard JDBC metadata fallback for sandbox tests.
 */
final class JdbcMetadataHelper {

    private static final Pattern SAFE_IDENTIFIER = Pattern.compile("^[A-Za-z0-9._$-]{1,128}$");

    private static final Set<String> SYSTEM_SCHEMAS = Set.of(
            "SYS", "SYSTEM", "INFORMATION_SCHEMA", "PG_CATALOG", "OUTLN", "DBSNMP",
            "APPQOSSYS", "WMSYS", "CTXSYS", "XDB", "MDSYS", "ORDDATA", "ORDSYS",
            "OLAPSYS", "LBACSYS", "DVSYS", "AUDSYS", "GSMADMIN_INTERNAL", "OJVMSYS"
    );

    private JdbcMetadataHelper() {
    }

    static String requireSafeIdentifier(String value, String fieldName) {
        if (!StringUtils.hasText(value) || !SAFE_IDENTIFIER.matcher(value.trim()).matches()) {
            throw new ConnectionSecurityException(
                    "INVALID_" + fieldName.toUpperCase(Locale.ROOT),
                    "Invalid " + fieldName + " format: only discrete alphanumeric identifiers are permitted."
            );
        }
        return value.trim();
    }

    static String optionalSafeIdentifier(String value, String fieldName) {
        if (!StringUtils.hasText(value)) {
            return null;
        }
        return requireSafeIdentifier(value, fieldName);
    }

    static String formatHostForUrl(String hostOrIp) {
        if (hostOrIp.contains(":") && !hostOrIp.startsWith("[")) {
            return "[" + hostOrIp + "]";
        }
        return hostOrIp;
    }

    static boolean isH2Sandbox(Connection connection) throws SQLException {
        String product = connection.getMetaData().getDatabaseProductName();
        return product != null && product.toUpperCase(Locale.ROOT).contains("H2");
    }

    static String sanitizeSqlException(DatabaseEngine engine, SQLException ex) {
        String sqlState = ex.getSQLState();
        int vendorCode = ex.getErrorCode();
        if ("28000".equals(sqlState) || "28P01".equals(sqlState) || vendorCode == 1017) {
            return engine + " authentication failed: invalid username or password.";
        }
        if (sqlState != null && sqlState.startsWith("08")) {
            return "Unable to establish network connection to " + engine + " target.";
        }
        return engine + " connectivity error (SQLState=" + (sqlState != null ? sqlState : "N/A")
                + ", code=" + vendorCode + ").";
    }

    static SchemaGraph introspectViaJdbcMetaData(Connection connection, ConnectionTargetSpec spec) throws SQLException {
        DatabaseMetaData meta = connection.getMetaData();
        String schemaPattern = StringUtils.hasText(spec.defaultSchema()) ? spec.defaultSchema().trim() : null;

        Map<String, TableBuilder> builders = new LinkedHashMap<>();
        try (ResultSet rs = meta.getTables(null, schemaPattern, "%", new String[]{"TABLE", "VIEW"})) {
            while (rs.next()) {
                String tableSchem = rs.getString("TABLE_SCHEM");
                String tableName = rs.getString("TABLE_NAME");
                String tableType = rs.getString("TABLE_TYPE");
                String remarks = rs.getString("REMARKS");
                if (tableName == null || isExcludedTable(tableSchem, tableName)) {
                    continue;
                }
                String key = (tableSchem != null ? tableSchem : "") + "." + tableName;
                builders.put(key, new TableBuilder(tableSchem, tableName, tableType, remarks));
            }
        }

        for (TableBuilder tb : builders.values()) {
            Set<String> pks = new HashSet<>();
            try (ResultSet pkRs = meta.getPrimaryKeys(null, tb.schemaName, tb.tableName)) {
                while (pkRs.next()) {
                    String col = pkRs.getString("COLUMN_NAME");
                    if (col != null) {
                        pks.add(col);
                    }
                }
            }

            try (ResultSet colRs = meta.getColumns(null, tb.schemaName, tb.tableName, "%")) {
                while (colRs.next()) {
                    String colName = colRs.getString("COLUMN_NAME");
                    String typeName = colRs.getString("TYPE_NAME");
                    int nullable = colRs.getInt("NULLABLE");
                    String remarks = colRs.getString("REMARKS");
                    tb.columns.add(new ColumnMetadata(
                            colName,
                            typeName,
                            nullable != DatabaseMetaData.columnNoNulls,
                            pks.contains(colName),
                            StringUtils.hasText(remarks) ? remarks : null
                    ));
                }
            }

            try (ResultSet fkRs = meta.getImportedKeys(null, tb.schemaName, tb.tableName)) {
                while (fkRs.next()) {
                    tb.foreignKeys.add(new ForeignKeyMetadata(
                            fkRs.getString("FK_NAME"),
                            fkRs.getString("FKCOLUMN_NAME"),
                            fkRs.getString("PKTABLE_SCHEM"),
                            fkRs.getString("PKTABLE_NAME"),
                            fkRs.getString("PKCOLUMN_NAME")
                    ));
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
                spec.engine(),
                OffsetDateTime.now(ZoneOffset.UTC),
                tables
        );
    }

    static boolean isSystemSchema(String schema) {
        if (schema == null) {
            return false;
        }
        String upper = schema.toUpperCase(Locale.ROOT);
        return SYSTEM_SCHEMAS.contains(upper) || upper.startsWith("PG_TOAST") || upper.startsWith("APEX_");
    }

    private static boolean isExcludedTable(String schema, String tableName) {
        if (isSystemSchema(schema)) {
            return true;
        }
        String upperTable = tableName.toUpperCase(Locale.ROOT);
        return upperTable.equals("FLYWAY_SCHEMA_HISTORY") || upperTable.startsWith("BIN$");
    }

    static final class TableBuilder {
        final String schemaName;
        final String tableName;
        final String tableType;
        final String comment;
        final List<ColumnMetadata> columns = new ArrayList<>();
        final List<ForeignKeyMetadata> foreignKeys = new ArrayList<>();

        TableBuilder(String schemaName, String tableName, String tableType, String comment) {
            this.schemaName = schemaName;
            this.tableName = tableName;
            this.tableType = tableType;
            this.comment = comment;
        }
    }
}
