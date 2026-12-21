import type {
  ConnectionDto,
  ConnectionProbeResult,
  CreateConnectionPayload,
  GeneratedQueryDto,
  GenerateSqlPayload,
  QuerySessionDto,
  SchemaGraph,
  SqlGovernanceResult,
  UpdateConnectionPayload,
  WorkspaceDto,
} from "../types/api";
import { apiDelete, apiGet, apiPost, apiPut } from "./apiClient";

export async function getWorkspace(
  token: string,
  workspaceId: string,
  signal?: AbortSignal,
): Promise<WorkspaceDto> {
  const res = await apiGet<WorkspaceDto>(
    `/workspaces/${encodeURIComponent(workspaceId)}`,
    signal,
    token,
  );
  if (!res.data) throw new Error("Missing workspace payload.");
  return res.data;
}

export async function listConnections(
  token: string,
  workspaceId: string,
  signal?: AbortSignal,
): Promise<ConnectionDto[]> {
  const res = await apiGet<ConnectionDto[]>(
    `/workspaces/${encodeURIComponent(workspaceId)}/connections`,
    signal,
    token,
  );
  return res.data ?? [];
}

export async function createConnection(
  token: string,
  workspaceId: string,
  payload: CreateConnectionPayload,
): Promise<ConnectionDto> {
  const res = await apiPost<ConnectionDto>(
    `/workspaces/${encodeURIComponent(workspaceId)}/connections`,
    payload,
    token,
  );
  if (!res.data) throw new Error("Missing connection payload.");
  return res.data;
}

export async function updateConnection(
  token: string,
  workspaceId: string,
  connectionId: string,
  payload: UpdateConnectionPayload,
): Promise<ConnectionDto> {
  const res = await apiPut<ConnectionDto>(
    `/workspaces/${encodeURIComponent(workspaceId)}/connections/${encodeURIComponent(connectionId)}`,
    payload,
    token,
  );
  if (!res.data) throw new Error("Missing updated connection payload.");
  return res.data;
}

export async function deleteConnection(
  token: string,
  workspaceId: string,
  connectionId: string,
): Promise<void> {
  await apiDelete<void>(
    `/workspaces/${encodeURIComponent(workspaceId)}/connections/${encodeURIComponent(connectionId)}`,
    token,
  );
}

export async function testAdHocConnection(
  token: string,
  workspaceId: string,
  payload: CreateConnectionPayload,
): Promise<ConnectionProbeResult> {
  const res = await apiPost<ConnectionProbeResult>(
    `/workspaces/${encodeURIComponent(workspaceId)}/connections/test`,
    payload,
    token,
  );
  if (!res.data) throw new Error("Missing probe result.");
  return res.data;
}

export async function testSavedConnection(
  token: string,
  workspaceId: string,
  connectionId: string,
): Promise<ConnectionProbeResult> {
  const res = await apiPost<ConnectionProbeResult>(
    `/workspaces/${encodeURIComponent(workspaceId)}/connections/${encodeURIComponent(connectionId)}/test`,
    {},
    token,
  );
  if (!res.data) throw new Error("Missing probe result.");
  return res.data;
}

export async function fetchSchema(
  token: string,
  workspaceId: string,
  connectionId: string,
  signal?: AbortSignal,
): Promise<SchemaGraph> {
  const res = await apiGet<SchemaGraph>(
    `/workspaces/${encodeURIComponent(workspaceId)}/connections/${encodeURIComponent(connectionId)}/schema`,
    signal,
    token,
  );
  if (!res.data) throw new Error("Missing schema payload.");
  return res.data;
}

export async function refreshSchema(
  token: string,
  workspaceId: string,
  connectionId: string,
): Promise<SchemaGraph> {
  const res = await apiPost<SchemaGraph>(
    `/workspaces/${encodeURIComponent(workspaceId)}/connections/${encodeURIComponent(connectionId)}/schema/refresh`,
    {},
    token,
  );
  if (!res.data) throw new Error("Missing refreshed schema payload.");
  return res.data;
}

export async function validateSql(
  token: string,
  workspaceId: string,
  connectionId: string,
  sql: string,
): Promise<SqlGovernanceResult> {
  const res = await apiPost<SqlGovernanceResult>(
    `/workspaces/${encodeURIComponent(workspaceId)}/connections/${encodeURIComponent(connectionId)}/sql/validate`,
    { sql },
    token,
  );
  if (!res.data) throw new Error("Missing governance validation payload.");
  return res.data;
}

export async function listQuerySessions(
  token: string,
  workspaceId: string,
  connectionId: string,
  signal?: AbortSignal,
): Promise<QuerySessionDto[]> {
  const res = await apiGet<QuerySessionDto[]>(
    `/workspaces/${encodeURIComponent(workspaceId)}/connections/${encodeURIComponent(connectionId)}/sessions`,
    signal,
    token,
  );
  return res.data ?? [];
}

export async function createQuerySession(
  token: string,
  workspaceId: string,
  connectionId: string,
  title?: string,
): Promise<QuerySessionDto> {
  const res = await apiPost<QuerySessionDto>(
    `/workspaces/${encodeURIComponent(workspaceId)}/connections/${encodeURIComponent(connectionId)}/sessions`,
    title ? { title } : {},
    token,
  );
  if (!res.data) throw new Error("Missing session payload.");
  return res.data;
}

export async function getQuerySession(
  token: string,
  workspaceId: string,
  connectionId: string,
  sessionId: string,
  signal?: AbortSignal,
): Promise<QuerySessionDto> {
  const res = await apiGet<QuerySessionDto>(
    `/workspaces/${encodeURIComponent(workspaceId)}/connections/${encodeURIComponent(connectionId)}/sessions/${encodeURIComponent(sessionId)}`,
    signal,
    token,
  );
  if (!res.data) throw new Error("Missing session detail payload.");
  return res.data;
}

export async function generateSqlTurn(
  token: string,
  workspaceId: string,
  connectionId: string,
  sessionId: string,
  payload: GenerateSqlPayload,
): Promise<GeneratedQueryDto> {
  const res = await apiPost<GeneratedQueryDto>(
    `/workspaces/${encodeURIComponent(workspaceId)}/connections/${encodeURIComponent(connectionId)}/sessions/${encodeURIComponent(sessionId)}/queries`,
    payload,
    token,
  );
  if (!res.data) throw new Error("Missing generated query payload.");
  return res.data;
}
