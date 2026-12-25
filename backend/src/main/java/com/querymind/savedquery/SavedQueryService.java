package com.querymind.savedquery;

import com.querymind.audit.AuditService;
import com.querymind.auth.SecurityContext;
import com.querymind.workspace.WorkspaceAccessDeniedException;
import com.querymind.workspace.WorkspaceRepository;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

@Service
public class SavedQueryService {

    private final SavedQueryRepository savedQueryRepository;
    private final WorkspaceRepository workspaceRepository;
    private final AuditService auditService;

    public SavedQueryService(
            SavedQueryRepository savedQueryRepository,
            WorkspaceRepository workspaceRepository,
            AuditService auditService
    ) {
        this.savedQueryRepository = savedQueryRepository;
        this.workspaceRepository = workspaceRepository;
        this.auditService = auditService;
    }

    @Transactional(readOnly = true)
    public List<SavedQueryDto> list(SecurityContext ctx, String workspaceId) {
        if (StringUtils.hasText(workspaceId)) {
            requireOwnedWorkspace(ctx, workspaceId);
            return savedQueryRepository.findAllByWorkspaceIdAndOwnerUserIdOrderByUpdatedAtDesc(workspaceId, ctx.userId())
                    .stream()
                    .map(SavedQueryDto::from)
                    .toList();
        }
        return savedQueryRepository.findAllByOwnerUserIdOrderByUpdatedAtDesc(ctx.userId())
                .stream()
                .map(SavedQueryDto::from)
                .toList();
    }

    @Transactional
    public SavedQueryDto create(SecurityContext ctx, SaveQueryRequest request) {
        requireOwnedWorkspace(ctx, request.workspaceId());
        SavedQueryEntity saved = savedQueryRepository.save(new SavedQueryEntity(
                request.workspaceId(),
                ctx.userId(),
                request.name().trim(),
                request.engine(),
                request.sql().trim()
        ));
        auditService.recordEvent(
                saved.getWorkspaceId(),
                null,
                ctx.userId(),
                "SAVED_QUERY_CREATED",
                "SUCCEEDED",
                saved.getEngine(),
                saved.getName(),
                null
        );
        return SavedQueryDto.from(saved);
    }

    @Transactional
    public SavedQueryDto update(SecurityContext ctx, String id, SaveQueryRequest request) {
        SavedQueryEntity entity = savedQueryRepository.findByIdAndOwnerUserId(id, ctx.userId())
                .orElseThrow(() -> new SavedQueryNotFoundException("Saved query not found."));
        requireOwnedWorkspace(ctx, request.workspaceId());
        entity.setWorkspaceId(request.workspaceId());
        entity.setName(request.name().trim());
        entity.setEngine(request.engine());
        entity.setSqlText(request.sql().trim());
        SavedQueryEntity saved = savedQueryRepository.save(entity);
        auditService.recordEvent(
                saved.getWorkspaceId(),
                null,
                ctx.userId(),
                "SAVED_QUERY_UPDATED",
                "SUCCEEDED",
                saved.getEngine(),
                saved.getName(),
                null
        );
        return SavedQueryDto.from(saved);
    }

    @Transactional
    public void delete(SecurityContext ctx, String id) {
        SavedQueryEntity entity = savedQueryRepository.findByIdAndOwnerUserId(id, ctx.userId())
                .orElseThrow(() -> new SavedQueryNotFoundException("Saved query not found."));
        savedQueryRepository.delete(entity);
        auditService.recordEvent(
                entity.getWorkspaceId(),
                null,
                ctx.userId(),
                "SAVED_QUERY_DELETED",
                "SUCCEEDED",
                entity.getEngine(),
                entity.getName(),
                null
        );
    }

    private void requireOwnedWorkspace(SecurityContext ctx, String workspaceId) {
        workspaceRepository.findByIdAndOwnerUserId(workspaceId, ctx.userId())
                .orElseThrow(() -> new WorkspaceAccessDeniedException("Workspace not found or access denied."));
    }
}
