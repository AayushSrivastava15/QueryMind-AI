package com.querymind.byok;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ByokUsageEventRepository extends JpaRepository<ByokUsageEventEntity, String> {

    List<ByokUsageEventEntity> findTop50ByCredentialIdAndWorkspaceIdOrderByCreatedAtDesc(
            String credentialId,
            String workspaceId
    );

    long countByCredentialIdAndWorkspaceIdAndEventType(
            String credentialId,
            String workspaceId,
            String eventType
    );

    long countByActorUserIdAndEventTypeAndOutcome(
            String actorUserId,
            String eventType,
            String outcome
    );
}
