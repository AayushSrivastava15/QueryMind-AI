import type { AiModePreference, DatabaseEngine, SslMode } from "../types/api";

export type WorkspaceEnvironment = "Development" | "Staging" | "Production";
export type LocalRuntimeId = "ollama" | "lmstudio";

export interface UserPreferences {
  defaultAiMode: AiModePreference;
  defaultLocalRuntime: LocalRuntimeId;
  defaultEngine: DatabaseEngine;
  defaultSslMode: SslMode;
  defaultEnvironment: WorkspaceEnvironment;
}

export interface SavedQueryItem {
  id: string;
  name: string;
  sql: string;
  workspaceId: string;
  engine: DatabaseEngine;
  updatedAt: string;
}

export interface PersistedStudioTabSummary {
  id: string;
  title: string;
  sql: string;
  connectionId: string | null;
  updatedAt: string;
}

const WORKSPACE_ENVS_KEY = "qm.workspace.envs.v1";
const USER_PREFS_KEY = "qm.user.preferences.v1";
const SAVED_QUERIES_KEY = "qm.saved.queries.v1";
const LAST_WORKSPACE_KEY = "qm-last-workspace-id";

export const DEFAULT_USER_PREFERENCES: UserPreferences = {
  defaultAiMode: "QUERYMIND_API",
  defaultLocalRuntime: "ollama",
  defaultEngine: "POSTGRESQL",
  defaultSslMode: "REQUIRE",
  defaultEnvironment: "Development",
};

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

export function getLastWorkspaceId(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(LAST_WORKSPACE_KEY) || "";
  } catch {
    return "";
  }
}

export function setLastWorkspaceId(workspaceId: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LAST_WORKSPACE_KEY, workspaceId);
  } catch {
    // ignore storage errors
  }
}

export function getWorkspaceEnvironments(): Record<string, WorkspaceEnvironment> {
  const raw = readJson<Record<string, unknown>>(WORKSPACE_ENVS_KEY, {});
  const result: Record<string, WorkspaceEnvironment> = {};
  for (const [id, val] of Object.entries(raw)) {
    if (val === "Development" || val === "Staging" || val === "Production") {
      result[id] = val;
    }
  }
  return result;
}

export function getWorkspaceEnvironment(workspaceId: string): WorkspaceEnvironment {
  return getWorkspaceEnvironments()[workspaceId] ?? getUserPreferences().defaultEnvironment;
}

export function setWorkspaceEnvironment(
  workspaceId: string,
  env: WorkspaceEnvironment,
): Record<string, WorkspaceEnvironment> {
  const current = getWorkspaceEnvironments();
  const next = { ...current, [workspaceId]: env };
  writeJson(WORKSPACE_ENVS_KEY, next);
  return next;
}

export function getUserPreferences(): UserPreferences {
  const raw = readJson<Partial<UserPreferences>>(USER_PREFS_KEY, {});
  return {
    defaultAiMode:
      raw.defaultAiMode === "BYOK" || raw.defaultAiMode === "QUERYMIND_API"
        ? raw.defaultAiMode
        : DEFAULT_USER_PREFERENCES.defaultAiMode,
    defaultLocalRuntime:
      raw.defaultLocalRuntime === "lmstudio" || raw.defaultLocalRuntime === "ollama"
        ? raw.defaultLocalRuntime
        : DEFAULT_USER_PREFERENCES.defaultLocalRuntime,
    defaultEngine:
      raw.defaultEngine === "ORACLE" || raw.defaultEngine === "POSTGRESQL"
        ? raw.defaultEngine
        : DEFAULT_USER_PREFERENCES.defaultEngine,
    defaultSslMode:
      raw.defaultSslMode === "DISABLE" ||
      raw.defaultSslMode === "REQUIRE" ||
      raw.defaultSslMode === "VERIFY_FULL"
        ? raw.defaultSslMode
        : DEFAULT_USER_PREFERENCES.defaultSslMode,
    defaultEnvironment:
      raw.defaultEnvironment === "Development" ||
      raw.defaultEnvironment === "Staging" ||
      raw.defaultEnvironment === "Production"
        ? raw.defaultEnvironment
        : DEFAULT_USER_PREFERENCES.defaultEnvironment,
  };
}

export function saveUserPreferences(prefs: UserPreferences): void {
  writeJson(USER_PREFS_KEY, prefs);
}

export function listSavedQueries(): SavedQueryItem[] {
  const raw = readJson<unknown>(SAVED_QUERIES_KEY, []);
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (item): item is SavedQueryItem =>
      Boolean(item) &&
      typeof item === "object" &&
      typeof (item as SavedQueryItem).id === "string" &&
      typeof (item as SavedQueryItem).name === "string" &&
      typeof (item as SavedQueryItem).sql === "string",
  );
}

export function saveQueryItem(
  input: Omit<SavedQueryItem, "id" | "updatedAt"> & { id?: string },
): SavedQueryItem[] {
  const existing = listSavedQueries();
  const now = new Date().toISOString();
  if (input.id) {
    const next = existing.map((q) =>
      q.id === input.id
        ? { ...q, name: input.name.trim(), sql: input.sql, workspaceId: input.workspaceId, engine: input.engine, updatedAt: now }
        : q,
    );
    writeJson(SAVED_QUERIES_KEY, next);
    return next;
  }
  const id =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `sq-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const next: SavedQueryItem[] = [
    {
      id,
      name: input.name.trim(),
      sql: input.sql,
      workspaceId: input.workspaceId,
      engine: input.engine,
      updatedAt: now,
    },
    ...existing,
  ];
  writeJson(SAVED_QUERIES_KEY, next);
  return next;
}

export function deleteSavedQueryItem(id: string): SavedQueryItem[] {
  const next = listSavedQueries().filter((q) => q.id !== id);
  writeJson(SAVED_QUERIES_KEY, next);
  return next;
}

export function readWorkspaceSqlTabs(workspaceId: string): PersistedStudioTabSummary[] {
  if (!workspaceId) return [];
  const raw = readJson<{ tabs?: unknown[] }>(`qm-sql-workspace-v1:${workspaceId}`, {});
  if (!Array.isArray(raw.tabs)) return [];
  return raw.tabs
    .filter(
      (t): t is Record<string, unknown> =>
        Boolean(t) && typeof t === "object" && typeof (t as Record<string, unknown>).sql === "string",
    )
    .map((t, i) => ({
      id: typeof t.id === "string" && t.id ? t.id : `tab-${i}`,
      title: typeof t.title === "string" && t.title.trim() ? t.title : `Query ${i + 1}`,
      sql: String(t.sql),
      connectionId: typeof t.connectionId === "string" ? t.connectionId : null,
      updatedAt: typeof t.updatedAt === "string" ? t.updatedAt : "",
    }))
    .filter((t) => t.sql.trim().length > 0);
}
