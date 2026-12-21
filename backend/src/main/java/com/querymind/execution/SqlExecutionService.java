package com.querymind.execution;

import com.querymind.ai.DbErrorSanitizer;
import com.querymind.audit.AuditService;
import com.querymind.auth.SecurityContext;
import com.querymind.common.config.AppProperties;
import com.querymind.connection.ConnectionPoolManager;
import com.querymind.connection.ConnectionService;
import com.querymind.connection.DatabaseEngine;
import com.querymind.governance.SqlGovernanceResult;
import com.querymind.governance.SqlGovernanceService;
import com.querymind.governance.SqlOperationType;
import com.querymind.results.ColumnInfo;
import com.querymind.results.PagedResultResponse;
import com.querymind.results.ResultBufferService;
import com.querymind.schema.SchemaGraph;
import com.querymind.schema.SchemaIntelligenceService;
import java.sql.Connection;
import java.sql.ResultSet;
import java.sql.ResultSetMetaData;
import java.sql.SQLException;
import java.sql.SQLTimeoutException;
import java.sql.Statement;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import org.springframework.stereotype.Service;

/**
 * Controlled SQL Execution Engine (Component 14, ADR-003):
 * atomic single-use approval claim, TOCTOU AST re-validation, DB-enforced read-only SELECTs,
 * pre-commit affected-row threshold rollback on writes, INDETERMINATE commit handling, and dirty pool eviction.
 */
@Service
public class SqlExecutionService {

    private final ConnectionService connectionService;
    private final ConnectionPoolManager poolManager;
    private final SchemaIntelligenceService schemaService;
    private final SqlGovernanceService governanceService;
    private final SqlApprovalService approvalService;
    private final SqlExecutionRepository executionRepository;
    private final ResultBufferService resultBufferService;
    private final DbErrorSanitizer errorSanitizer;
    private final AuditService auditService;
    private final AppProperties appProperties;

    public SqlExecutionService(
            ConnectionService connectionService,
            ConnectionPoolManager poolManager,
            SchemaIntelligenceService schemaService,
            SqlGovernanceService governanceService,
            SqlApprovalService approvalService,
            SqlExecutionRepository executionRepository,
            ResultBufferService resultBufferService,
            DbErrorSanitizer errorSanitizer,
            AuditService auditService,
            AppProperties appProperties
    ) {
        this.connectionService = connectionService;
        this.poolManager = poolManager;
        this.schemaService = schemaService;
        this.governanceService = governanceService;
        this.approvalService = approvalService;
        this.executionRepository = executionRepository;
        this.resultBufferService = resultBufferService;
        this.errorSanitizer = errorSanitizer;
        this.auditService = auditService;
        this.appProperties = appProperties;
    }

    public ExecutionResponse executeApproved(
            SecurityContext ctx,
            String workspaceId,
            String connectionId,
            String approvalId,
            ExecuteApprovalRequest request
    ) {
        ConnectionService.AuthenticatedConnectionHandle handle =
                connectionService.acquireAuthenticatedConnection(ctx, workspaceId, connectionId);

        // 1. Atomic single-use CAS claim (APPROVED -> EXECUTING)
        SqlApprovalEntity claimed = approvalService.atomicClaimForExecution(
                ctx, workspaceId, connectionId, approvalId, request.idempotencyKey()
        );

        String executionId = UUID.randomUUID().toString();
        long startNanos = System.nanoTime();
        boolean dirtyConnection = false;

        try {
            // 2. Verify connection configVersion & targetFingerprint have not drifted
            if (claimed.getConnectionConfigVersion() != handle.entity().getConfigVersion()
                    || !claimed.getTargetFingerprint().equals(handle.entity().getTargetFingerprint())) {
                approvalService.markTerminalStatus(claimed.getId(), ApprovalStatus.INVALIDATED);
                throw new ApprovalConflictException("Connection configuration changed; approval was invalidated.");
            }

            // 3. Independent pre-execution AST re-validation (TOCTOU guard)
            SchemaGraph graph = null;
            try {
                graph = schemaService.getSchema(ctx, workspaceId, connectionId);
            } catch (RuntimeException ignored) {
                // Policy check proceeds deterministically
            }
            SqlGovernanceResult recheck = governanceService.evaluate(claimed.getSqlText(), handle.entity().getEngine(), graph);
            if (!recheck.valid()
                    || !SqlApprovalService.sha256Hex(recheck.canonicalSql()).equals(claimed.getSqlSha256())
                    || !recheck.astHash().equals(claimed.getAstHash())) {
                approvalService.markTerminalStatus(claimed.getId(), ApprovalStatus.INVALIDATED);
                throw new ApprovalConflictException("SQL failed pre-execution AST revalidation and was blocked.");
            }

            boolean isRead = recheck.operationType() == SqlOperationType.SELECT;
            ExecutionOutcome outcome = ExecutionOutcome.FAILED;
            long rowCount = 0L;
            boolean truncated = false;
            String sanitizedError = null;
            PagedResultResponse initialPage = null;

            try (Connection conn = handle.dataSource().getConnection()) {
                conn.setAutoCommit(false);
                boolean isH2 = isH2(conn);

                if (isRead) {
                    if (!isH2 && handle.entity().getEngine() == DatabaseEngine.ORACLE) {
                        // Start from clean transaction boundary to avoid ORA-01453
                        conn.rollback();
                        try (Statement ro = conn.createStatement()) {
                            ro.execute("SET TRANSACTION READ ONLY");
                        }
                    } else if (!isH2 && handle.entity().getEngine() == DatabaseEngine.POSTGRESQL) {
                        conn.rollback();
                        try (Statement ro = conn.createStatement()) {
                            ro.execute("BEGIN READ ONLY");
                        }
                    } else {
                        conn.setReadOnly(true);
                    }

                    int maxRows = appProperties.execution().maxSelectRows();
                    List<ColumnInfo> columns = new ArrayList<>();
                    List<List<Object>> rows = new ArrayList<>();

                    try (Statement st = conn.createStatement()) {
                        st.setQueryTimeout(appProperties.execution().queryTimeoutSeconds());
                        st.setMaxRows(maxRows + 1);
                        try (ResultSet rs = st.executeQuery(recheck.canonicalSql())) {
                            ResultSetMetaData meta = rs.getMetaData();
                            int colCount = meta.getColumnCount();
                            for (int c = 1; c <= colCount; c++) {
                                columns.add(new ColumnInfo(meta.getColumnLabel(c), meta.getColumnTypeName(c)));
                            }
                            while (rs.next()) {
                                if (rows.size() >= maxRows) {
                                    truncated = true;
                                    break;
                                }
                                List<Object> row = new ArrayList<>(colCount);
                                for (int c = 1; c <= colCount; c++) {
                                    row.add(normalizeCellValue(rs.getObject(c)));
                                }
                                rows.add(row);
                            }
                        }
                    } finally {
                        try {
                            conn.rollback();
                        } catch (SQLException rollbackEx) {
                            dirtyConnection = true;
                        }
                    }

                    rowCount = rows.size();
                    outcome = ExecutionOutcome.SUCCEEDED;
                    resultBufferService.storeResult(workspaceId, ctx.userId(), executionId, columns, rows, truncated);
                    initialPage = resultBufferService.getPage(ctx, workspaceId, executionId, 0, 25, null, "asc", null);
                } else {
                    int maxWriteRows = appProperties.execution().maxWriteAffectedRows();
                    long affected;
                    try (Statement st = conn.createStatement()) {
                        st.setQueryTimeout(appProperties.execution().queryTimeoutSeconds());
                        affected = st.executeLargeUpdate(recheck.canonicalSql());
                    }

                    if (affected > maxWriteRows) {
                        conn.rollback();
                        outcome = ExecutionOutcome.ROLLED_BACK;
                        rowCount = affected;
                        sanitizedError = "Write affected " + affected + " rows, exceeding limit of " + maxWriteRows + "; transaction rolled back.";
                    } else {
                        try {
                            conn.commit();
                            outcome = ExecutionOutcome.SUCCEEDED;
                            rowCount = affected;
                        } catch (SQLException commitEx) {
                            dirtyConnection = true;
                            outcome = ExecutionOutcome.INDETERMINATE;
                            rowCount = affected;
                            sanitizedError = "Commit acknowledgement lost; outcome is INDETERMINATE and will not be auto-retried.";
                        }
                    }
                }
            } catch (SQLTimeoutException ex) {
                dirtyConnection = true;
                outcome = ExecutionOutcome.TIMED_OUT;
                sanitizedError = errorSanitizer.sanitize("Query timed out: " + ex.getMessage());
            } catch (SQLException ex) {
                dirtyConnection = true;
                outcome = ExecutionOutcome.FAILED;
                sanitizedError = errorSanitizer.sanitize(ex.getMessage());
                if (sanitizedError != null && sanitizedError.contains("UNKNOWN_IDENTIFIER")) {
                    schemaService.invalidateConnectionCache(workspaceId, connectionId);
                }
            }

            if (dirtyConnection) {
                poolManager.evictPool(connectionId);
            }

            long durationMs = (System.nanoTime() - startNanos) / 1_000_000L;
            SqlExecutionEntity saved = executionRepository.save(new SqlExecutionEntity(
                    executionId,
                    claimed.getId(),
                    workspaceId,
                    connectionId,
                    ctx.userId(),
                    recheck.operationType().name(),
                    outcome,
                    rowCount,
                    truncated,
                    durationMs,
                    sanitizedError
            ));

            approvalService.markTerminalStatus(claimed.getId(), ApprovalStatus.CONSUMED);
            auditService.recordEvent(
                    workspaceId,
                    connectionId,
                    ctx.userId(),
                    "SQL_EXECUTION_" + outcome.name(),
                    outcome == ExecutionOutcome.SUCCEEDED ? "SUCCEEDED" : "FAILED",
                    handle.entity().getEngine().name(),
                    handle.entity().getLabel(),
                    "{\"operationType\":\"" + recheck.operationType().name() + "\",\"rowCount\":" + rowCount + ",\"durationMs\":" + durationMs + "}"
            );

            return new ExecutionResponse(
                    saved.getId(),
                    saved.getApprovalId(),
                    saved.getOperationType(),
                    saved.getOutcome(),
                    saved.getRowCount(),
                    saved.isTruncated(),
                    saved.getDurationMs(),
                    saved.getSanitizedError(),
                    initialPage,
                    saved.getCreatedAt()
            );
        } catch (ApprovalConflictException | ApprovalExpiredException ex) {
            throw ex;
        } catch (RuntimeException ex) {
            approvalService.markTerminalStatus(claimed.getId(), ApprovalStatus.CONSUMED);
            throw ex;
        }
    }

    private boolean isH2(Connection conn) throws SQLException {
        String name = conn.getMetaData().getDatabaseProductName();
        return name != null && name.toUpperCase(Locale.ROOT).contains("H2");
    }

    private Object normalizeCellValue(Object raw) {
        if (raw == null) {
            return null;
        }
        if (raw instanceof Number || raw instanceof Boolean || raw instanceof String) {
            return raw;
        }
        if (raw instanceof byte[]) {
            return "<BINARY>";
        }
        return raw.toString();
    }
}
