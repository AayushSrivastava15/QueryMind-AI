package com.querymind.governance;

import com.querymind.audit.AuditService;
import com.querymind.auth.SecurityContext;
import com.querymind.common.api.ApiResponse;
import com.querymind.common.config.CorrelationAndSecurityHeadersFilter;
import com.querymind.connection.ConnectionService;
import com.querymind.connection.DatabaseConnectionEntity;
import com.querymind.schema.SchemaGraph;
import com.querymind.schema.SchemaIntelligenceService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Exposes deterministic SQL AST validation and policy governance checks for AI-generated or user-edited SQL (C11/C12).
 */
@RestController
@RequestMapping("/api/v1/workspaces/{workspaceId}/connections/{connectionId}/sql")
public class SqlGovernanceController {

    private final ConnectionService connectionService;
    private final SchemaIntelligenceService schemaService;
    private final SqlGovernanceService governanceService;
    private final AuditService auditService;

    public SqlGovernanceController(
            ConnectionService connectionService,
            SchemaIntelligenceService schemaService,
            SqlGovernanceService governanceService,
            AuditService auditService
    ) {
        this.connectionService = connectionService;
        this.schemaService = schemaService;
        this.governanceService = governanceService;
        this.auditService = auditService;
    }

    @PostMapping("/validate")
    public ResponseEntity<ApiResponse<SqlGovernanceResult>> validateSql(
            Authentication authentication,
            @PathVariable String workspaceId,
            @PathVariable String connectionId,
            @Valid @RequestBody SqlValidateRequest body,
            HttpServletRequest request
    ) {
        SecurityContext ctx = (SecurityContext) authentication.getPrincipal();
        DatabaseConnectionEntity conn = connectionService.requireWorkspaceConnection(ctx, workspaceId, connectionId);

        SchemaGraph graph = null;
        try {
            graph = schemaService.getSchema(ctx, workspaceId, connectionId);
        } catch (RuntimeException ignored) {
            // Policy AST checks remain deterministic even when live target DB is unreachable
        }

        SqlGovernanceResult result = governanceService.evaluate(body.sql(), conn.getEngine(), graph);
        if (!result.valid()) {
            auditService.recordEvent(
                    workspaceId,
                    connectionId,
                    ctx.userId(),
                    "SQL_POLICY_DENIED",
                    "DENIED",
                    conn.getEngine().name(),
                    conn.getLabel(),
                    "{\"violationCode\":\"" + result.violationCode() + "\"}"
            );
        }

        Object attr = request.getAttribute(CorrelationAndSecurityHeadersFilter.TRACE_ID_ATTRIBUTE);
        String traceId = attr != null ? attr.toString() : "unknown";
        return ResponseEntity.ok(ApiResponse.ok(result, traceId));
    }
}
