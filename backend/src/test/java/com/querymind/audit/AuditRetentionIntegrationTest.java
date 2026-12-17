package com.querymind.audit;

import static org.assertj.core.api.Assertions.assertThat;

import com.querymind.user.UserEntity;
import com.querymind.user.UserRepository;
import com.querymind.user.UserRole;
import com.querymind.workspace.WorkspaceEntity;
import com.querymind.workspace.WorkspaceRepository;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

@SpringBootTest
class AuditRetentionIntegrationTest {

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private WorkspaceRepository workspaceRepository;

    @Autowired
    private AuditService auditService;

    @Autowired
    private AuditEventRepository auditEventRepository;

    @Test
    void auditEventsSurviveWorkspaceDeletionWithDecoupledReferences() {
        UserEntity user = userRepository.save(
                new UserEntity("fb-uid-123", "user@example.com", "Test User", UserRole.APPLICATION_USER)
        );
        WorkspaceEntity workspace = workspaceRepository.save(
                new WorkspaceEntity(user.getId(), "Analytics Workspace", "QUERYMIND_API")
        );
        String workspaceId = workspace.getId();

        auditService.recordEvent(
                workspaceId,
                "conn-001",
                user.getId(),
                "CONNECTION_CREATED",
                "SUCCEEDED",
                "ORACLE",
                "Reporting DB",
                "{\"action\":\"created\"}"
        );

        workspaceRepository.delete(workspace);
        workspaceRepository.flush();

        assertThat(workspaceRepository.findById(workspaceId)).isEmpty();
        List<AuditEventEntity> retained = auditEventRepository.findAllByWorkspaceIdOrderByCreatedAtDesc(workspaceId);
        assertThat(retained).hasSize(1);
        assertThat(retained.getFirst().getConnectionEngine()).isEqualTo("ORACLE");
        assertThat(retained.getFirst().getConnectionLabel()).isEqualTo("Reporting DB");
        assertThat(retained.getFirst().getEventType()).isEqualTo("CONNECTION_CREATED");
    }
}
