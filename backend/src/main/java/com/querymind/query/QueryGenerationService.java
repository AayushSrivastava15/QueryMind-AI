package com.querymind.query;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.querymind.ai.AiGateway;
import com.querymind.ai.AiGenerationRequest;
import com.querymind.ai.AiProviderException;
import com.querymind.ai.AiSqlCandidate;
import com.querymind.ai.DbErrorSanitizer;
import com.querymind.ai.PromptBuilder;
import com.querymind.ai.stream.ActivityEvent;
import com.querymind.ai.stream.ActivityEventStatus;
import com.querymind.ai.stream.ActivityStage;
import com.querymind.ai.stream.QueryStreamListener;
import com.querymind.audit.AuditService;
import com.querymind.auth.SecurityContext;
import com.querymind.byok.ByokCredentialService;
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
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CancellationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

/**
 * Orchestrates single-connection NL-to-SQL sessions, schema linking, AI
 * inference,
 * and mandatory C11/C12 deterministic AST governance (Component 10).
 * Never approves or executes generated SQL.
 */
@Service
public class QueryGenerationService {

        private static final int MAX_CONTEXT_TURNS = 6;
        private static final TypeReference<List<String>> STRING_LIST_TYPE = new TypeReference<>() {
        };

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
        private final ByokCredentialService byokCredentialService;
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
                        ByokCredentialService byokCredentialService,
                        ObjectMapper objectMapper) {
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
                this.byokCredentialService = byokCredentialService;
                this.objectMapper = objectMapper;
        }

        @Transactional
        public List<QuerySessionDto> listSessions(
                        SecurityContext ctx,
                        String workspaceId,
                        String connectionId) {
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
                        CreateQuerySessionRequest request) {
                DatabaseConnectionEntity conn = connectionService.requireWorkspaceConnection(ctx, workspaceId,
                                connectionId);
                String title = (request != null && StringUtils.hasText(request.title()))
                                ? request.title().trim()
                                : conn.getLabel() + " Session";

                QuerySessionEntity saved = sessionRepository.save(
                                new QuerySessionEntity(workspaceId, connectionId, ctx.userId(), title));
                auditService.recordEvent(
                                workspaceId,
                                connectionId,
                                ctx.userId(),
                                "QUERY_SESSION_CREATED",
                                "SUCCEEDED",
                                conn.getEngine().name(),
                                conn.getLabel(),
                                null);
                return QuerySessionDto.summary(saved);
        }

        @Transactional
        public QuerySessionDto getSession(
                        SecurityContext ctx,
                        String workspaceId,
                        String connectionId,
                        String sessionId) {
                DatabaseConnectionEntity conn = connectionService.requireWorkspaceConnection(ctx, workspaceId,
                                connectionId);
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
                                turns);
        }

        @Transactional
        public QuerySessionDto renameSession(
                        SecurityContext ctx,
                        String workspaceId,
                        String connectionId,
                        String sessionId,
                        String newTitle) {
                DatabaseConnectionEntity conn = connectionService.requireWorkspaceConnection(ctx, workspaceId,
                                connectionId);
                QuerySessionEntity session = requireConnectionBoundSession(workspaceId, connectionId, sessionId);
                String trimmed = newTitle.trim();
                if (trimmed.length() > 160) {
                        trimmed = trimmed.substring(0, 160);
                }
                session.rename(trimmed);
                QuerySessionEntity saved = sessionRepository.save(session);
                auditService.recordEvent(
                                workspaceId,
                                connectionId,
                                ctx.userId(),
                                "QUERY_SESSION_RENAMED",
                                "SUCCEEDED",
                                conn.getEngine().name(),
                                conn.getLabel(),
                                null);
                return QuerySessionDto.summary(saved);
        }

        @Transactional
        public void deleteSession(
                        SecurityContext ctx,
                        String workspaceId,
                        String connectionId,
                        String sessionId) {
                DatabaseConnectionEntity conn = connectionService.requireWorkspaceConnection(ctx, workspaceId,
                                connectionId);
                QuerySessionEntity session = requireConnectionBoundSession(workspaceId, connectionId, sessionId);
                sessionRepository.delete(session);
                auditService.recordEvent(
                                workspaceId,
                                connectionId,
                                ctx.userId(),
                                "QUERY_SESSION_DELETED",
                                "SUCCEEDED",
                                conn.getEngine().name(),
                                conn.getLabel(),
                                null);
        }

    /**
     * Stateless Incognito NL-to-SQL generation: never persists a query session or turn.
     * AST governance still runs so users can inspect and copy validated SQL without saving history.
     */
    @Transactional(readOnly = true)
    public GeneratedQueryDto generateIncognitoSql(
            SecurityContext ctx,
            String workspaceId,
            String connectionId,
            GenerateSqlRequest request
    ) {
        return generateIncognitoSqlWithStream(ctx, workspaceId, connectionId, request, QueryStreamListener.NOOP);
    }

    @Transactional(readOnly = true)
    public GeneratedQueryDto generateIncognitoSqlWithStream(
            SecurityContext ctx,
            String workspaceId,
            String connectionId,
            GenerateSqlRequest request,
            QueryStreamListener listener
    ) {
        boolean streaming = listener != null && listener != QueryStreamListener.NOOP;
        QueryStreamListener sink = listener != null ? listener : QueryStreamListener.NOOP;

        long stepStart = startStep(sink, ActivityStage.UNDERSTANDING_REQUEST, "Parsing natural language request (Incognito)");
        WorkspaceDto workspace = workspaceService.getWorkspace(ctx, workspaceId);
        completeStep(sink, ActivityStage.UNDERSTANDING_REQUEST, stepStart, "Request parsed (stateless session)");

        throwIfCancelled(sink);
        stepStart = startStep(sink, ActivityStage.INSPECTING_CONNECTION, "Checking workspace access and target connection");
        DatabaseConnectionEntity conn = connectionService.requireWorkspaceConnection(ctx, workspaceId, connectionId);
        completeStep(sink, ActivityStage.INSPECTING_CONNECTION, stepStart, "Target dialect: " + conn.getEngine().name());

        throwIfCancelled(sink);
        stepStart = startStep(sink, ActivityStage.GATHERING_SCHEMA, "Reading schema metadata for this connection");
        SchemaGraph graph = schemaService.getSchema(ctx, workspaceId, connectionId);
        completeStep(sink, ActivityStage.GATHERING_SCHEMA, stepStart, "Loaded " + graph.tables().size() + " table(s)");

        throwIfCancelled(sink);
        stepStart = startStep(sink, ActivityStage.ANALYSING_TABLES, "Selecting relevant tables and foreign keys");
        SchemaSlice slice = schemaService.retrieveRelevantSlice(ctx, workspaceId, connectionId, request.prompt());
        String sanitizedError = errorSanitizer.sanitize(request.errorFeedback());
        completeStep(sink, ActivityStage.ANALYSING_TABLES, stepStart,
                "Linked " + slice.relevantTables().size() + " relevant table(s)");

                long stepStart = startStep(sink, ActivityStage.UNDERSTANDING_REQUEST,
                                "Parsing natural language request (Incognito)");
                WorkspaceDto workspace = workspaceService.getWorkspace(ctx, workspaceId);
                completeStep(sink, ActivityStage.UNDERSTANDING_REQUEST, stepStart,
                                "Request parsed (stateless session)");

                throwIfCancelled(sink);
                stepStart = startStep(sink, ActivityStage.INSPECTING_CONNECTION,
                                "Checking workspace access and target connection");
                DatabaseConnectionEntity conn = connectionService.requireWorkspaceConnection(ctx, workspaceId,
                                connectionId);
                completeStep(sink, ActivityStage.INSPECTING_CONNECTION, stepStart,
                                "Target dialect: " + conn.getEngine().name());

                throwIfCancelled(sink);
                stepStart = startStep(sink, ActivityStage.GATHERING_SCHEMA,
                                "Reading schema metadata for this connection");
                SchemaGraph graph = schemaService.getSchema(ctx, workspaceId, connectionId);
                completeStep(sink, ActivityStage.GATHERING_SCHEMA, stepStart,
                                "Loaded " + graph.tables().size() + " table(s)");

        throwIfCancelled(sink);
        stepStart = startStep(sink, ActivityStage.GENERATING_SQL,
                "Streaming " + conn.getEngine().name() + " SQL candidate");
        long aiStartMs = System.currentTimeMillis();
        AiSqlCandidate candidate;
        try {
            AiGenerationRequest aiRequest = new AiGenerationRequest(
                    effectiveMode,
                    systemPrompt,
                    userPrompt,
                    providerType,
                    baseUrl,
                    apiKey,
                    modelName
            );
            candidate = streaming
                    ? aiGateway.streamSqlCandidate(aiRequest, sink::onToken, sink.cancelledSupplier())
                    : aiGateway.generateSqlCandidate(aiRequest);
            completeStep(sink, ActivityStage.GENERATING_SQL, stepStart,
                    candidate.needsClarification() ? "Clarification requested by model" : "SQL candidate generated");
            if (savedByok != null) {
                byokCredentialService.recordInferenceUsage(
                        savedByok.credentialId(),
                        workspaceId,
                        ctx.userId(),
                        savedByok.modelName(),
                        connectionId,
                        null,
                        true,
                        System.currentTimeMillis() - aiStartMs,
                        null
                );
            }
        } catch (CancellationException ex) {
            cancelStep(sink, ActivityStage.GENERATING_SQL, stepStart, "Generation cancelled by user");
            throw ex;
        } catch (RuntimeException ex) {
            failStep(sink, ActivityStage.GENERATING_SQL, stepStart, "AI generation failed");
            if (savedByok != null) {
                String errCode = ex instanceof AiProviderException ape ? ape.errorCode() : "AI_PROVIDER_ERROR";
                byokCredentialService.recordInferenceUsage(
                        savedByok.credentialId(),
                        workspaceId,
                        ctx.userId(),
                        savedByok.modelName(),
                        connectionId,
                        null,
                        false,
                        System.currentTimeMillis() - aiStartMs,
                        errCode
                );
            }
            throw ex;
        }

        SqlGovernanceResult governance = null;
        String finalSql = null;
        if (!candidate.needsClarification()) {
            throwIfCancelled(sink);
            stepStart = startStep(sink, ActivityStage.VALIDATING_SQL, "Running AST security and policy checks");
            governance = governanceService.evaluate(candidate.sql(), conn.getEngine(), graph);
            finalSql = governance.canonicalSql() != null ? governance.canonicalSql() : candidate.sql();
            if (governance.valid()) {
                completeStep(sink, ActivityStage.VALIDATING_SQL, stepStart,
                        "Policy " + governance.decision().name() + " · " + governance.operationType().name());
            } else {
                failStep(sink, ActivityStage.VALIDATING_SQL, stepStart,
                        "Blocked by policy: " + governance.decision().name());
            }
        }

        stepStart = startStep(sink, ActivityStage.GENERATING_RESPONSE, "Preparing final response");
        GeneratedQueryDto result = new GeneratedQueryDto(
                "incognito-" + UUID.randomUUID(),
                "incognito",
                connectionId,
                request.prompt().trim(),
                sanitizedError,
                candidate.needsClarification(),
                candidate.clarificationQuestions(),
                finalSql,
                candidate.explanation(),
                governance,
                OffsetDateTime.now(ZoneOffset.UTC)
        );
        completeStep(sink, ActivityStage.GENERATING_RESPONSE, stepStart, "Response ready (not saved in Incognito)");
        return result;
    }

    @Transactional
    public GeneratedQueryDto generateSql(
            SecurityContext ctx,
            String workspaceId,
            String connectionId,
            String sessionId,
            GenerateSqlRequest request
    ) {
        return generateSqlWithStream(ctx, workspaceId, connectionId, sessionId, request, QueryStreamListener.NOOP);
    }

    @Transactional
    public GeneratedQueryDto generateSqlWithStream(
            SecurityContext ctx,
            String workspaceId,
            String connectionId,
            String sessionId,
            GenerateSqlRequest request,
            QueryStreamListener listener
    ) {
        boolean streaming = listener != null && listener != QueryStreamListener.NOOP;
        QueryStreamListener sink = listener != null ? listener : QueryStreamListener.NOOP;

        long stepStart = startStep(sink, ActivityStage.UNDERSTANDING_REQUEST, "Parsing natural language request");
        WorkspaceDto workspace = workspaceService.getWorkspace(ctx, workspaceId);
        completeStep(sink, ActivityStage.UNDERSTANDING_REQUEST, stepStart, "Request validated");

        throwIfCancelled(sink);
        stepStart = startStep(sink, ActivityStage.INSPECTING_CONNECTION, "Verifying target connection and session");
        DatabaseConnectionEntity conn = connectionService.requireWorkspaceConnection(ctx, workspaceId, connectionId);
        QuerySessionEntity session = requireConnectionBoundSession(workspaceId, connectionId, sessionId);
        completeStep(sink, ActivityStage.INSPECTING_CONNECTION, stepStart,
                "Target dialect: " + conn.getEngine().name());

        throwIfCancelled(sink);
        stepStart = startStep(sink, ActivityStage.GATHERING_SCHEMA, "Reading schema metadata for this connection");
                throwIfCancelled(sink);
                stepStart = startStep(sink, ActivityStage.INSPECTING_CONNECTION,
                                "Verifying target connection and session");
                DatabaseConnectionEntity conn = connectionService.requireWorkspaceConnection(ctx, workspaceId,
                                connectionId);
                QuerySessionEntity session = requireConnectionBoundSession(workspaceId, connectionId, sessionId);
                completeStep(sink, ActivityStage.INSPECTING_CONNECTION, stepStart,
                                "Target dialect: " + conn.getEngine().name());

        // Combine current prompt with recent referenced tables so short follow-ups ("show me all")
        // keep the active table in <schema_slice> while still pulling any newly mentioned tables.
        String retrievalQuery = buildContextAwareRetrievalQuery(request.prompt(), recentTurns);
        SchemaGraph graph = schemaService.getSchema(ctx, workspaceId, connectionId);
        completeStep(sink, ActivityStage.GATHERING_SCHEMA, stepStart,
                "Loaded " + graph.tables().size() + " table(s)");

        throwIfCancelled(sink);
        stepStart = startStep(sink, ActivityStage.ANALYSING_TABLES, "Selecting relevant tables and relationships");
        SchemaSlice slice = schemaService.retrieveRelevantSlice(ctx, workspaceId, connectionId, retrievalQuery);
        String sanitizedError = errorSanitizer.sanitize(request.errorFeedback());
        completeStep(sink, ActivityStage.ANALYSING_TABLES, stepStart,
                "Linked " + slice.relevantTables().size() + " table(s)"
                        + (recentTurns.isEmpty() ? "" : " with " + recentTurns.size() + " prior turn(s)"));

                // Combine current prompt with recent referenced tables so short follow-ups
                // ("show me all")
                // keep the active table in <schema_slice> while still pulling any newly
                // mentioned tables.
                String retrievalQuery = buildContextAwareRetrievalQuery(request.prompt(), recentTurns);
                SchemaGraph graph = schemaService.getSchema(ctx, workspaceId, connectionId);
                completeStep(sink, ActivityStage.GATHERING_SCHEMA, stepStart,
                                "Loaded " + graph.tables().size() + " table(s)");

                throwIfCancelled(sink);
                stepStart = startStep(sink, ActivityStage.ANALYSING_TABLES,
                                "Selecting relevant tables and relationships");
                SchemaSlice slice = schemaService.retrieveRelevantSlice(ctx, workspaceId, connectionId, retrievalQuery);
                String sanitizedError = errorSanitizer.sanitize(request.errorFeedback());
                completeStep(sink, ActivityStage.ANALYSING_TABLES, stepStart,
                                "Linked " + slice.relevantTables().size() + " table(s)"
                                                + (recentTurns.isEmpty() ? ""
                                                                : " with " + recentTurns.size() + " prior turn(s)"));

                String systemPrompt = promptBuilder.buildSystemPrompt(conn.getEngine());
                String userPrompt = promptBuilder.buildUserPrompt(slice, recentTurns, request.prompt().trim(),
                                sanitizedError);

        throwIfCancelled(sink);
        stepStart = startStep(sink, ActivityStage.GENERATING_SQL,
                "Streaming " + conn.getEngine().name() + " SQL candidate");
        long aiStartMs = System.currentTimeMillis();
        AiSqlCandidate candidate;
        try {
            AiGenerationRequest aiRequest = new AiGenerationRequest(
                    effectiveMode,
                    systemPrompt,
                    userPrompt,
                    providerType,
                    baseUrl,
                    apiKey,
                    modelName
            );
            candidate = streaming
                    ? aiGateway.streamSqlCandidate(aiRequest, sink::onToken, sink.cancelledSupplier())
                    : aiGateway.generateSqlCandidate(aiRequest);
            completeStep(sink, ActivityStage.GENERATING_SQL, stepStart,
                    candidate.needsClarification() ? "Clarification requested by model" : "SQL candidate generated");
            if (savedByok != null) {
                byokCredentialService.recordInferenceUsage(
                        savedByok.credentialId(),
                        workspaceId,
                        ctx.userId(),
                        savedByok.modelName(),
                        connectionId,
                        sessionId,
                        true,
                        System.currentTimeMillis() - aiStartMs,
                        null
                );
            }
        } catch (CancellationException ex) {
            cancelStep(sink, ActivityStage.GENERATING_SQL, stepStart, "Generation cancelled by user");
            throw ex;
        } catch (RuntimeException ex) {
            failStep(sink, ActivityStage.GENERATING_SQL, stepStart, "AI generation failed");
            if (savedByok != null) {
                String errCode = ex instanceof AiProviderException ape ? ape.errorCode() : "AI_PROVIDER_ERROR";
                byokCredentialService.recordInferenceUsage(
                        savedByok.credentialId(),
                        workspaceId,
                        ctx.userId(),
                        savedByok.modelName(),
                        connectionId,
                        sessionId,
                        false,
                        System.currentTimeMillis() - aiStartMs,
                        errCode
                );
            }
            throw ex;
        }

        SqlGovernanceResult governance = null;
        String finalSql = null;
        if (!candidate.needsClarification()) {
            throwIfCancelled(sink);
            stepStart = startStep(sink, ActivityStage.VALIDATING_SQL, "Running AST security and policy checks");
            governance = governanceService.evaluate(candidate.sql(), conn.getEngine(), graph);
            finalSql = governance.canonicalSql() != null ? governance.canonicalSql() : candidate.sql();
            if (governance.valid()) {
                completeStep(sink, ActivityStage.VALIDATING_SQL, stepStart,
                        "Policy " + governance.decision().name() + " · " + governance.operationType().name());
            } else {
                failStep(sink, ActivityStage.VALIDATING_SQL, stepStart,
                        "Blocked by policy: " + governance.decision().name());
            }
        }

        stepStart = startStep(sink, ActivityStage.GENERATING_RESPONSE, "Saving turn and recording audit event");
                throwIfCancelled(sink);
                stepStart = startStep(sink, ActivityStage.GENERATING_SQL,
                                "Streaming " + conn.getEngine().name() + " SQL candidate");
                long aiStartMs = System.currentTimeMillis();
                AiSqlCandidate candidate;
                try {
                        AiGenerationRequest aiRequest = new AiGenerationRequest(
                                        effectiveMode,
                                        systemPrompt,
                                        userPrompt,
                                        providerType,
                                        baseUrl,
                                        apiKey,
                                        modelName);
                        candidate = streaming
                                        ? aiGateway.streamSqlCandidate(aiRequest, sink::onToken,
                                                        sink.cancelledSupplier())
                                        : aiGateway.generateSqlCandidate(aiRequest);
                        completeStep(sink, ActivityStage.GENERATING_SQL, stepStart,
                                        candidate.needsClarification() ? "Clarification requested by model"
                                                        : "SQL candidate generated");
                        if (savedByok != null) {
                                byokCredentialService.recordInferenceUsage(
                                                savedByok.credentialId(),
                                                workspaceId,
                                                ctx.userId(),
                                                savedByok.modelName(),
                                                connectionId,
                                                sessionId,
                                                true,
                                                System.currentTimeMillis() - aiStartMs,
                                                null);
                        }
                } catch (CancellationException ex) {
                        cancelStep(sink, ActivityStage.GENERATING_SQL, stepStart, "Generation cancelled by user");
                        throw ex;
                } catch (RuntimeException ex) {
                        failStep(sink, ActivityStage.GENERATING_SQL, stepStart, "AI generation failed");
                        if (savedByok != null) {
                                String errCode = ex instanceof AiProviderException ape ? ape.errorCode()
                                                : "AI_PROVIDER_ERROR";
                                byokCredentialService.recordInferenceUsage(
                                                savedByok.credentialId(),
                                                workspaceId,
                                                ctx.userId(),
                                                savedByok.modelName(),
                                                connectionId,
                                                sessionId,
                                                false,
                                                System.currentTimeMillis() - aiStartMs,
                                                errCode);
                        }
                        throw ex;
                }

                SqlGovernanceResult governance = null;
                String finalSql = null;
                if (!candidate.needsClarification()) {
                        throwIfCancelled(sink);
                        stepStart = startStep(sink, ActivityStage.VALIDATING_SQL,
                                        "Running AST security and policy checks");
                        governance = governanceService.evaluate(candidate.sql(), conn.getEngine(), graph);
                        finalSql = governance.canonicalSql() != null ? governance.canonicalSql() : candidate.sql();
                        if (governance.valid()) {
                                completeStep(sink, ActivityStage.VALIDATING_SQL, stepStart,
                                                "Policy " + governance.decision().name() + " · "
                                                                + governance.operationType().name());
                        } else {
                                failStep(sink, ActivityStage.VALIDATING_SQL, stepStart,
                                                "Blocked by policy: " + governance.decision().name());
                        }
                }

                stepStart = startStep(sink, ActivityStage.GENERATING_RESPONSE, "Saving turn and recording audit event");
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
                                governance != null ? governance.astHash() : null));

                // Auto-title session from the first user prompt if still using a placeholder
                // name
                if (history.isEmpty() && (session.getTitle().endsWith(" Session")
                                || "New Chat".equalsIgnoreCase(session.getTitle()))) {
                        String autoTitle = request.prompt().trim();
                        if (autoTitle.length() > 60) {
                                autoTitle = autoTitle.substring(0, 60).trim() + "…";
                        }
                        session.rename(autoTitle);
                } else {
                        session.touch();
                }
                sessionRepository.save(session);
        completeStep(sink, ActivityStage.GENERATING_RESPONSE, stepStart, "Final response ready");

        if (governance != null && governance.valid()) {
            sink.onActivity(ActivityEvent.of(
                    ActivityStage.AWAITING_APPROVAL,
                    ActivityEventStatus.PENDING,
                    "Explicit user approval required before execution",
                    null
            ));
        }

                String auditType = candidate.needsClarification()
                                ? "SQL_CLARIFICATION_REQUESTED"
                                : (governance.valid() ? "SQL_CANDIDATE_GENERATED" : "SQL_CANDIDATE_POLICY_DENIED");
                String auditOutcome = (!candidate.needsClarification() && !governance.valid()) ? "DENIED" : "SUCCEEDED";

    private long startStep(QueryStreamListener sink, ActivityStage stage, String message) {
        sink.onActivity(ActivityEvent.of(stage, ActivityEventStatus.RUNNING, message, null));
        return System.nanoTime();
    }

    private void completeStep(QueryStreamListener sink, ActivityStage stage, long startNanos, String message) {
        long durationMs = Math.max(0L, (System.nanoTime() - startNanos) / 1_000_000L);
        sink.onActivity(ActivityEvent.of(stage, ActivityEventStatus.COMPLETED, message, durationMs));
    }

    private void failStep(QueryStreamListener sink, ActivityStage stage, long startNanos, String message) {
        long durationMs = Math.max(0L, (System.nanoTime() - startNanos) / 1_000_000L);
        sink.onActivity(ActivityEvent.of(stage, ActivityEventStatus.FAILED, message, durationMs));
    }

    private void cancelStep(QueryStreamListener sink, ActivityStage stage, long startNanos, String message) {
        long durationMs = Math.max(0L, (System.nanoTime() - startNanos) / 1_000_000L);
        sink.onActivity(ActivityEvent.of(stage, ActivityEventStatus.CANCELLED, message, durationMs));
    }

    private void throwIfCancelled(QueryStreamListener sink) {
        if (sink.cancelledSupplier().getAsBoolean()) {
            throw new CancellationException("AI generation cancelled by user.");
        }
    }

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
                                                : null);
                completeStep(sink, ActivityStage.GENERATING_RESPONSE, stepStart, "Final response ready");

                if (governance != null && governance.valid()) {
                        sink.onActivity(ActivityEvent.of(
                                        ActivityStage.AWAITING_APPROVAL,
                                        ActivityEventStatus.PENDING,
                                        "Explicit user approval required before execution",
                                        null));
                }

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
                                persisted.getCreatedAt());
        }

        private long startStep(QueryStreamListener sink, ActivityStage stage, String message) {
                sink.onActivity(ActivityEvent.of(stage, ActivityEventStatus.RUNNING, message, null));
                return System.nanoTime();
        }

        private void completeStep(QueryStreamListener sink, ActivityStage stage, long startNanos, String message) {
                long durationMs = Math.max(0L, (System.nanoTime() - startNanos) / 1_000_000L);
                sink.onActivity(ActivityEvent.of(stage, ActivityEventStatus.COMPLETED, message, durationMs));
        }

        private void failStep(QueryStreamListener sink, ActivityStage stage, long startNanos, String message) {
                long durationMs = Math.max(0L, (System.nanoTime() - startNanos) / 1_000_000L);
                sink.onActivity(ActivityEvent.of(stage, ActivityEventStatus.FAILED, message, durationMs));
        }

        private void cancelStep(QueryStreamListener sink, ActivityStage stage, long startNanos, String message) {
                long durationMs = Math.max(0L, (System.nanoTime() - startNanos) / 1_000_000L);
                sink.onActivity(ActivityEvent.of(stage, ActivityEventStatus.CANCELLED, message, durationMs));
        }

        private void throwIfCancelled(QueryStreamListener sink) {
                if (sink.cancelledSupplier().getAsBoolean()) {
                        throw new CancellationException("AI generation cancelled by user.");
                }
        }

        private QuerySessionEntity requireConnectionBoundSession(
                        String workspaceId,
                        String connectionId,
                        String sessionId) {
                QuerySessionEntity session = sessionRepository.findByIdAndWorkspaceId(sessionId, workspaceId)
                                .orElseThrow(() -> new QuerySessionNotFoundException(
                                                "Query session was not found in this workspace."));
                if (!session.getConnectionId().equals(connectionId)) {
                        throw new QuerySessionConflictException(
                                        "Query session is bound to a different database connection. Start a new session when switching connections.");
                }
                return session;
        }

        private String buildContextAwareRetrievalQuery(
                        String currentPrompt,
                        List<PromptBuilder.ConversationTurn> recentTurns) {
                if (recentTurns.isEmpty()) {
                        return currentPrompt;
                }
                StringBuilder combined = new StringBuilder(currentPrompt);
                int start = Math.max(0, recentTurns.size() - 2);
                for (int i = start; i < recentTurns.size(); i++) {
                        PromptBuilder.ConversationTurn turn = recentTurns.get(i);
                        if (!turn.referencedTables().isEmpty()) {
                                combined.append(' ').append(String.join(" ", turn.referencedTables()));
                        }
                }
                return combined.toString();
        }

        private List<PromptBuilder.ConversationTurn> extractRecentTurns(List<GeneratedQueryEntity> history) {
                if (history.isEmpty()) {
                        return List.of();
                }
                int start = Math.max(0, history.size() - MAX_CONTEXT_TURNS);
                List<PromptBuilder.ConversationTurn> turns = new ArrayList<>();
                for (int i = start; i < history.size(); i++) {
                        GeneratedQueryEntity q = history.get(i);
                        turns.add(new PromptBuilder.ConversationTurn(
                                        q.getPromptText(),
                                        q.getCandidateSql(),
                                        readJsonList(q.getReferencedTablesJson())));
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
                                        warnings.isEmpty()
                                                        ? (valid ? "Validated (" + conn.getEngine() + ")"
                                                                        : "Blocked by policy")
                                                        : warnings.getFirst(),
                                        warnings,
                                        tables,
                                        0);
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
                                entity.getCreatedAt());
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
