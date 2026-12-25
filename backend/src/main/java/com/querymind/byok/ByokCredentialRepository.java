package com.querymind.byok;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ByokCredentialRepository extends JpaRepository<ByokCredentialEntity, String> {

    List<ByokCredentialEntity> findAllByWorkspaceIdOrderByActiveDescCreatedAtDesc(String workspaceId);

    Optional<ByokCredentialEntity> findByIdAndWorkspaceId(String id, String workspaceId);

    Optional<ByokCredentialEntity> findFirstByWorkspaceIdAndStatusAndActive(String workspaceId, String status, int active);

    List<ByokCredentialEntity> findAllByWorkspaceIdAndActive(String workspaceId, int active);

    List<ByokCredentialEntity> findAllByOwnerUserId(String ownerUserId);

    long countByWorkspaceIdAndStatus(String workspaceId, String status);
}
