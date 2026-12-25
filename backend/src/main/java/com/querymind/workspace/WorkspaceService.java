package com.querymind.workspace;

import com.querymind.audit.AuditService;
import com.querymind.auth.SecurityContext;
import com.querymind.connection.ConnectionPoolManager;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

/**
 * Manages workspace lifecycle and enforces strict per-owner tenant isolation (C4).
 */
@Service
public class WorkspaceService {

    private static final String DEFAULT_AI_MODE = "QUERYMIND_API";
    private static final String DEFAULT_ENVIRONMENT = "Development";

    private final WorkspaceRepository workspaceRepository;
    private final AuditService auditService;
    private final ConnectionPoolManager connectionPoolManager;

    public WorkspaceService(
            WorkspaceRepository workspaceRepository,
            AuditService auditService,
            ConnectionPoolManager connectionPoolManager
    ) {
        this.workspaceRepository = workspaceRepository;
        this.auditService = auditService;
        this.connectionPoolManager = connectionPoolManager;
    }

    @Transactional(readOnly = true)
    public List<WorkspaceDto> listWorkspaces(SecurityContext ctx) {
        return workspaceRepository.findAllByOwnerUserIdOrderByCreatedAtAsc(ctx.userId())
                .stream()
                .map(WorkspaceDto::from)
                .toList();
    }

    @Transactional
    public WorkspaceDto getWorkspace(SecurityContext ctx, String workspaceId) {
        WorkspaceEntity entity = requireOwnedWorkspace(ctx, workspaceId);
        return WorkspaceDto.from(entity);
    }

    @Transactional
    public WorkspaceDto createWorkspace(SecurityContext ctx, CreateWorkspaceRequest request) {
        String aiMode = StringUtils.hasText(request.aiModePreference())
                ? request.aiModePreference()
                : DEFAULT_AI_MODE;
        String environment = StringUtils.hasText(request.environment())
                ? request.environment()
                : DEFAULT_ENVIRONMENT;
        WorkspaceEntity created = workspaceRepository.save(
                new WorkspaceEntity(ctx.userId(), request.name().trim(), aiMode, environment)
        );
        auditService.recordEvent(
                created.getId(),
                null,
                ctx.userId(),
                "WORKSPACE_CREATED",
                "SUCCEEDED",
                null,
                null,
                null
        );
        return WorkspaceDto.from(created);
    }

    @Transactional
    public WorkspaceDto updateWorkspace(
            SecurityContext ctx,
            String workspaceId,
            UpdateWorkspaceRequest request
    ) {
        WorkspaceEntity entity = requireOwnedWorkspace(ctx, workspaceId);
        entity.setName(request.name().trim());
        if (StringUtils.hasText(request.aiModePreference())) {
            entity.setAiModePreference(request.aiModePreference());
        }
        if (StringUtils.hasText(request.environment())) {
            entity.setEnvironment(request.environment());
        }
        WorkspaceEntity saved = workspaceRepository.save(entity);
        auditService.recordEvent(
                saved.getId(),
                null,
                ctx.userId(),
                "WORKSPACE_UPDATED",
                "SUCCEEDED",
                null,
                null,
                null
        );
        return WorkspaceDto.from(saved);
    }

    @Transactional
    public void deleteWorkspace(SecurityContext ctx, String workspaceId) {
        WorkspaceEntity entity = requireOwnedWorkspace(ctx, workspaceId);
        connectionPoolManager.evictWorkspacePools(workspaceId);
        workspaceRepository.delete(entity);
        auditService.recordEvent(
                workspaceId,
                null,
                ctx.userId(),
                "WORKSPACE_DELETED",
                "SUCCEEDED",
                null,
                null,
                null
        );
    }

    private WorkspaceEntity requireOwnedWorkspace(SecurityContext ctx, String workspaceId) {
        return workspaceRepository.findByIdAndOwnerUserId(workspaceId, ctx.userId())
                .orElseGet(() -> {
                    auditService.recordEvent(
                            workspaceId,
                            null,
                            ctx.userId(),
                            "WORKSPACE_ACCESS_DENIED",
                            "DENIED",
                            null,
                            null,
                            null
                    );
                    throw new WorkspaceAccessDeniedException("Workspace not found or access denied.");
                });
    }
}
