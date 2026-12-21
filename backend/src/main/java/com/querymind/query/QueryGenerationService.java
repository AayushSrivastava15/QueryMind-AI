package com.querymind.query;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.querymind.ai.AiGateway;
import com.querymind.ai.AiGenerationRequest;
import com.querymind.ai.AiSqlCandidate;
import com.querymind.ai.DbErrorSanitizer;
import com.querymind.ai.PromptBuilder;
import com.querymind.audit.AuditService;
import com.querymind.auth.SecurityContext;
import com.querymind.connection.ConnectionService;
import com.querymind.connection.DatabaseConnectionEntity;
import com.querymind.governance.PolicyDecisionType;
import com.querymind.governance.SqlGovernanceResult;
import com.querymind.governance.SqlGovernanceService;
import com.querymind.governance.SqlOperationType;
import com.querymind.schema.SchemaGraph;
import com.querymind.schema.SchemaIntelligenceService;
import com.querymind.schema.SchemaSlice;
import com.querymind.workspace.WorkspaceDto;
import com.querymind.workspace.WorkspaceService;
import java.util.ArrayList;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

/**
 * Orchestrates single-connection NL-to-SQL sessions, schema linking, AI inference,
 * and mandatory C11/C12 deterministic AST governance (Component 10).
 * Never approves or executes generated SQL.
 */
@Service
public class QueryGenerationService {

    private static final int MAX_CONTEXT_TURNS = 3;
    private static final TypeReference<List<String>> STRING_LIST_TYPE = new TypeReference<>() {};

    private final WorkspaceService workspaceService;
    private final ConnectionService connectionService;
    private final SchemaIntelligenceService schemaService;
    private final PromptBuilder promptBuilder;
    private final DbErrorSanitizer errorSanitizer;
    private final AiGateway aiGateway;
    private final SqlGovernanceService governanceService;
    private final QuerySessionRepository sessionRepository;
    private final GeneratedQueryRepository queryRepository;
    private final AuditService auditService;
    private final ObjectMapper objectMapper;

    public QueryGenerationService(
            WorkspaceService workspaceService,
            ConnectionService connectionService,
            SchemaIntelligenceService schemaService,
            PromptBuilder promptBuilder,
            DbErrorSanitizer errorSanitizer,
            AiGateway aiGateway,
            SqlGovernanceService governanceService,
            QuerySessionRepository sessionRepository,
            GeneratedQueryRepository queryRepository,
            AuditService auditService,
            ObjectMapper objectMapper
    ) {
        this.workspaceService = workspaceService;
        this.connectionService = connectionService;
        this.schemaService = schemaService;
        this.promptBuilder = promptBuilder;
        this.errorSanitizer = errorSanitizer;
        this.aiGateway = aiGateway;
        this.governanceService = governanceService;
        this.sessionRepository = sessionRepository;
        this.queryRepository = queryRepository;
        this.auditService = auditService;
        this.objectMapper = objectMapper;
    }

    @Transactional
    public List<QuerySessionDto> listSessions(
            SecurityContext ctx,
            String workspaceId,
            String connectionId
    ) {
        connectionService.requireWorkspaceConnection(ctx, workspaceId, connectionId);
        return sessionRepository
                .findAllByWorkspaceIdAndConnectionIdOrderByUpdatedAtDesc(workspaceId, connectionId)
                .stream()
                .map(QuerySessionDto::summary)
                .toList();
    }

    @Transactional
    public QuerySessionDto createSession(
            SecurityContext ctx,
            String workspaceId,
            String connectionId,
            CreateQuerySessionRequest request
    ) {
        DatabaseConnectionEntity conn = connectionService.requireWorkspaceConnection(ctx, workspaceId, connectionId);
        String title = (request != null && StringUtils.hasText(request.title()))
                ? request.title().trim()
                : conn.getLabel() + " Session";

        QuerySessionEntity saved = sessionRepository.save(
                new QuerySessionEntity(workspaceId, connectionId, ctx.userId(), title)
        );
        auditService.recordEvent(
                workspaceId,
                connectionId,
                ctx.userId(),
                "QUERY_SESSION_CREATED",
                "SUCCEEDED",
                conn.getEngine().name(),
                conn.getLabel(),
                null
        );
        return QuerySessionDto.summary(saved);
    }

    @Transactional
    public QuerySessionDto getSession(
            SecurityContext ctx,
            String workspaceId,
            String connectionId,
            String sessionId
    ) {
        DatabaseConnectionEntity conn = connectionService.requireWorkspaceConnection(ctx, workspaceId, connectionId);
        QuerySessionEntity session = requireConnectionBoundSession(workspaceId, connectionId, sessionId);
        List<GeneratedQueryDto> turns = queryRepository.findAllBySessionIdOrderByCreatedAtAsc(session.getId())
                .stream()
                .map(entity -> toDto(entity, conn))
                .toList();

        return new QuerySessionDto(
                session.getId(),
                session.getWorkspaceId(),
                session.getConnectionId(),
                session.getTitle(),
                session.getStatus(),
                session.getCreatedAt(),
                session.getUpdatedAt(),
                turns
        );
    }

    @Transactional
    public GeneratedQueryDto generateSql(
            SecurityContext ctx,
            String workspaceId,
            String connectionId,
            String sessionId,
            GenerateSqlRequest request
    ) {
        WorkspaceDto workspace = workspaceService.getWorkspace(ctx, workspaceId);
        DatabaseConnectionEntity conn = connectionService.requireWorkspaceConnection(ctx, workspaceId, connectionId);
        QuerySessionEntity session = requireConnectionBoundSession(workspaceId, connectionId, sessionId);

        SchemaGraph graph = schemaService.getSchema(ctx, workspaceId, connectionId);
        SchemaSlice slice = schemaService.retrieveRelevantSlice(ctx, workspaceId, connectionId, request.prompt());
        String sanitizedError = errorSanitizer.sanitize(request.errorFeedback());

        List<GeneratedQueryEntity> history = queryRepository.findAllBySessionIdOrderByCreatedAtAsc(sessionId);
        List<PromptBuilder.ConversationTurn> recentTurns = extractRecentTurns(history);

        String systemPrompt = promptBuilder.buildSystemPrompt(conn.getEngine());
        String userPrompt = promptBuilder.buildUserPrompt(slice, recentTurns, request.prompt().trim(), sanitizedError);

        String effectiveMode = StringUtils.hasText(request.byokApiKey())
                ? "BYOK"
                : workspace.aiModePreference();

        AiSqlCandidate candidate = aiGateway.generateSqlCandidate(new AiGenerationRequest(
                effectiveMode,
                systemPrompt,
                userPrompt,
                request.byokProviderType(),
                request.byokBaseUrl(),
                request.byokApiKey(),
                request.byokModel()
        ));

        SqlGovernanceResult governance = null;
        String finalSql = null;
        if (!candidate.needsClarification()) {
            governance = governanceService.evaluate(candidate.sql(), conn.getEngine(), graph);
            finalSql = governance.canonicalSql() != null ? governance.canonicalSql() : candidate.sql();
        }

        GeneratedQueryEntity persisted = queryRepository.save(new GeneratedQueryEntity(
                sessionId,
                workspaceId,
                connectionId,
                ctx.userId(),
                request.prompt().trim(),
                sanitizedError,
                candidate.needsClarification(),
                writeJsonList(candidate.clarificationQuestions()),
                finalSql,
                candidate.explanation(),
                governance != null ? governance.operationType().name() : null,
                governance != null ? governance.decision().name() : null,
                governance != null ? writeJsonList(governance.warnings()) : null,
                governance != null ? writeJsonList(governance.referencedTables()) : null,
                governance != null ? governance.astHash() : null
        ));

        session.touch();
        sessionRepository.save(session);

        String auditType = candidate.needsClarification()
                ? "SQL_CLARIFICATION_REQUESTED"
                : (governance.valid() ? "SQL_CANDIDATE_GENERATED" : "SQL_CANDIDATE_POLICY_DENIED");
        String auditOutcome = (!candidate.needsClarification() && !governance.valid()) ? "DENIED" : "SUCCEEDED";

        auditService.recordEvent(
                workspaceId,
                connectionId,
                ctx.userId(),
                auditType,
                auditOutcome,
                conn.getEngine().name(),
                conn.getLabel(),
                governance != null && governance.violationCode() != null
                        ? "{\"violationCode\":\"" + governance.violationCode() + "\"}"
                        : null
        );

        return new GeneratedQueryDto(
                persisted.getId(),
                persisted.getSessionId(),
                persisted.getConnectionId(),
                persisted.getPromptText(),
                persisted.getSanitizedErrorContext(),
                persisted.isNeedsClarification(),
                candidate.clarificationQuestions(),
                persisted.getCandidateSql(),
                persisted.getExplanation(),
                governance,
                persisted.getCreatedAt()
        );
    }

    private QuerySessionEntity requireConnectionBoundSession(
            String workspaceId,
            String connectionId,
            String sessionId
    ) {
        QuerySessionEntity session = sessionRepository.findByIdAndWorkspaceId(sessionId, workspaceId)
                .orElseThrow(() -> new QuerySessionNotFoundException("Query session was not found in this workspace."));
        if (!session.getConnectionId().equals(connectionId)) {
            throw new QuerySessionConflictException(
                    "Query session is bound to a different database connection. Start a new session when switching connections."
            );
        }
        return session;
    }

    private List<PromptBuilder.ConversationTurn> extractRecentTurns(List<GeneratedQueryEntity> history) {
        if (history.isEmpty()) {
            return List.of();
        }
        int start = Math.max(0, history.size() - MAX_CONTEXT_TURNS);
        List<PromptBuilder.ConversationTurn> turns = new ArrayList<>();
        for (int i = start; i < history.size(); i++) {
            GeneratedQueryEntity q = history.get(i);
            turns.add(new PromptBuilder.ConversationTurn(q.getPromptText(), q.getCandidateSql()));
        }
        return turns;
    }

    private GeneratedQueryDto toDto(GeneratedQueryEntity entity, DatabaseConnectionEntity conn) {
        List<String> questions = readJsonList(entity.getClarificationQuestionsJson());
        SqlGovernanceResult governance = null;
        if (!entity.isNeedsClarification() && entity.getPolicyDecision() != null) {
            PolicyDecisionType decision = PolicyDecisionType.valueOf(entity.getPolicyDecision());
            SqlOperationType opType = entity.getOperationType() != null
                    ? SqlOperationType.valueOf(entity.getOperationType())
                    : SqlOperationType.UNKNOWN;
            List<String> warnings = readJsonList(entity.getPolicyWarningsJson());
            List<String> tables = readJsonList(entity.getReferencedTablesJson());
            boolean valid = decision != PolicyDecisionType.DENY;
            governance = new SqlGovernanceResult(
                    valid,
                    decision,
                    opType,
                    valid ? entity.getCandidateSql() : null,
                    entity.getAstHash(),
                    valid ? null : "POLICY_DENIED",
                    warnings.isEmpty() ? (valid ? "Validated (" + conn.getEngine() + ")" : "Blocked by policy") : warnings.getFirst(),
                    warnings,
                    tables,
                    0
            );
        }
        return new GeneratedQueryDto(
                entity.getId(),
                entity.getSessionId(),
                entity.getConnectionId(),
                entity.getPromptText(),
                entity.getSanitizedErrorContext(),
                entity.isNeedsClarification(),
                questions,
                entity.getCandidateSql(),
                entity.getExplanation(),
                governance,
                entity.getCreatedAt()
        );
    }

    private String writeJsonList(List<String> items) {
        if (items == null || items.isEmpty()) {
            return "[]";
        }
        try {
            return objectMapper.writeValueAsString(items);
        } catch (JsonProcessingException ex) {
            return "[]";
        }
    }

    private List<String> readJsonList(String json) {
        if (!StringUtils.hasText(json)) {
            return List.of();
        }
        try {
            return objectMapper.readValue(json, STRING_LIST_TYPE);
        } catch (JsonProcessingException ex) {
            return List.of();
        }
    }
}
