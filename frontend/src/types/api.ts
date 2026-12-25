export interface ApiErrorPayload {
  code: string;
  message: string;
  details?: string[];
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: ApiErrorPayload;
  traceId: string;
  timestamp: string;
}

export interface HealthStatus {
  status: string;
  service: string;
  version: string;
  environment: string;
}

export type AiModePreference = "QUERYMIND_API" | "BYOK";
export type WorkspaceEnvironment = "Development" | "Staging" | "Production";

export interface WorkspaceDto {
  id: string;
  name: string;
  aiModePreference: AiModePreference;
  environment?: WorkspaceEnvironment;
  createdAt: string;
  updatedAt: string;
}

export interface UserProfile {
  userId: string;
  email: string;
  displayName: string | null;
  role: string;
  workspaces: WorkspaceDto[];
}

export interface CreateWorkspacePayload {
  name: string;
  aiModePreference: AiModePreference;
  environment?: WorkspaceEnvironment;
}

export interface UpdateWorkspacePayload {
  name: string;
  aiModePreference: AiModePreference;
  environment?: WorkspaceEnvironment;
}

export type DatabaseEngine = "ORACLE" | "POSTGRESQL";
export type SslMode = "DISABLE" | "REQUIRE" | "VERIFY_FULL";
export type OracleServiceMode = "SERVICE_NAME" | "SID";

export interface ConnectionDto {
  id: string;
  workspaceId: string;
  label: string;
  engine: DatabaseEngine;
  host: string;
  port: number;
  databaseOrService: string;
  oracleServiceMode: OracleServiceMode | null;
  sslMode: SslMode;
  defaultSchema: string | null;
  username: string;
  configVersion: number;
  targetFingerprint: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateConnectionPayload {
  label: string;
  engine: DatabaseEngine;
  host: string;
  port: number;
  databaseOrService: string;
  oracleServiceMode?: OracleServiceMode | null;
  sslMode: SslMode;
  defaultSchema?: string | null;
  username: string;
  password: string;
}

export interface UpdateConnectionPayload {
  label: string;
  host: string;
  port: number;
  databaseOrService: string;
  oracleServiceMode?: OracleServiceMode | null;
  sslMode: SslMode;
  defaultSchema?: string | null;
  username: string;
  password?: string;
}

export interface ConnectionProbeResult {
  reachable: boolean;
  engine: DatabaseEngine;
  serverVersion: string;
  latencyMs: number;
  message: string;
}

export interface ColumnMetadata {
  name: string;
  dataType: string;
  nullable: boolean;
  primaryKey: boolean;
  untrustedComment: string | null;
}

export interface ForeignKeyMetadata {
  constraintName: string;
  sourceColumn: string;
  targetSchema: string | null;
  targetTable: string;
  targetColumn: string;
}

export interface TableMetadata {
  schemaName: string | null;
  tableName: string;
  tableType: string;
  untrustedComment: string | null;
  columns: ColumnMetadata[];
  foreignKeys: ForeignKeyMetadata[];
}

export interface SchemaGraph {
  workspaceId: string;
  connectionId: string;
  configVersion: number;
  engine: DatabaseEngine;
  introspectedAt: string;
  tables: TableMetadata[];
}

export type PolicyDecisionType = "ALLOW" | "ALLOW_WITH_WARNING" | "DENY";
export type SqlOperationType = "SELECT" | "INSERT" | "UPDATE" | "DELETE" | "PROHIBITED" | "UNKNOWN";

export interface SqlGovernanceResult {
  valid: boolean;
  decision: PolicyDecisionType;
  operationType: SqlOperationType;
  canonicalSql: string | null;
  astHash: string | null;
  violationCode: string | null;
  summary: string;
  warnings: string[];
  referencedTables: string[];
  appliedSelectRowCap: number;
}

export interface GeneratedQueryDto {
  id: string;
  sessionId: string;
  connectionId: string;
  promptText: string;
  sanitizedErrorContext: string | null;
  needsClarification: boolean;
  clarificationQuestions: string[];
  candidateSql: string | null;
  explanation: string | null;
  governance: SqlGovernanceResult | null;
  createdAt: string;
}

export interface QuerySessionDto {
  id: string;
  workspaceId: string;
  connectionId: string;
  title: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  queries: GeneratedQueryDto[];
}

export interface GenerateSqlPayload {
  prompt: string;
  errorFeedback?: string;
  byokProviderType?: "OPENAI_COMPATIBLE" | "GEMINI";
  byokBaseUrl?: string;
  byokApiKey?: string;
  byokModel?: string;
}

export type ApprovalStatus =
  | "PENDING_APPROVAL"
  | "APPROVED"
  | "EXECUTING"
  | "CONSUMED"
  | "REJECTED"
  | "INVALIDATED"
  | "EXPIRED";

export type ExecutionOutcome =
  | "SUCCEEDED"
  | "ROLLED_BACK"
  | "FAILED"
  | "TIMED_OUT"
  | "INDETERMINATE";

export interface ApprovalDto {
  id: string;
  workspaceId: string;
  connectionId: string;
  generatedQueryId: string | null;
  sqlText: string;
  sqlSha256: string;
  astHash: string;
  operationType: SqlOperationType;
  policyDecision: PolicyDecisionType;
  connectionConfigVersion: number;
  targetFingerprint: string;
  status: ApprovalStatus;
  expiresAt: string;
  decidedAt: string | null;
  createdAt: string;
}

export interface ColumnInfo {
  name: string;
  dataType: string;
}

export interface PagedResultResponse {
  executionId: string;
  columns: ColumnInfo[];
  rows: (string | number | boolean | null)[][];
  page: number;
  pageSize: number;
  totalBufferedRows: number;
  filteredRows: number;
  truncated: boolean;
  expiresAt: string;
}

export interface ExecutionResponse {
  executionId: string;
  approvalId: string;
  operationType: SqlOperationType;
  outcome: ExecutionOutcome;
  rowCount: number;
  truncated: boolean;
  durationMs: number;
  sanitizedError: string | null;
  initialPage: PagedResultResponse | null;
  createdAt: string;
}

export type ByokProviderType = "OPENAI_COMPATIBLE" | "GEMINI" | "LOCAL_OPENAI";

export interface LocalRuntimeStatus {
  id: string;
  name: string;
  baseUrl: string;
  running: boolean;
  models: string[];
}

export type ActivityEventStatus =
  | "PENDING"
  | "RUNNING"
  | "COMPLETED"
  | "FAILED"
  | "CANCELLED";

export interface ActivityEvent {
  id: string;
  stage: string;
  label: string;
  message: string;
  status: ActivityEventStatus;
  timestamp: string;
  durationMs: number | null;
}

export interface StreamTokenEvent {
  field: "sql" | "explanation" | "clarification" | string;
  delta: string;
  timestamp: string;
}

export interface StreamDoneEvent {
  status: "COMPLETED" | "CANCELLED" | "FAILED" | string;
  timestamp: string;
  traceId?: string;
}

export interface ByokCredentialDto {
  id: string;
  workspaceId: string;
  label: string;
  providerType: ByokProviderType;
  baseUrl: string | null;
  modelName: string;
  keyFingerprint: string;
  maskedHint: string;
  active: boolean;
  status: "ACTIVE" | "REVOKED";
  usageCount: number;
  uptimeSeconds: number;
  lastUsedAt: string | null;
  lastUsedStatus: "SUCCEEDED" | "FAILED" | null;
  lastErrorCode: string | null;
  createdAt: string;
  updatedAt: string;
  revokedAt: string | null;
}

export interface ByokUsageEventDto {
  id: string;
  credentialId: string;
  eventType:
    | "KEY_CREATED"
    | "KEY_ACTIVATED"
    | "KEY_ROTATED"
    | "KEY_REVOKED"
    | "INFERENCE_USED"
    | "INFERENCE_FAILED";
  outcome: "SUCCEEDED" | "FAILED";
  modelName: string | null;
  connectionId: string | null;
  sessionId: string | null;
  latencyMs: number | null;
  errorCode: string | null;
  createdAt: string;
}

export interface ByokHistoryResponse {
  credential: ByokCredentialDto;
  successCount: number;
  failedCount: number;
  events: ByokUsageEventDto[];
}

export interface CreateByokCredentialPayload {
  label: string;
  providerType: ByokProviderType;
  baseUrl?: string;
  modelName: string;
  apiKey: string;
  setAsActive?: boolean;
}

export interface RotateByokCredentialPayload {
  apiKey: string;
  modelName?: string;
  baseUrl?: string;
}

export interface SavedQueryDto {
  id: string;
  workspaceId: string;
  name: string;
  engine: DatabaseEngine;
  sql: string;
  createdAt: string;
  updatedAt: string;
}

export interface SaveQueryPayload {
  workspaceId: string;
  name: string;
  engine: DatabaseEngine;
  sql: string;
}

export interface UsageSummaryDto {
  managedApiConfigured: boolean;
  managedTrialLimit: number;
  managedCreditsUsed: number;
  managedCreditsRemaining: number;
  byokTotalCalls: number;
  activeByokKeys: number;
  managedWorkspaces: number;
  byokWorkspaces: number;
}

export interface AuditEventDto {
  id: string;
  workspaceId: string | null;
  connectionId: string | null;
  eventType: string;
  outcome: string;
  connectionEngine: string | null;
  connectionLabel: string | null;
  traceId: string | null;
  detailsJson: string | null;
  createdAt: string;
}
