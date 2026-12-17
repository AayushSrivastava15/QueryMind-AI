package com.querymind.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.querymind.audit.AuditEventEntity;
import com.querymind.audit.AuditEventRepository;
import com.querymind.user.UserRepository;
import com.querymind.workspace.WorkspaceRepository;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@AutoConfigureMockMvc
class AuthIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private WorkspaceRepository workspaceRepository;

    @Autowired
    private AuditEventRepository auditEventRepository;

    @MockitoBean
    private TokenVerifier tokenVerifier;

    @BeforeEach
    void cleanDb() {
        auditEventRepository.deleteAll();
        workspaceRepository.deleteAll();
        userRepository.deleteAll();
    }

    @Test
    void missingTokenReturns401Envelope() throws Exception {
        mockMvc.perform(get("/api/v1/auth/me"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.error.code").value("UNAUTHORIZED"))
                .andExpect(jsonPath("$.traceId").isNotEmpty());
    }

    @Test
    void invalidOrExpiredTokenReturns401AndAuditsRejection() throws Exception {
        when(tokenVerifier.verifyIdToken("expired-token"))
                .thenThrow(new InvalidTokenException("Token expired"));

        mockMvc.perform(get("/api/v1/auth/me")
                        .header("Authorization", "Bearer expired-token"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.error.code").value("UNAUTHORIZED"));

        List<AuditEventEntity> events = auditEventRepository.findAll();
        assertThat(events).hasSize(1);
        assertThat(events.getFirst().getEventType()).isEqualTo("AUTH_TOKEN_REJECTED");
        assertThat(events.getFirst().getOutcome()).isEqualTo("DENIED");
    }

    @Test
    void validTokenProvisionsUserAndDefaultWorkspaceOnceAndSyncsProfile() throws Exception {
        when(tokenVerifier.verifyIdToken("valid-token-1"))
                .thenReturn(new VerifiedTokenClaims("uid-1", "alice@example.com", "Alice", true));

        mockMvc.perform(get("/api/v1/auth/me")
                        .header("Authorization", "Bearer valid-token-1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.email").value("alice@example.com"))
                .andExpect(jsonPath("$.data.displayName").value("Alice"))
                .andExpect(jsonPath("$.data.role").value("APPLICATION_USER"))
                .andExpect(jsonPath("$.data.workspaces.length()").value(1))
                .andExpect(jsonPath("$.data.workspaces[0].name").value("Default Workspace"));

        when(tokenVerifier.verifyIdToken("valid-token-2"))
                .thenReturn(new VerifiedTokenClaims("uid-1", "alice.new@example.com", "Alice Updated", true));

        mockMvc.perform(get("/api/v1/auth/me")
                        .header("Authorization", "Bearer valid-token-2"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.email").value("alice.new@example.com"))
                .andExpect(jsonPath("$.data.displayName").value("Alice Updated"))
                .andExpect(jsonPath("$.data.workspaces.length()").value(1));

        assertThat(userRepository.count()).isEqualTo(1);
        assertThat(workspaceRepository.count()).isEqualTo(1);
        assertThat(auditEventRepository.findAll())
                .extracting(AuditEventEntity::getEventType)
                .containsExactly("USER_PROVISIONED");
    }
}
