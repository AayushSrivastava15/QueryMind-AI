package com.querymind.audit;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AuditEventRepository extends JpaRepository<AuditEventEntity, String> {

    List<AuditEventEntity> findAllByWorkspaceIdOrderByCreatedAtDesc(String workspaceId);

    List<AuditEventEntity> findTop200ByActorUserIdOrderByCreatedAtDesc(String actorUserId);

    List<AuditEventEntity> findTop200ByWorkspaceIdAndActorUserIdOrderByCreatedAtDesc(String workspaceId, String actorUserId);
}
