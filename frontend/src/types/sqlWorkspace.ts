import type {
  DatabaseEngine,
  ExecutionResponse,
  PagedResultResponse,
  SqlGovernanceResult,
} from "./api";

export type WorkspaceLayoutMode = "chat" | "split" | "sql";
export type SqlDockPosition = "right" | "bottom";
export type SqlDrawerTab = "results" | "messages" | "history";

export interface SqlWorkspaceMessage {
  id: string;
  level: "info" | "success" | "warning" | "error";
  title: string;
  detail?: string;
  timestamp: string;
  durationMs?: number | null;
}

export interface SqlHistoryEntry {
  id: string;
  sql: string;
  connectionId: string;
  connectionLabel: string;
  engine: DatabaseEngine;
  outcome: "SUCCEEDED" | "FAILED" | "DENIED";
  rowCount: number;
  durationMs: number;
  timestamp: string;
  summary?: string;
}

export interface SqlTab {
  id: string;
  title: string;
  sql: string;
  /** Baseline SQL last loaded/saved; `sql !== savedSql` indicates unsaved edits. */
  savedSql: string;
  connectionId: string | null;
  activeDrawerTab: SqlDrawerTab;
  governance: SqlGovernanceResult | null;
  execution: ExecutionResponse | null;
  resultPage: PagedResultResponse | null;
  messages: SqlWorkspaceMessage[];
  errorLine: number | null;
  updatedAt: string;
}

export interface PersistedSqlWorkspacePrefs {
  layoutMode: WorkspaceLayoutMode;
  dockPosition: SqlDockPosition;
  /** Percentage allocated to the AI Chat pane in split view (20–80). */
  splitRatio: number;
  /** Percentage allocated to the SQL Editor pane above the Results drawer (25–80). */
  editorResultsRatio: number;
  drawerCollapsed: boolean;
  tabs: Array<{
    id: string;
    title: string;
    sql: string;
    savedSql: string;
    connectionId: string | null;
    activeDrawerTab: SqlDrawerTab;
    updatedAt: string;
  }>;
  activeTabId: string;
  history: SqlHistoryEntry[];
}
