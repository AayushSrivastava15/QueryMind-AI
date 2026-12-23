package com.querymind.query;

import com.querymind.ai.AiProviderException;
import com.querymind.ai.stream.ActivityEvent;
import com.querymind.ai.stream.QueryStreamListener;
import com.querymind.ai.stream.StreamTokenEvent;
import com.querymind.auth.SecurityContext;
import com.querymind.common.api.ApiError;
import com.querymind.common.api.ApiResponse;
import com.querymind.common.config.CorrelationAndSecurityHeadersFilter;
import jakarta.annotation.PreDestroy;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import java.io.IOException;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CancellationException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.function.BooleanSupplier;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

/**
 * Exposes single-connection NL-to-SQL session and candidate generation endpoints (C3 / C10).
 */
@RestController
@RequestMapping("/api/v1/workspaces/{workspaceId}/connections/{connectionId}")
public class QuerySessionController {

    private static final long SSE_TIMEOUT_MS = 180_000L;

    private final QueryGenerationService queryService;
    private final ExecutorService streamExecutor = Executors.newVirtualThreadPerTaskExecutor();

    public QuerySessionController(QueryGenerationService queryService) {
        this.queryService = queryService;
    }

    @PreDestroy
    public void shutdownExecutor() {
        streamExecutor.shutdownNow();
    }

    @GetMapping("/sessions")
    public ResponseEntity<ApiResponse<List<QuerySessionDto>>> listSessions(
            Authentication authentication,
            @PathVariable String workspaceId,
            @PathVariable String connectionId,
            HttpServletRequest request
    ) {
        SecurityContext ctx = (SecurityContext) authentication.getPrincipal();
        List<QuerySessionDto> sessions = queryService.listSessions(ctx, workspaceId, connectionId);
        return ResponseEntity.ok(ApiResponse.ok(sessions, resolveTraceId(request)));
    }

    @PostMapping("/sessions")
    public ResponseEntity<ApiResponse<QuerySessionDto>> createSession(
            Authentication authentication,
            @PathVariable String workspaceId,
            @PathVariable String connectionId,
            @Valid @RequestBody(required = false) CreateQuerySessionRequest body,
            HttpServletRequest request
    ) {
        SecurityContext ctx = (SecurityContext) authentication.getPrincipal();
        QuerySessionDto created = queryService.createSession(ctx, workspaceId, connectionId, body);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok(created, resolveTraceId(request)));
    }

    @GetMapping("/sessions/{sessionId}")
    public ResponseEntity<ApiResponse<QuerySessionDto>> getSession(
            Authentication authentication,
            @PathVariable String workspaceId,
            @PathVariable String connectionId,
            @PathVariable String sessionId,
            HttpServletRequest request
    ) {
        SecurityContext ctx = (SecurityContext) authentication.getPrincipal();
        QuerySessionDto session = queryService.getSession(ctx, workspaceId, connectionId, sessionId);
        return ResponseEntity.ok(ApiResponse.ok(session, resolveTraceId(request)));
    }

    @PatchMapping("/sessions/{sessionId}")
    public ResponseEntity<ApiResponse<QuerySessionDto>> renameSession(
            Authentication authentication,
            @PathVariable String workspaceId,
            @PathVariable String connectionId,
            @PathVariable String sessionId,
            @Valid @RequestBody CreateQuerySessionRequest body,
            HttpServletRequest request
    ) {
        String title = body != null ? body.title() : null;
        if (title == null || title.isBlank()) {
            return ResponseEntity.badRequest().body(ApiResponse.error(
                    new com.querymind.common.api.ApiError("VALIDATION_ERROR", "Chat title must not be empty."),
                    resolveTraceId(request)
            ));
        }
        SecurityContext ctx = (SecurityContext) authentication.getPrincipal();
        QuerySessionDto updated = queryService.renameSession(ctx, workspaceId, connectionId, sessionId, title);
        return ResponseEntity.ok(ApiResponse.ok(updated, resolveTraceId(request)));
    }

    @DeleteMapping("/sessions/{sessionId}")
    public ResponseEntity<ApiResponse<Void>> deleteSession(
            Authentication authentication,
            @PathVariable String workspaceId,
            @PathVariable String connectionId,
            @PathVariable String sessionId,
            HttpServletRequest request
    ) {
        SecurityContext ctx = (SecurityContext) authentication.getPrincipal();
        queryService.deleteSession(ctx, workspaceId, connectionId, sessionId);
        return ResponseEntity.ok(ApiResponse.ok(null, resolveTraceId(request)));
    }

    @PostMapping("/sessions/{sessionId}/queries")
    public ResponseEntity<ApiResponse<GeneratedQueryDto>> generateSql(
            Authentication authentication,
            @PathVariable String workspaceId,
            @PathVariable String connectionId,
            @PathVariable String sessionId,
            @Valid @RequestBody GenerateSqlRequest body,
            HttpServletRequest request
    ) {
        SecurityContext ctx = (SecurityContext) authentication.getPrincipal();
        GeneratedQueryDto generated = queryService.generateSql(ctx, workspaceId, connectionId, sessionId, body);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok(generated, resolveTraceId(request)));
    }

    @PostMapping("/incognito/queries")
    public ResponseEntity<ApiResponse<GeneratedQueryDto>> generateIncognitoSql(
            Authentication authentication,
            @PathVariable String workspaceId,
            @PathVariable String connectionId,
            @Valid @RequestBody GenerateSqlRequest body,
            HttpServletRequest request
    ) {
        SecurityContext ctx = (SecurityContext) authentication.getPrincipal();
        GeneratedQueryDto generated = queryService.generateIncognitoSql(ctx, workspaceId, connectionId, body);
        return ResponseEntity.ok(ApiResponse.ok(generated, resolveTraceId(request)));
    }

    @PostMapping(value = "/sessions/{sessionId}/queries/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter streamGenerateSql(
            Authentication authentication,
            @PathVariable String workspaceId,
            @PathVariable String connectionId,
            @PathVariable String sessionId,
            @Valid @RequestBody GenerateSqlRequest body,
            HttpServletRequest request,
            HttpServletResponse response
    ) {
        SecurityContext ctx = (SecurityContext) authentication.getPrincipal();
        String traceId = resolveTraceId(request);
        prepareSseHeaders(response);
        return executeStream(
                traceId,
                listener -> queryService.generateSqlWithStream(ctx, workspaceId, connectionId, sessionId, body, listener)
        );
    }

    @PostMapping(value = "/incognito/queries/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter streamGenerateIncognitoSql(
            Authentication authentication,
            @PathVariable String workspaceId,
            @PathVariable String connectionId,
            @Valid @RequestBody GenerateSqlRequest body,
            HttpServletRequest request,
            HttpServletResponse response
    ) {
        SecurityContext ctx = (SecurityContext) authentication.getPrincipal();
        String traceId = resolveTraceId(request);
        prepareSseHeaders(response);
        return executeStream(
                traceId,
                listener -> queryService.generateIncognitoSqlWithStream(ctx, workspaceId, connectionId, body, listener)
        );
    }

    private void prepareSseHeaders(HttpServletResponse response) {
        response.setHeader("Cache-Control", "no-cache, no-transform");
        response.setHeader("X-Accel-Buffering", "no");
        response.setHeader("Connection", "keep-alive");
    }

    private SseEmitter executeStream(
            String traceId,
            java.util.function.Function<QueryStreamListener, GeneratedQueryDto> task
    ) {
        SseEmitter emitter = new SseEmitter(SSE_TIMEOUT_MS);
        AtomicBoolean cancelled = new AtomicBoolean(false);
        Object sendLock = new Object();

        emitter.onCompletion(() -> cancelled.set(true));
        emitter.onTimeout(() -> cancelled.set(true));
        emitter.onError(ex -> cancelled.set(true));

        QueryStreamListener listener = new QueryStreamListener() {
            @Override
            public void onActivity(ActivityEvent event) {
                safeSend(emitter, cancelled, sendLock, "activity", event);
            }

            @Override
            public void onToken(String field, String delta) {
                safeSend(emitter, cancelled, sendLock, "token",
                        new StreamTokenEvent(field, delta, Instant.now().toString()));
            }

            @Override
            public BooleanSupplier cancelledSupplier() {
                return cancelled::get;
            }
        };

        streamExecutor.submit(() -> {
            try {
                GeneratedQueryDto result = task.apply(listener);
                if (!cancelled.get()) {
                    safeSend(emitter, cancelled, sendLock, "result", result);
                    safeSend(emitter, cancelled, sendLock, "done", Map.of(
                            "status", "COMPLETED",
                            "timestamp", Instant.now().toString(),
                            "traceId", traceId
                    ));
                    emitter.complete();
                }
            } catch (CancellationException ex) {
                if (!cancelled.get()) {
                    safeSend(emitter, cancelled, sendLock, "done", Map.of(
                            "status", "CANCELLED",
                            "timestamp", Instant.now().toString(),
                            "traceId", traceId
                    ));
                    emitter.complete();
                }
            } catch (AiProviderException ex) {
                if (!cancelled.get()) {
                    safeSend(emitter, cancelled, sendLock, "error",
                            ApiResponse.error(new ApiError(ex.errorCode(), ex.getMessage()), traceId));
                    emitter.complete();
                }
            } catch (RuntimeException ex) {
                if (!cancelled.get()) {
                    String safeMsg = ex.getMessage() != null && !ex.getMessage().isBlank()
                            ? ex.getMessage()
                            : "Unable to complete SQL generation stream.";
                    safeSend(emitter, cancelled, sendLock, "error",
                            ApiResponse.error(new ApiError("STREAM_GENERATION_FAILED", safeMsg), traceId));
                    emitter.complete();
                }
            }
        });

        return emitter;
    }

    private void safeSend(
            SseEmitter emitter,
            AtomicBoolean cancelled,
            Object sendLock,
            String eventName,
            Object data
    ) {
        if (cancelled.get()) {
            return;
        }
        synchronized (sendLock) {
            if (cancelled.get()) {
                return;
            }
            try {
                emitter.send(SseEmitter.event().name(eventName).data(data));
            } catch (IOException | IllegalStateException ex) {
                cancelled.set(true);
            }
        }
    }

    private String resolveTraceId(HttpServletRequest request) {
        Object attr = request.getAttribute(CorrelationAndSecurityHeadersFilter.TRACE_ID_ATTRIBUTE);
        return attr != null ? attr.toString() : "unknown";
    }
}
