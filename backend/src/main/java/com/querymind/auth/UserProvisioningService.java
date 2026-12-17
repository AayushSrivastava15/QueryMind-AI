package com.querymind.auth;

import com.querymind.audit.AuditService;
import com.querymind.user.UserEntity;
import com.querymind.user.UserRepository;
import com.querymind.user.UserRole;
import com.querymind.workspace.WorkspaceEntity;
import com.querymind.workspace.WorkspaceRepository;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Provisions and synchronizes Firebase-authenticated users and their default workspace in Oracle DB.
 */
@Service
public class UserProvisioningService {

    private static final String DEFAULT_WORKSPACE_NAME = "Default Workspace";
    private static final String DEFAULT_AI_MODE = "QUERYMIND_API";

    private final UserRepository userRepository;
    private final WorkspaceRepository workspaceRepository;
    private final AuditService auditService;

    public UserProvisioningService(
            UserRepository userRepository,
            WorkspaceRepository workspaceRepository,
            AuditService auditService
    ) {
        this.userRepository = userRepository;
        this.workspaceRepository = workspaceRepository;
        this.auditService = auditService;
    }

    @Transactional
    public SecurityContext resolveOrProvisionUser(VerifiedTokenClaims claims) {
        UserEntity user = userRepository.findByFirebaseUid(claims.uid())
                .map(existing -> syncProfile(existing, claims))
                .orElseGet(() -> createUserWithDefaultWorkspace(claims));

        return new SecurityContext(
                user.getId(),
                user.getFirebaseUid(),
                user.getEmail(),
                user.getDisplayName(),
                user.getRole()
        );
    }

    private UserEntity syncProfile(UserEntity existing, VerifiedTokenClaims claims) {
        boolean changed = false;
        if (!claims.email().equals(existing.getEmail())) {
            existing.setEmail(claims.email());
            changed = true;
        }
        if (claims.displayName() != null && !claims.displayName().equals(existing.getDisplayName())) {
            existing.setDisplayName(claims.displayName());
            changed = true;
        }
        return changed ? userRepository.save(existing) : existing;
    }

    private UserEntity createUserWithDefaultWorkspace(VerifiedTokenClaims claims) {
        try {
            UserEntity created = userRepository.saveAndFlush(
                    new UserEntity(claims.uid(), claims.email(), claims.displayName(), UserRole.APPLICATION_USER)
            );
            WorkspaceEntity defaultWorkspace = workspaceRepository.save(
                    new WorkspaceEntity(created.getId(), DEFAULT_WORKSPACE_NAME, DEFAULT_AI_MODE)
            );
            auditService.recordEvent(
                    defaultWorkspace.getId(),
                    null,
                    created.getId(),
                    "USER_PROVISIONED",
                    "SUCCEEDED",
                    null,
                    null,
                    "{\"provider\":\"FIREBASE\"}"
            );
            return created;
        } catch (DataIntegrityViolationException ex) {
            return userRepository.findByFirebaseUid(claims.uid())
                    .orElseThrow(() -> ex);
        }
    }
}
