package com.querymind.schema;

import com.querymind.audit.AuditService;
import com.querymind.auth.SecurityContext;
import com.querymind.common.config.AppProperties;
import com.querymind.connection.ConnectionService;
import java.time.Instant;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CompletionException;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Service;

/**
 * Manages tenant-partitioned schema caching, single-flight introspection coalescing, and slice retrieval (C6).
 */
@Service
public class SchemaIntelligenceService {

    private final ConnectionService connectionService;
    private final SchemaRetriever schemaRetriever;
    private final AppProperties appProperties;
    private final AuditService auditService;

    private final ConcurrentHashMap<String, CachedSchema> cache = new ConcurrentHashMap<>();
    private final ConcurrentHashMap<String, CompletableFuture<SchemaGraph>> inFlight = new ConcurrentHashMap<>();

    public SchemaIntelligenceService(
            ConnectionService connectionService,
            SchemaRetriever schemaRetriever,
            AppProperties appProperties,
            AuditService auditService
    ) {
        this.connectionService = connectionService;
        this.schemaRetriever = schemaRetriever;
        this.appProperties = appProperties;
        this.auditService = auditService;
    }

    public SchemaGraph getSchema(SecurityContext ctx, String workspaceId, String connectionId) {
        ConnectionService.AuthenticatedConnectionHandle handle =
                connectionService.acquireAuthenticatedConnection(ctx, workspaceId, connectionId);
        String partitionKey = partitionKey(workspaceId, connectionId, handle.entity().getConfigVersion());

        CachedSchema cached = cache.get(partitionKey);
        if (cached != null && Instant.now().isBefore(cached.expiresAt())) {
            return cached.graph();
        }
        return loadSingleFlight(ctx, handle, partitionKey);
    }

    public SchemaGraph refreshSchema(SecurityContext ctx, String workspaceId, String connectionId) {
        ConnectionService.AuthenticatedConnectionHandle handle =
                connectionService.acquireAuthenticatedConnection(ctx, workspaceId, connectionId);
        invalidateConnectionCache(workspaceId, connectionId);
        String partitionKey = partitionKey(workspaceId, connectionId, handle.entity().getConfigVersion());
        return loadSingleFlight(ctx, handle, partitionKey);
    }

    public SchemaSlice retrieveRelevantSlice(
            SecurityContext ctx,
            String workspaceId,
            String connectionId,
            String naturalLanguagePrompt
    ) {
        SchemaGraph graph = getSchema(ctx, workspaceId, connectionId);
        return schemaRetriever.retrieve(
                graph,
                naturalLanguagePrompt,
                appProperties.schema().maxRetrievedTables()
        );
    }

    public void invalidateConnectionCache(String workspaceId, String connectionId) {
        String prefix = workspaceId + ":" + connectionId + ":";
        cache.keySet().removeIf(k -> k.startsWith(prefix));
    }

    private SchemaGraph loadSingleFlight(
            SecurityContext ctx,
            ConnectionService.AuthenticatedConnectionHandle handle,
            String partitionKey
    ) {
        CompletableFuture<SchemaGraph> created = new CompletableFuture<>();
        CompletableFuture<SchemaGraph> existing = inFlight.putIfAbsent(partitionKey, created);
        if (existing != null) {
            return joinUnchecked(existing);
        }

        try {
            SchemaGraph graph = handle.adapter().introspectSchema(handle.dataSource(), handle.spec());
            Instant expiresAt = Instant.now().plusSeconds(appProperties.schema().cacheTtlSeconds());
            cache.put(partitionKey, new CachedSchema(graph, expiresAt));
            auditService.recordEvent(
                    handle.entity().getWorkspaceId(),
                    handle.entity().getId(),
                    ctx.userId(),
                    "SCHEMA_INTROSPECTED",
                    "SUCCEEDED",
                    handle.entity().getEngine().name(),
                    handle.entity().getLabel(),
                    "{\"tableCount\":" + graph.tables().size() + "}"
            );
            created.complete(graph);
            return graph;
        } catch (RuntimeException ex) {
            created.completeExceptionally(ex);
            throw ex;
        } finally {
            inFlight.remove(partitionKey, created);
        }
    }

    private SchemaGraph joinUnchecked(CompletableFuture<SchemaGraph> future) {
        try {
            return future.join();
        } catch (CompletionException ex) {
            if (ex.getCause() instanceof RuntimeException runtimeEx) {
                throw runtimeEx;
            }
            throw ex;
        }
    }

    private String partitionKey(String workspaceId, String connectionId, long configVersion) {
        return workspaceId + ":" + connectionId + ":" + configVersion;
    }

    private record CachedSchema(SchemaGraph graph, Instant expiresAt) {
    }
}
