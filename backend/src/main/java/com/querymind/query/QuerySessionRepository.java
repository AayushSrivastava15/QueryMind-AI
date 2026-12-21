package com.querymind.query;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface QuerySessionRepository extends JpaRepository<QuerySessionEntity, String> {

    List<QuerySessionEntity> findAllByWorkspaceIdAndConnectionIdOrderByUpdatedAtDesc(
            String workspaceId,
            String connectionId
    );

    Optional<QuerySessionEntity> findByIdAndWorkspaceId(String id, String workspaceId);
}
