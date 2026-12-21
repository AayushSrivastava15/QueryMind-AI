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

export interface WorkspaceDto {
  id: string;
  name: string;
  aiModePreference: AiModePreference;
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
}

export interface UpdateWorkspacePayload {
  name: string;
  aiModePreference: AiModePreference;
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
