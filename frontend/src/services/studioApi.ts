import type {
  ApprovalDto,
  AuditEventDto,
  ByokCredentialDto,
  ByokHistoryResponse,
  ConnectionDto,
  ConnectionProbeResult,
  CreateByokCredentialPayload,
  CreateConnectionPayload,
  ExecutionResponse,
  GeneratedQueryDto,
  GenerateSqlPayload,
  LocalRuntimeStatus,
  PagedResultResponse,
  QuerySessionDto,
  RotateByokCredentialPayload,
  SavedQueryDto,
  SaveQueryPayload,
  SchemaGraph,
  SqlGovernanceResult,
  UpdateConnectionPayload,
  UsageSummaryDto,
  WorkspaceDto,
} from "../types/api";
import { getApiBaseUrl } from "../config/env";
import { apiDelete, apiGet, apiPatch, apiPost, apiPut } from "./apiClient";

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

export async function renameQuerySession(
  token: string,
  workspaceId: string,
  connectionId: string,
  sessionId: string,
  title: string,
): Promise<QuerySessionDto> {
  const res = await apiPatch<QuerySessionDto>(
    `/workspaces/${encodeURIComponent(workspaceId)}/connections/${encodeURIComponent(connectionId)}/sessions/${encodeURIComponent(sessionId)}`,
    { title },
    token,
  );
  if (!res.data) throw new Error("Missing renamed session payload.");
  return res.data;
}

export async function deleteQuerySession(
  token: string,
  workspaceId: string,
  connectionId: string,
  sessionId: string,
): Promise<void> {
  await apiDelete<void>(
    `/workspaces/${encodeURIComponent(workspaceId)}/connections/${encodeURIComponent(connectionId)}/sessions/${encodeURIComponent(sessionId)}`,
    token,
  );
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

export async function generateIncognitoSqlTurn(
  token: string,
  workspaceId: string,
  connectionId: string,
  payload: GenerateSqlPayload,
): Promise<GeneratedQueryDto> {
  const res = await apiPost<GeneratedQueryDto>(
    `/workspaces/${encodeURIComponent(workspaceId)}/connections/${encodeURIComponent(connectionId)}/incognito/queries`,
    payload,
    token,
  );
  if (!res.data) throw new Error("Missing incognito generated query payload.");
  return res.data;
}

export async function createApprovalChallenge(
  token: string,
  workspaceId: string,
  connectionId: string,
  sql: string,
  generatedQueryId?: string,
): Promise<ApprovalDto> {
  const res = await apiPost<ApprovalDto>(
    `/workspaces/${encodeURIComponent(workspaceId)}/connections/${encodeURIComponent(connectionId)}/approvals`,
    { sql, generatedQueryId },
    token,
  );
  if (!res.data) throw new Error("Missing approval challenge payload.");
  return res.data;
}

export async function decideApproval(
  token: string,
  workspaceId: string,
  connectionId: string,
  approvalId: string,
  decision: "APPROVE" | "REJECT",
): Promise<ApprovalDto> {
  const res = await apiPost<ApprovalDto>(
    `/workspaces/${encodeURIComponent(workspaceId)}/connections/${encodeURIComponent(connectionId)}/approvals/${encodeURIComponent(approvalId)}/decision`,
    { decision },
    token,
  );
  if (!res.data) throw new Error("Missing approval decision payload.");
  return res.data;
}

export async function executeApprovedSql(
  token: string,
  workspaceId: string,
  connectionId: string,
  approvalId: string,
  idempotencyKey: string,
): Promise<ExecutionResponse> {
  const res = await apiPost<ExecutionResponse>(
    `/workspaces/${encodeURIComponent(workspaceId)}/connections/${encodeURIComponent(connectionId)}/approvals/${encodeURIComponent(approvalId)}/execute`,
    { idempotencyKey },
    token,
  );
  if (!res.data) throw new Error("Missing execution response payload.");
  return res.data;
}

export async function fetchBufferedResultPage(
  token: string,
  workspaceId: string,
  executionId: string,
  params: { page: number; pageSize: number; sortBy?: string; sortDir?: "asc" | "desc"; filter?: string },
): Promise<PagedResultResponse> {
  const qs = new URLSearchParams();
  qs.set("page", String(params.page));
  qs.set("pageSize", String(params.pageSize));
  if (params.sortBy) qs.set("sortBy", params.sortBy);
  if (params.sortDir) qs.set("sortDir", params.sortDir);
  if (params.filter?.trim()) qs.set("filter", params.filter.trim());

  const res = await apiGet<PagedResultResponse>(
    `/workspaces/${encodeURIComponent(workspaceId)}/results/${encodeURIComponent(executionId)}?${qs.toString()}`,
    undefined,
    token,
  );
  if (!res.data) throw new Error("Missing buffered result page.");
  return res.data;
}

export async function downloadExportedResults(
  token: string,
  workspaceId: string,
  executionId: string,
  format: "csv" | "json",
): Promise<Blob> {
  const base = getApiBaseUrl().replace(/\/$/, "");
  const url = `${base}/workspaces/${encodeURIComponent(workspaceId)}/results/${encodeURIComponent(executionId)}/export?format=${format}`;
  const response = await fetch(url, {
    method: "GET",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    throw new Error(`Export failed (${response.status}).`);
  }
  return response.blob();
}

export async function listByokKeys(
  token: string,
  workspaceId: string,
  signal?: AbortSignal,
): Promise<ByokCredentialDto[]> {
  const res = await apiGet<ByokCredentialDto[]>(
    `/workspaces/${encodeURIComponent(workspaceId)}/byok-keys`,
    signal,
    token,
  );
  return res.data ?? [];
}

export async function createByokKey(
  token: string,
  workspaceId: string,
  payload: CreateByokCredentialPayload,
): Promise<ByokCredentialDto> {
  const res = await apiPost<ByokCredentialDto>(
    `/workspaces/${encodeURIComponent(workspaceId)}/byok-keys`,
    payload,
    token,
  );
  if (!res.data) throw new Error("Missing saved API key payload.");
  return res.data;
}

export async function activateByokKey(
  token: string,
  workspaceId: string,
  credentialId: string,
): Promise<ByokCredentialDto> {
  const res = await apiPost<ByokCredentialDto>(
    `/workspaces/${encodeURIComponent(workspaceId)}/byok-keys/${encodeURIComponent(credentialId)}/activate`,
    {},
    token,
  );
  if (!res.data) throw new Error("Missing activated API key payload.");
  return res.data;
}

export async function rotateByokKey(
  token: string,
  workspaceId: string,
  credentialId: string,
  payload: RotateByokCredentialPayload,
): Promise<ByokCredentialDto> {
  const res = await apiPost<ByokCredentialDto>(
    `/workspaces/${encodeURIComponent(workspaceId)}/byok-keys/${encodeURIComponent(credentialId)}/rotate`,
    payload,
    token,
  );
  if (!res.data) throw new Error("Missing rotated API key payload.");
  return res.data;
}

export async function revokeByokKey(
  token: string,
  workspaceId: string,
  credentialId: string,
): Promise<ByokCredentialDto> {
  const res = await apiDelete<ByokCredentialDto>(
    `/workspaces/${encodeURIComponent(workspaceId)}/byok-keys/${encodeURIComponent(credentialId)}`,
    token,
  );
  if (!res.data) throw new Error("Missing revoked API key payload.");
  return res.data;
}

export async function fetchByokKeyHistory(
  token: string,
  workspaceId: string,
  credentialId: string,
): Promise<ByokHistoryResponse> {
  const res = await apiGet<ByokHistoryResponse>(
    `/workspaces/${encodeURIComponent(workspaceId)}/byok-keys/${encodeURIComponent(credentialId)}/history`,
    undefined,
    token,
  );
  if (!res.data) throw new Error("Missing API key usage history payload.");
  return res.data;
}

export async function discoverLocalAiRuntimes(
  token: string,
  signal?: AbortSignal,
): Promise<LocalRuntimeStatus[]> {
  const res = await apiGet<LocalRuntimeStatus[]>("/local-ai/discover", signal, token);
  return res.data ?? [];
}

export async function listSavedQueriesApi(
  token: string,
  workspaceId?: string,
  signal?: AbortSignal,
): Promise<SavedQueryDto[]> {
  const query = workspaceId ? `?workspaceId=${encodeURIComponent(workspaceId)}` : "";
  const res = await apiGet<SavedQueryDto[]>(`/saved-queries${query}`, signal, token);
  return res.data ?? [];
}

export async function createSavedQueryApi(
  token: string,
  payload: SaveQueryPayload,
): Promise<SavedQueryDto> {
  const res = await apiPost<SavedQueryDto>("/saved-queries", payload, token);
  if (!res.data) throw new Error("Missing saved query payload.");
  return res.data;
}

export async function updateSavedQueryApi(
  token: string,
  id: string,
  payload: SaveQueryPayload,
): Promise<SavedQueryDto> {
  const res = await apiPut<SavedQueryDto>(
    `/saved-queries/${encodeURIComponent(id)}`,
    payload,
    token,
  );
  if (!res.data) throw new Error("Missing updated saved query payload.");
  return res.data;
}

export async function deleteSavedQueryApi(token: string, id: string): Promise<void> {
  await apiDelete<void>(`/saved-queries/${encodeURIComponent(id)}`, token);
}

export async function fetchUsageSummary(
  token: string,
  signal?: AbortSignal,
): Promise<UsageSummaryDto> {
  const res = await apiGet<UsageSummaryDto>("/usage/summary", signal, token);
  if (!res.data) throw new Error("Missing usage summary payload.");
  return res.data;
}

export async function listAuditEvents(
  token: string,
  params?: { workspaceId?: string; outcome?: string },
  signal?: AbortSignal,
): Promise<AuditEventDto[]> {
  const sp = new URLSearchParams();
  if (params?.workspaceId && params.workspaceId !== "ALL") {
    sp.set("workspaceId", params.workspaceId);
  }
  if (params?.outcome && params.outcome !== "ALL") {
    sp.set("outcome", params.outcome);
  }
  const qs = sp.toString();
  const res = await apiGet<AuditEventDto[]>(
    `/audit-events${qs ? `?${qs}` : ""}`,
    signal,
    token,
  );
  return res.data ?? [];
}
