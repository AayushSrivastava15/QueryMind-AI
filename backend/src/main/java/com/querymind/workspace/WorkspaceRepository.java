package com.querymind.workspace;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface WorkspaceRepository extends JpaRepository<WorkspaceEntity, String> {

    List<WorkspaceEntity> findAllByOwnerUserIdOrderByCreatedAtAsc(String ownerUserId);

    Optional<WorkspaceEntity> findByIdAndOwnerUserId(String id, String ownerUserId);
}
