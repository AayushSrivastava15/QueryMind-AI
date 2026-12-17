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
