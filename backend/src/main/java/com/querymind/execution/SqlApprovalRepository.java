package com.querymind.execution;

import java.time.OffsetDateTime;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface SqlApprovalRepository extends JpaRepository<SqlApprovalEntity, String> {

    Optional<SqlApprovalEntity> findByIdAndWorkspaceIdAndConnectionId(
            String id,
            String workspaceId,
            String connectionId
    );

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("""
            UPDATE SqlApprovalEntity a
               SET a.status = :executing,
                   a.idempotencyKey = :idempotencyKey,
                   a.updatedAt = :now
             WHERE a.id = :id
               AND a.workspaceId = :workspaceId
               AND a.connectionId = :connectionId
               AND a.ownerUserId = :ownerUserId
               AND a.status = :approved
               AND a.expiresAt > :now
            """)
    int atomicClaimForExecution(
            @Param("id") String id,
            @Param("workspaceId") String workspaceId,
            @Param("connectionId") String connectionId,
            @Param("ownerUserId") String ownerUserId,
            @Param("idempotencyKey") String idempotencyKey,
            @Param("approved") ApprovalStatus approved,
            @Param("executing") ApprovalStatus executing,
            @Param("now") OffsetDateTime now
    );

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("""
            UPDATE SqlApprovalEntity a
               SET a.status = :invalidated,
                   a.updatedAt = :now
             WHERE a.connectionId = :connectionId
               AND a.status IN (:pending, :approved)
            """)
    int invalidateOpenForConnection(
            @Param("connectionId") String connectionId,
            @Param("pending") ApprovalStatus pending,
            @Param("approved") ApprovalStatus approved,
            @Param("invalidated") ApprovalStatus invalidated,
            @Param("now") OffsetDateTime now
    );
}
