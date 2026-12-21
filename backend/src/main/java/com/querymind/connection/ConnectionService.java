package com.querymind.connection;

import com.querymind.audit.AuditService;
import com.querymind.auth.SecurityContext;
import com.querymind.common.config.AppProperties;
import com.querymind.execution.ApprovalStatus;
import com.querymind.execution.SqlApprovalRepository;
import com.querymind.workspace.WorkspaceService;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import javax.sql.DataSource;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

/**
 * Orchestrates database connection lifecycle, AEAD+AAD encryption, SSRF egress checks, and pool isolation (C5).
 */
@Service
public class ConnectionService {

    private final WorkspaceService workspaceService;
    private final DatabaseConnectionRepository connectionRepository;
    private final AeadCredentialVault credentialVault;
    private final SsrfEgressValidator ssrfEgressValidator;
    private final ConnectionPoolManager poolManager;
    private final TargetDataSourceFactory dataSourceFactory;
    private final AppProperties appProperties;
    private final AuditService auditService;
    private final SqlApprovalRepository approvalRepository;
    private final Map<DatabaseEngine, DatabaseAdapter> adapters;

    public ConnectionService(
            WorkspaceService workspaceService,
            DatabaseConnectionRepository connectionRepository,
            AeadCredentialVault credentialVault,
            SsrfEgressValidator ssrfEgressValidator,
            ConnectionPoolManager poolManager,
            TargetDataSourceFactory dataSourceFactory,
            AppProperties appProperties,
            AuditService auditService,
            SqlApprovalRepository approvalRepository,
            List<DatabaseAdapter> adapterBeans
    ) {
        this.workspaceService = workspaceService;
        this.connectionRepository = connectionRepository;
        this.credentialVault = credentialVault;
        this.ssrfEgressValidator = ssrfEgressValidator;
        this.poolManager = poolManager;
        this.dataSourceFactory = dataSourceFactory;
        this.appProperties = appProperties;
        this.auditService = auditService;
        this.approvalRepository = approvalRepository;
        this.adapters = new EnumMap<>(DatabaseEngine.class);
        for (DatabaseAdapter adapter : adapterBeans) {
            this.adapters.put(adapter.engine(), adapter);
        }
    }

    @Transactional
    public List<ConnectionDto> listConnections(SecurityContext ctx, String workspaceId) {
        workspaceService.getWorkspace(ctx, workspaceId);
        return connectionRepository.findAllByWorkspaceIdOrderByCreatedAtAsc(workspaceId)
                .stream()
                .map(ConnectionDto::from)
                .toList();
    }

    @Transactional
    public ConnectionDto getConnection(SecurityContext ctx, String workspaceId, String connectionId) {
        DatabaseConnectionEntity entity = requireWorkspaceConnection(ctx, workspaceId, connectionId);
        return ConnectionDto.from(entity);
    }

    @Transactional
    public ConnectionDto createConnection(
            SecurityContext ctx,
            String workspaceId,
            CreateConnectionRequest request
    ) {
        workspaceService.getWorkspace(ctx, workspaceId);
        validateDiscreteFields(request.engine(), request.host(), request.port(), request.databaseOrService(), request.defaultSchema());

        String connectionId = UUID.randomUUID().toString();
        AeadCredentialVault.EncryptedSecret secret = credentialVault.encrypt(
                request.password(),
                workspaceId,
                ctx.userId(),
                connectionId
        );

        OracleServiceMode serviceMode = request.engine() == DatabaseEngine.ORACLE
                ? (request.oracleServiceMode() != null ? request.oracleServiceMode() : OracleServiceMode.SERVICE_NAME)
                : null;
        String cleanSchema = StringUtils.hasText(request.defaultSchema()) ? request.defaultSchema().trim() : null;

        DatabaseConnectionEntity entity = new DatabaseConnectionEntity(
                connectionId,
                workspaceId,
                ctx.userId(),
                request.label().trim(),
                request.engine(),
                request.host().trim(),
                request.port(),
                request.databaseOrService().trim(),
                serviceMode,
                request.sslMode(),
                cleanSchema,
                request.username().trim(),
                secret.ciphertextBase64(),
                secret.ivBase64()
        );
        DatabaseConnectionEntity saved = connectionRepository.save(entity);

        auditService.recordEvent(
                workspaceId,
                saved.getId(),
                ctx.userId(),
                "CONNECTION_CREATED",
                "SUCCEEDED",
                saved.getEngine().name(),
                saved.getLabel(),
                null
        );
        return ConnectionDto.from(saved);
    }

    @Transactional
    public ConnectionDto updateConnection(
            SecurityContext ctx,
            String workspaceId,
            String connectionId,
            UpdateConnectionRequest request
    ) {
        DatabaseConnectionEntity entity = requireWorkspaceConnection(ctx, workspaceId, connectionId);
        validateDiscreteFields(entity.getEngine(), request.host(), request.port(), request.databaseOrService(), request.defaultSchema());

        String newCipher = null;
        String newIv = null;
        if (StringUtils.hasText(request.password())) {
            AeadCredentialVault.EncryptedSecret secret = credentialVault.encrypt(
                    request.password(),
                    workspaceId,
                    ctx.userId(),
                    connectionId
            );
            newCipher = secret.ciphertextBase64();
            newIv = secret.ivBase64();
        }

        OracleServiceMode serviceMode = entity.getEngine() == DatabaseEngine.ORACLE
                ? (request.oracleServiceMode() != null ? request.oracleServiceMode() : OracleServiceMode.SERVICE_NAME)
                : null;
        String cleanSchema = StringUtils.hasText(request.defaultSchema()) ? request.defaultSchema().trim() : null;

        entity.applyUpdate(
                request.label().trim(),
                request.host().trim(),
                request.port(),
                request.databaseOrService().trim(),
                serviceMode,
                request.sslMode(),
                cleanSchema,
                request.username().trim(),
                newCipher,
                newIv
        );
        DatabaseConnectionEntity saved = connectionRepository.save(entity);
        approvalRepository.invalidateOpenForConnection(
                connectionId,
                ApprovalStatus.PENDING_APPROVAL,
                ApprovalStatus.APPROVED,
                ApprovalStatus.INVALIDATED,
                OffsetDateTime.now(ZoneOffset.UTC)
        );
        poolManager.evictPool(connectionId);

        auditService.recordEvent(
                workspaceId,
                saved.getId(),
                ctx.userId(),
                "CONNECTION_UPDATED",
                "SUCCEEDED",
                saved.getEngine().name(),
                saved.getLabel(),
                null
        );
        return ConnectionDto.from(saved);
    }

    @Transactional
    public void deleteConnection(SecurityContext ctx, String workspaceId, String connectionId) {
        DatabaseConnectionEntity entity = requireWorkspaceConnection(ctx, workspaceId, connectionId);
        String engine = entity.getEngine().name();
        String label = entity.getLabel();

        approvalRepository.invalidateOpenForConnection(
                connectionId,
                ApprovalStatus.PENDING_APPROVAL,
                ApprovalStatus.APPROVED,
                ApprovalStatus.INVALIDATED,
                OffsetDateTime.now(ZoneOffset.UTC)
        );
        poolManager.evictPool(connectionId);
        connectionRepository.delete(entity);

        auditService.recordEvent(
                workspaceId,
                connectionId,
                ctx.userId(),
                "CONNECTION_DELETED",
                "SUCCEEDED",
                engine,
                label,
                null
        );
    }

    public ConnectionProbeResult testAdHocConnection(
            SecurityContext ctx,
            String workspaceId,
            CreateConnectionRequest request
    ) {
        workspaceService.getWorkspace(ctx, workspaceId);
        SsrfEgressValidator.ResolvedTarget resolved = validateDiscreteFields(
                request.engine(),
                request.host(),
                request.port(),
                request.databaseOrService(),
                request.defaultSchema()
        );

        DatabaseAdapter adapter = resolveAdapter(request.engine());
        OracleServiceMode serviceMode = request.engine() == DatabaseEngine.ORACLE
                ? (request.oracleServiceMode() != null ? request.oracleServiceMode() : OracleServiceMode.SERVICE_NAME)
                : null;

        ConnectionTargetSpec spec = new ConnectionTargetSpec(
                workspaceId,
                "probe-" + UUID.randomUUID(),
                1L,
                request.engine(),
                resolved.host(),
                resolved.pinnedIp(),
                resolved.port(),
                request.databaseOrService().trim(),
                serviceMode,
                request.sslMode(),
                StringUtils.hasText(request.defaultSchema()) ? request.defaultSchema().trim() : null,
                request.username().trim()
        );

        DataSource ephemeralDs = dataSourceFactory.createDataSource(
                adapter,
                spec,
                request.password(),
                appProperties.connectionPool()
        );
        try {
            return adapter.probe(ephemeralDs, spec);
        } finally {
            poolManager.closeEphemeral(ephemeralDs);
        }
    }

    @Transactional
    public ConnectionProbeResult testSavedConnection(
            SecurityContext ctx,
            String workspaceId,
            String connectionId
    ) {
        AuthenticatedConnectionHandle handle = acquireAuthenticatedConnection(ctx, workspaceId, connectionId);
        return handle.adapter().probe(handle.dataSource(), handle.spec());
    }

    @Transactional
    public AuthenticatedConnectionHandle acquireAuthenticatedConnection(
            SecurityContext ctx,
            String workspaceId,
            String connectionId
    ) {
        DatabaseConnectionEntity entity = requireWorkspaceConnection(ctx, workspaceId, connectionId);
        SsrfEgressValidator.ResolvedTarget resolved = validateDiscreteFields(
                entity.getEngine(),
                entity.getHost(),
                entity.getPort(),
                entity.getDatabaseOrService(),
                entity.getDefaultSchema()
        );
        String decryptedPassword = credentialVault.decrypt(
                entity.getEncryptedPassword(),
                entity.getEncryptionIv(),
                workspaceId,
                entity.getOwnerUserId(),
                entity.getId()
        );
        DatabaseAdapter adapter = resolveAdapter(entity.getEngine());
        ConnectionTargetSpec spec = new ConnectionTargetSpec(
                workspaceId,
                entity.getId(),
                entity.getConfigVersion(),
                entity.getEngine(),
                resolved.host(),
                resolved.pinnedIp(),
                resolved.port(),
                entity.getDatabaseOrService(),
                entity.getOracleServiceMode(),
                entity.getSslMode(),
                entity.getDefaultSchema(),
                entity.getUsername()
        );
        DataSource ds = poolManager.acquirePool(adapter, spec, decryptedPassword);
        return new AuthenticatedConnectionHandle(entity, adapter, spec, ds);
    }

    @Transactional
    public DatabaseConnectionEntity requireWorkspaceConnection(
            SecurityContext ctx,
            String workspaceId,
            String connectionId
    ) {
        workspaceService.getWorkspace(ctx, workspaceId);
        return connectionRepository.findByIdAndWorkspaceId(connectionId, workspaceId)
                .orElseThrow(() -> new ConnectionNotFoundException("Database connection was not found in this workspace."));
    }

    private SsrfEgressValidator.ResolvedTarget validateDiscreteFields(
            DatabaseEngine engine,
            String host,
            int port,
            String databaseOrService,
            String defaultSchema
    ) {
        JdbcMetadataHelper.requireSafeIdentifier(databaseOrService, "database_or_service");
        JdbcMetadataHelper.optionalSafeIdentifier(defaultSchema, "default_schema");
        resolveAdapter(engine);
        return ssrfEgressValidator.validateAndResolve(host, port);
    }

    private DatabaseAdapter resolveAdapter(DatabaseEngine engine) {
        DatabaseAdapter adapter = adapters.get(engine);
        if (adapter == null) {
            throw new ConnectionSecurityException("UNSUPPORTED_ENGINE", "Database engine is not supported: " + engine);
        }
        return adapter;
    }

    public record AuthenticatedConnectionHandle(
            DatabaseConnectionEntity entity,
            DatabaseAdapter adapter,
            ConnectionTargetSpec spec,
            DataSource dataSource
    ) {
    }
}
