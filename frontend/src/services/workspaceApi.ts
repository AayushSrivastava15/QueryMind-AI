import type {
  CreateWorkspacePayload,
  UpdateWorkspacePayload,
  UserProfile,
  WorkspaceDto,
} from "../types/api";
import { apiDelete, apiGet, apiPost, apiPut } from "./apiClient";

export async function fetchUserProfile(token: string, signal?: AbortSignal): Promise<UserProfile> {
  const response = await apiGet<UserProfile>("/auth/me", signal, token);
  if (!response.data) {
    throw new Error("Missing user profile payload from server.");
  }
  return response.data;
}

export async function listWorkspaces(token: string, signal?: AbortSignal): Promise<WorkspaceDto[]> {
  const response = await apiGet<WorkspaceDto[]>("/workspaces", signal, token);
  return response.data ?? [];
}

export async function createWorkspace(
  token: string,
  payload: CreateWorkspacePayload,
): Promise<WorkspaceDto> {
  const response = await apiPost<WorkspaceDto>("/workspaces", payload, token);
  if (!response.data) {
    throw new Error("Missing workspace payload from server.");
  }
  return response.data;
}

export async function updateWorkspace(
  token: string,
  workspaceId: string,
  payload: UpdateWorkspacePayload,
): Promise<WorkspaceDto> {
  const response = await apiPut<WorkspaceDto>(`/workspaces/${encodeURIComponent(workspaceId)}`, payload, token);
  if (!response.data) {
    throw new Error("Missing updated workspace payload from server.");
  }
  return response.data;
}

export async function deleteWorkspace(token: string, workspaceId: string): Promise<void> {
  await apiDelete<void>(`/workspaces/${encodeURIComponent(workspaceId)}`, token);
}
