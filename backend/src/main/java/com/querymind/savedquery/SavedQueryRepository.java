package com.querymind.savedquery;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SavedQueryRepository extends JpaRepository<SavedQueryEntity, String> {

    List<SavedQueryEntity> findAllByOwnerUserIdOrderByUpdatedAtDesc(String ownerUserId);

    List<SavedQueryEntity> findAllByWorkspaceIdAndOwnerUserIdOrderByUpdatedAtDesc(String workspaceId, String ownerUserId);

    Optional<SavedQueryEntity> findByIdAndOwnerUserId(String id, String ownerUserId);
}
