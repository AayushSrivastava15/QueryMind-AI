package com.querymind.connection;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DatabaseConnectionRepository extends JpaRepository<DatabaseConnectionEntity, String> {

    List<DatabaseConnectionEntity> findAllByWorkspaceIdOrderByCreatedAtAsc(String workspaceId);

    Optional<DatabaseConnectionEntity> findByIdAndWorkspaceId(String id, String workspaceId);
}
