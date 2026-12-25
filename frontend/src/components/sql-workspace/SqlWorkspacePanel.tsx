import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowUpDown,
  Bookmark,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Database,
  Download,
  History,
  Loader2,
  Maximize2,
  MessageSquareText,
  Minimize2,
  PanelBottom,
  PanelRight,
  Play,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Square,
  Table2,
  Wand2,
  X,
} from "lucide-react";
import { Button } from "../ui/button";
import { Dialog, DialogContent } from "../ui/dialog";
import { Select } from "../ui/select";
import { cn } from "../../lib/utils";
import {
  createApprovalChallenge,
  decideApproval,
  downloadExportedResults,
  executeApprovedSql,
  fetchBufferedResultPage,
  validateSql,
} from "../../services/studioApi";
import type {
  ConnectionDto,
  DatabaseEngine,
  SchemaGraph,
  SqlGovernanceResult,
} from "../../types/api";
import type {
  SqlDockPosition,
  SqlDrawerTab,
  SqlHistoryEntry,
  SqlTab,
  SqlWorkspaceMessage,
} from "../../types/sqlWorkspace";
import { formatSql } from "./formatSql";
import { ResizableSplitter } from "./ResizableSplitter";
import { SqlCodeEditor } from "./SqlCodeEditor";

function makeMessage(
  level: SqlWorkspaceMessage["level"],
  title: string,
  detail?: string,
  durationMs?: number | null,
): SqlWorkspaceMessage {
  return {
    id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    level,
    title,
    detail,
    timestamp: new Date().toISOString(),
    durationMs: durationMs ?? null,
  };
}

function formatTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

export interface SqlWorkspacePanelProps {
  workspaceId: string;
  connections: ConnectionDto[];
  defaultConnection: ConnectionDto | null;
  schema: SchemaGraph | null;
  getIdToken: () => Promise<string>;
  tabs: SqlTab[];
  activeTab: SqlTab;
  activeTabId: string;
  history: SqlHistoryEntry[];
  dockPosition: SqlDockPosition;
  isMaximized: boolean;
  editorResultsRatio: number;
  drawerCollapsed: boolean;
  onSelectTab: (tabId: string) => void;
  onCreateTab: (initialSql?: string, title?: string, connectionId?: string | null) => void;
  onCloseTab: (tabId: string) => void;
  onRenameTab: (tabId: string, newTitle: string) => void;
  onUpdateTabSql: (tabId: string, sql: string) => void;
  onUpdateTabConnection: (tabId: string, connectionId: string | null) => void;
  onSetDrawerTab: (tabId: string, tab: SqlDrawerTab) => void;
  onSetGovernance: (
    tabId: string,
    gov: SqlGovernanceResult | null,
    msg?: SqlWorkspaceMessage,
  ) => void;
  onSetExecution: (
    tabId: string,
    exec: SqlTab["execution"],
    page: SqlTab["resultPage"],
    msg?: SqlWorkspaceMessage,
  ) => void;
  onSetResultPage: (tabId: string, page: NonNullable<SqlTab["resultPage"]>) => void;
  onPushMessage: (tabId: string, msg: SqlWorkspaceMessage) => void;
  onRecordHistory: (entry: SqlHistoryEntry) => void;
  onToggleDockPosition: () => void;
  onToggleMaximize: () => void;
  onHidePanel: () => void;
  onChangeEditorResultsRatio: (next: number) => void;
  onResetEditorResultsRatio: () => void;
  onToggleDrawerCollapsed: () => void;
  onAskAiAboutSql?: (prompt: string) => void;
  hideTabBar?: boolean;
  onSaveQueryToLibrary?: (tab: SqlTab) => void;
}

/**
 * Independent, dockable SQL IDE panel with multi-tab CodeMirror editor,
 * real AST governance validation, approval-bound execution, paginated results,
 * messages, and execution history.
 */
export function SqlWorkspacePanel({
  workspaceId,
  connections,
  defaultConnection,
  schema,
  getIdToken,
  tabs,
  activeTab,
  activeTabId,
  history,
  dockPosition,
  isMaximized,
  editorResultsRatio,
  drawerCollapsed,
  onSelectTab,
  onCreateTab,
  onCloseTab,
  onRenameTab,
  onUpdateTabSql,
  onUpdateTabConnection,
  onSetDrawerTab,
  onSetGovernance,
  onSetExecution,
  onSetResultPage,
  onPushMessage,
  onRecordHistory,
  onToggleDockPosition,
  onToggleMaximize,
  onHidePanel,
  onChangeEditorResultsRatio,
  onResetEditorResultsRatio,
  onToggleDrawerCollapsed,
  onAskAiAboutSql,
  hideTabBar = false,
  onSaveQueryToLibrary,
}: SqlWorkspacePanelProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const cancelledRef = useRef(false);

  const [busyTabId, setBusyTabId] = useState<string | null>(null);
  const [validatingTabId, setValidatingTabId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [renamingTabId, setRenamingTabId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const [confirmCloseTab, setConfirmCloseTab] = useState<SqlTab | null>(null);
  const [confirmWritePayload, setConfirmWritePayload] = useState<{
    tab: SqlTab;
    sql: string;
    gov: SqlGovernanceResult;
    conn: ConnectionDto;
  } | null>(null);

  const [filterDraft, setFilterDraft] = useState("");
  const [sortState, setSortState] = useState<{ col: string; dir: "asc" | "desc" } | null>(null);
  const [pageLoading, setPageLoading] = useState(false);

  const effectiveConnection = useMemo(() => {
    if (activeTab.connectionId) {
      const matched = connections.find((c) => c.id === activeTab.connectionId);
      if (matched) return matched;
    }
    return defaultConnection;
  }, [activeTab.connectionId, connections, defaultConnection]);

  const effectiveEngine: DatabaseEngine = effectiveConnection?.engine ?? "POSTGRESQL";

  useEffect(() => {
    setFilterDraft("");
    setSortState(null);
  }, [activeTabId]);

  const copyText = useCallback(async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1400);
    } catch {
      setCopiedKey(null);
    }
  }, []);

  const handleFormat = useCallback(() => {
    if (!activeTab.sql.trim()) return;
    const formatted = formatSql(activeTab.sql);
    onUpdateTabSql(activeTab.id, formatted);
    onPushMessage(activeTab.id, makeMessage("info", "SQL formatted"));
  }, [activeTab.id, activeTab.sql, onPushMessage, onUpdateTabSql]);

  const handleValidate = useCallback(async (): Promise<SqlGovernanceResult | null> => {
    const conn = effectiveConnection;
    const sqlText = activeTab.sql.trim();
    if (!conn || !sqlText) return null;

    setValidatingTabId(activeTab.id);
    const start = performance.now();
    try {
      const token = await getIdToken();
      const verdict = await validateSql(token, workspaceId, conn.id, sqlText);
      const dur = Math.round(performance.now() - start);
      onSetGovernance(
        activeTab.id,
        verdict,
        makeMessage(
          verdict.valid
            ? verdict.decision === "ALLOW_WITH_WARNING"
              ? "warning"
              : "success"
            : "error",
          `AST Policy: ${verdict.decision} · ${verdict.operationType}`,
          verdict.summary || verdict.warnings.join(" • "),
          dur,
        ),
      );
      if (!verdict.valid) {
        onSetDrawerTab(activeTab.id, "messages");
      }
      return verdict;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "AST validation failed.";
      onPushMessage(activeTab.id, makeMessage("error", "Validation failed", msg));
      onSetDrawerTab(activeTab.id, "messages");
      return null;
    } finally {
      setValidatingTabId(null);
    }
  }, [activeTab.id, activeTab.sql, effectiveConnection, getIdToken, onPushMessage, onSetDrawerTab, onSetGovernance, workspaceId]);

  const executeGovernedSql = useCallback(
    async (tab: SqlTab, sqlToRun: string, conn: ConnectionDto, gov: SqlGovernanceResult) => {
      cancelledRef.current = false;
      setBusyTabId(tab.id);
      setConfirmWritePayload(null);
      const start = performance.now();
      try {
        const token = await getIdToken();
        const challenge = await createApprovalChallenge(token, workspaceId, conn.id, sqlToRun);
        if (cancelledRef.current) {
          onPushMessage(tab.id, makeMessage("warning", "Execution cancelled before approval"));
          return;
        }
        const approved = await decideApproval(token, workspaceId, conn.id, challenge.id, "APPROVE");
        if (cancelledRef.current) {
          onPushMessage(tab.id, makeMessage("warning", "Execution cancelled before running"));
          return;
        }
        const idempotencyKey =
          typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
            ? crypto.randomUUID()
            : `sql-ide-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
        const outcome = await executeApprovedSql(
          token,
          workspaceId,
          conn.id,
          approved.id,
          idempotencyKey,
        );
        const dur = outcome.durationMs ?? Math.round(performance.now() - start);
        const ok = outcome.outcome === "SUCCEEDED";
        onSetExecution(
          tab.id,
          outcome,
          outcome.initialPage,
          makeMessage(
            ok ? "success" : "error",
            ok
              ? `Executed ${gov.operationType} · ${outcome.rowCount} row(s)`
              : `Execution ${outcome.outcome}`,
            outcome.sanitizedError ?? (outcome.truncated ? "Result buffer truncated at safety row cap." : undefined),
            dur,
          ),
        );
        onRecordHistory({
          id: outcome.executionId,
          sql: sqlToRun,
          connectionId: conn.id,
          connectionLabel: conn.label,
          engine: conn.engine,
          outcome: ok ? "SUCCEEDED" : "FAILED",
          rowCount: outcome.rowCount,
          durationMs: dur,
          timestamp: outcome.createdAt || new Date().toISOString(),
          summary: outcome.sanitizedError ?? undefined,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Query execution failed.";
        onPushMessage(tab.id, makeMessage("error", "Execution failed", msg));
        onSetDrawerTab(tab.id, "messages");
        onRecordHistory({
          id: `err-${Date.now()}`,
          sql: sqlToRun,
          connectionId: conn.id,
          connectionLabel: conn.label,
          engine: conn.engine,
          outcome: "FAILED",
          rowCount: 0,
          durationMs: Math.round(performance.now() - start),
          timestamp: new Date().toISOString(),
          summary: msg,
        });
      } finally {
        setBusyTabId(null);
      }
    },
    [getIdToken, onPushMessage, onRecordHistory, onSetDrawerTab, onSetExecution, workspaceId],
  );

  const handleRun = useCallback(async () => {
    const conn = effectiveConnection;
    const rawSql = activeTab.sql.trim();
    if (!conn || !rawSql || busyTabId !== null) return;

    const gov = await handleValidate();
    if (!gov) return;

    if (!gov.valid) {
      onRecordHistory({
        id: `deny-${Date.now()}`,
        sql: rawSql,
        connectionId: conn.id,
        connectionLabel: conn.label,
        engine: conn.engine,
        outcome: "DENIED",
        rowCount: 0,
        durationMs: 0,
        timestamp: new Date().toISOString(),
        summary: gov.summary ?? "Blocked by AST policy",
      });
      return;
    }

    const sqlToRun = gov.canonicalSql ?? rawSql;
    if (gov.operationType !== "SELECT") {
      setConfirmWritePayload({ tab: activeTab, sql: sqlToRun, gov, conn });
      return;
    }

    await executeGovernedSql(activeTab, sqlToRun, conn, gov);
  }, [activeTab, busyTabId, effectiveConnection, executeGovernedSql, handleValidate, onRecordHistory]);

  const handleStop = useCallback(() => {
    cancelledRef.current = true;
    onPushMessage(activeTab.id, makeMessage("warning", "Stop requested — cancelling pending step"));
  }, [activeTab.id, onPushMessage]);

  const handleFetchPage = useCallback(
    async (opts: { page: number; sortBy?: string; sortDir?: "asc" | "desc"; filter?: string }) => {
      const exec = activeTab.execution;
      if (!exec) return;
      setPageLoading(true);
      try {
        const token = await getIdToken();
        const nextPage = await fetchBufferedResultPage(token, workspaceId, exec.executionId, {
          page: opts.page,
          pageSize: activeTab.resultPage?.pageSize ?? 25,
          sortBy: opts.sortBy,
          sortDir: opts.sortDir,
          filter: opts.filter,
        });
        onSetResultPage(activeTab.id, nextPage);
      } catch (err) {
        onPushMessage(
          activeTab.id,
          makeMessage("error", "Could not fetch result page", err instanceof Error ? err.message : undefined),
        );
      } finally {
        setPageLoading(false);
      }
    },
    [activeTab.execution, activeTab.id, activeTab.resultPage?.pageSize, getIdToken, onPushMessage, onSetResultPage, workspaceId],
  );

  const handleExport = useCallback(
    async (format: "csv" | "json") => {
      const exec = activeTab.execution;
      if (!exec) return;
      try {
        const token = await getIdToken();
        await downloadExportedResults(token, workspaceId, exec.executionId, format);
      } catch (err) {
        onPushMessage(
          activeTab.id,
          makeMessage("error", `Export ${format.toUpperCase()} failed`, err instanceof Error ? err.message : undefined),
        );
      }
    },
    [activeTab.execution, activeTab.id, getIdToken, onPushMessage, workspaceId],
  );

  const handleSplitterDelta = useCallback(
    (deltaPx: number) => {
      const height = containerRef.current?.clientHeight ?? 600;
      if (height <= 0) return;
      const pctDelta = (deltaPx / height) * 100;
      onChangeEditorResultsRatio(Math.min(80, Math.max(25, editorResultsRatio + pctDelta)));
    },
    [editorResultsRatio, onChangeEditorResultsRatio],
  );

  const page = activeTab.resultPage;
  const exec = activeTab.execution;
  const isBusy = busyTabId === activeTab.id;
  const isValidating = validatingTabId === activeTab.id;

  return (
    <div
      ref={containerRef}
      className="flex h-full min-h-0 min-w-0 flex-1 flex-col bg-[var(--qm-bg)]"
      aria-label="SQL Workspace"
    >
      {/* Multi-Tab Bar (hidden when WorkspaceStudioPage renders the unified Chrome-style tab strip) */}
      {!hideTabBar ? (
      <div className="flex h-9 shrink-0 items-center justify-between gap-1 border-b border-[var(--qm-border)] bg-[var(--qm-bg-secondary)] px-1.5">
        <div
          role="tablist"
          aria-label="SQL query tabs"
          className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto"
        >
          {tabs.map((tab) => {
            const isActive = tab.id === activeTab.id;
            const isDirty = tab.sql !== tab.savedSql;
            return (
              <div
                key={tab.id}
                className={cn(
                  "group flex h-7 shrink-0 items-center gap-1.5 rounded-md border px-2 text-xs transition-colors",
                  isActive
                    ? "border-[var(--qm-accent)]/45 bg-[var(--qm-surface-elevated)] font-medium text-[var(--qm-text)] shadow-[var(--qm-shadow-sm)]"
                    : "border-transparent text-[var(--qm-text-secondary)] hover:bg-[var(--qm-surface)] hover:text-[var(--qm-text)]",
                )}
              >
                {renamingTabId === tab.id ? (
                  <input
                    autoFocus
                    value={renameDraft}
                    onChange={(e) => setRenameDraft(e.target.value)}
                    onBlur={() => {
                      onRenameTab(tab.id, renameDraft);
                      setRenamingTabId(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        onRenameTab(tab.id, renameDraft);
                        setRenamingTabId(null);
                      } else if (e.key === "Escape") {
                        setRenamingTabId(null);
                      }
                    }}
                    className="w-24 rounded border border-[var(--qm-accent)] bg-[var(--qm-surface)] px-1 py-0.5 text-xs outline-none"
                  />
                ) : (
                  <button
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => onSelectTab(tab.id)}
                    onDoubleClick={() => {
                      setRenamingTabId(tab.id);
                      setRenameDraft(tab.title);
                    }}
                    title="Double-click to rename"
                    className="flex items-center gap-1.5 truncate max-w-[140px] cursor-pointer"
                  >
                    <Database className="h-3 w-3 shrink-0 text-[var(--qm-accent)]" />
                    <span className="truncate">{tab.title}</span>
                    {isDirty ? (
                      <span
                        title="Unsaved edits"
                        className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--qm-warning)]"
                      />
                    ) : null}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (isDirty) {
                      setConfirmCloseTab(tab);
                    } else {
                      onCloseTab(tab.id);
                    }
                  }}
                  aria-label={`Close ${tab.title}`}
                  className="rounded p-0.5 text-[var(--qm-text-muted)] opacity-70 hover:bg-[var(--qm-accent-soft)] hover:text-[var(--qm-text)] hover:opacity-100 cursor-pointer"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            );
          })}
          <button
            type="button"
            onClick={() => onCreateTab("", undefined, effectiveConnection?.id ?? null)}
            aria-label="New SQL tab"
            title="New SQL tab"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[var(--qm-text-secondary)] hover:bg-[var(--qm-surface)] hover:text-[var(--qm-text)] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Panel Dock / Maximize / Hide Controls */}
        <div className="flex shrink-0 items-center gap-0.5 border-l border-[var(--qm-border)] pl-1.5">
          <button
            type="button"
            onClick={onToggleDockPosition}
            title={dockPosition === "right" ? "Dock SQL Workspace to bottom" : "Dock SQL Workspace to right"}
            aria-label={dockPosition === "right" ? "Dock to bottom" : "Dock to right"}
            className="hidden h-7 w-7 items-center justify-center rounded-md text-[var(--qm-text-secondary)] hover:bg-[var(--qm-surface)] hover:text-[var(--qm-text)] lg:flex cursor-pointer"
          >
            {dockPosition === "right" ? (
              <PanelBottom className="h-3.5 w-3.5" />
            ) : (
              <PanelRight className="h-3.5 w-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={onToggleMaximize}
            title={isMaximized ? "Restore split view" : "Maximize SQL Workspace"}
            aria-label={isMaximized ? "Restore split view" : "Maximize SQL Workspace"}
            className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--qm-text-secondary)] hover:bg-[var(--qm-surface)] hover:text-[var(--qm-text)] cursor-pointer"
          >
            {isMaximized ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={onHidePanel}
            title="Hide SQL Workspace (preserves all tabs & state)"
            aria-label="Hide SQL Workspace"
            className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--qm-text-secondary)] hover:bg-[var(--qm-surface)] hover:text-[var(--qm-text)] cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
      ) : null}

      {/* IDE Action Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--qm-border)] bg-[var(--qm-surface)] px-2.5 py-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {isBusy ? (
            <Button type="button" variant="danger" size="sm" onClick={handleStop} className="h-7 px-2.5 text-xs">
              <Square className="h-3 w-3 fill-current" />
              Stop
            </Button>
          ) : (
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={!effectiveConnection || !activeTab.sql.trim() || isValidating}
              onClick={() => void handleRun()}
              title="Validate AST & Run (Ctrl+Enter)"
              className="h-7 px-2.5 text-xs"
            >
              <Play className="h-3 w-3" />
              Run
            </Button>
          )}
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={!effectiveConnection || !activeTab.sql.trim() || isValidating || isBusy}
            onClick={() => void handleValidate()}
            className="h-7 px-2.5 text-xs"
          >
            {isValidating ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <ShieldCheck className="h-3 w-3" />
            )}
            Validate
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={!activeTab.sql.trim()}
            onClick={handleFormat}
            title="Format SQL (Ctrl+Shift+F)"
            className="h-7 px-2 text-xs"
          >
            <Wand2 className="h-3 w-3" />
            <span className="hidden sm:inline">Format</span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={!activeTab.sql.trim()}
            onClick={() => void copyText(activeTab.sql, "sql")}
            className="h-7 px-2 text-xs"
          >
            {copiedKey === "sql" ? (
              <Check className="h-3 w-3 text-[var(--qm-success)]" />
            ) : (
              <Copy className="h-3 w-3" />
            )}
            <span className="hidden sm:inline">{copiedKey === "sql" ? "Copied" : "Copy"}</span>
          </Button>
          {onSaveQueryToLibrary ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={!activeTab.sql.trim()}
              onClick={() => {
                onSaveQueryToLibrary(activeTab);
                onPushMessage(activeTab.id, makeMessage("info", "Saved to Saved Queries"));
              }}
              title="Save query to Saved Queries library"
              className="h-7 px-2 text-xs"
            >
              <Bookmark className="h-3 w-3" />
              <span className="hidden sm:inline">Save</span>
            </Button>
          ) : null}
        </div>

        <div className="flex min-w-0 items-center gap-2">
          {connections.length > 0 ? (
            <div className="w-52 max-w-full">
              <Select<string>
                id="sql-ide-connection"
                value={effectiveConnection?.id ?? ""}
                onValueChange={(nextId) => onUpdateTabConnection(activeTab.id, nextId)}
                className="min-h-[30px] py-1 text-xs"
                options={connections.map((c) => ({
                  value: c.id,
                  label: `${c.label} · ${c.engine === "ORACLE" ? "Oracle" : "PG"}`,
                }))}
              />
            </div>
          ) : (
            <span className="text-xs text-[var(--qm-text-muted)]">No connection</span>
          )}
        </div>
      </div>

      {/* Inline Governance Verdict Strip */}
      {activeTab.governance ? (
        <div
          className={cn(
            "flex flex-wrap items-center justify-between gap-2 border-b border-[var(--qm-border)] px-3 py-1.5 text-xs",
            activeTab.governance.valid
              ? activeTab.governance.decision === "ALLOW_WITH_WARNING"
                ? "bg-[var(--qm-warning-soft)] text-[var(--qm-text)]"
                : "bg-[var(--qm-success-soft)] text-[var(--qm-text)]"
              : "bg-[var(--qm-error-soft)] text-[var(--qm-error)]",
          )}
        >
          <span className="flex min-w-0 items-center gap-1.5 font-medium">
            {activeTab.governance.valid ? (
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[var(--qm-success)]" />
            ) : (
              <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-[var(--qm-error)]" />
            )}
            <span className="truncate">
              {activeTab.governance.decision} · {activeTab.governance.operationType}
              {activeTab.governance.summary ? ` — ${activeTab.governance.summary}` : ""}
            </span>
          </span>
          {activeTab.governance.astHash ? (
            <span className="shrink-0 font-mono text-[11px] opacity-80">
              AST {activeTab.governance.astHash.slice(0, 8)}
            </span>
          ) : null}
        </div>
      ) : null}

      {/* Editor Area */}
      <div
        className="min-h-[120px] overflow-hidden"
        style={drawerCollapsed ? { flex: "1 1 auto" } : { flex: `0 0 ${editorResultsRatio}%` }}
      >
        <SqlCodeEditor
          value={activeTab.sql}
          onChange={(next) => onUpdateTabSql(activeTab.id, next)}
          engine={effectiveEngine}
          schema={schema}
          onRunShortcut={() => void handleRun()}
          onFormatShortcut={handleFormat}
        />
      </div>

      {/* Draggable Editor / Results Splitter */}
      {!drawerCollapsed ? (
        <ResizableSplitter
          orientation="horizontal"
          ariaLabel="Resize SQL editor and results drawer"
          onDelta={handleSplitterDelta}
          onReset={onResetEditorResultsRatio}
        />
      ) : null}

      {/* Bottom Drawer: Results | Messages | History */}
      <div
        className={cn(
          "flex min-h-0 flex-col bg-[var(--qm-surface)]",
          drawerCollapsed ? "shrink-0" : "flex-1",
        )}
      >
        <div className="flex h-8 shrink-0 items-center justify-between gap-2 border-b border-[var(--qm-border)] bg-[var(--qm-bg-secondary)] px-2">
          <div className="flex items-center gap-0.5">
            {(
              [
                { id: "results", label: "Results", icon: Table2, count: page?.totalBufferedRows },
                { id: "messages", label: "Messages", icon: MessageSquareText, count: activeTab.messages.length || undefined },
                { id: "history", label: "History", icon: History, count: history.length || undefined },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const selected = activeTab.activeDrawerTab === item.id && !drawerCollapsed;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSetDrawerTab(activeTab.id, item.id)}
                  className={cn(
                    "inline-flex h-6 items-center gap-1.5 rounded px-2 text-xs font-medium transition-colors cursor-pointer",
                    selected
                      ? "bg-[var(--qm-surface-elevated)] text-[var(--qm-text)] shadow-[var(--qm-shadow-sm)]"
                      : "text-[var(--qm-text-secondary)] hover:text-[var(--qm-text)]",
                  )}
                >
                  <Icon className="h-3 w-3" />
                  <span>{item.label}</span>
                  {item.count !== undefined ? (
                    <span className="font-mono text-[10px] text-[var(--qm-text-muted)]">
                      {item.count}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1">
            {exec && !drawerCollapsed ? (
              <>
                <span className="hidden font-mono text-[11px] text-[var(--qm-text-muted)] sm:inline">
                  {exec.outcome} · {exec.rowCount} rows · {exec.durationMs}ms
                </span>
                {onAskAiAboutSql ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      onAskAiAboutSql(
                        `Analyze this SQL query and its result (${exec.rowCount} row(s), ${exec.outcome}):\n\n${activeTab.sql.trim()}`,
                      )
                    }
                    className="h-6 px-2 text-[11px] text-[var(--qm-accent)]"
                  >
                    <Sparkles className="h-3 w-3" />
                    <span className="hidden sm:inline">Ask AI</span>
                  </Button>
                ) : null}
              </>
            ) : null}
            <button
              type="button"
              onClick={onToggleDrawerCollapsed}
              aria-label={drawerCollapsed ? "Expand results drawer" : "Collapse results drawer"}
              className="flex h-6 w-6 items-center justify-center rounded text-[var(--qm-text-secondary)] hover:bg-[var(--qm-surface)] hover:text-[var(--qm-text)] cursor-pointer"
            >
              {drawerCollapsed ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        </div>

        {!drawerCollapsed ? (
          <div className="min-h-0 flex-1 overflow-auto p-2.5">
            {activeTab.activeDrawerTab === "results" ? (
              isBusy ? (
                <div className="flex h-full items-center justify-center gap-2 text-xs text-[var(--qm-text-secondary)]">
                  <Loader2 className="h-4 w-4 animate-spin text-[var(--qm-accent)]" />
                  <span>Executing approved query…</span>
                </div>
              ) : !page ? (
                <div className="flex h-full flex-col items-center justify-center gap-1.5 text-center text-xs text-[var(--qm-text-muted)]">
                  <Table2 className="h-5 w-5 opacity-60" />
                  <p>Run a SELECT query to inspect searchable, sortable, paginated results.</p>
                </div>
              ) : (
                <div className="flex h-full min-h-0 flex-col gap-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void handleFetchPage({
                          page: 1,
                          sortBy: sortState?.col,
                          sortDir: sortState?.dir,
                          filter: filterDraft,
                        });
                      }}
                      className="flex min-w-0 flex-1 items-center gap-1.5"
                    >
                      <input
                        type="search"
                        value={filterDraft}
                        onChange={(e) => setFilterDraft(e.target.value)}
                        placeholder="Filter buffered rows…"
                        className="qm-input h-7 max-w-xs px-2.5 text-xs"
                      />
                      <Button type="submit" variant="secondary" size="sm" className="h-7 px-2.5 text-xs">
                        Filter
                      </Button>
                    </form>
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => void handleExport("csv")}
                        className="h-7 px-2 text-xs"
                      >
                        <Download className="h-3 w-3" />
                        CSV
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => void handleExport("json")}
                        className="h-7 px-2 text-xs"
                      >
                        <Download className="h-3 w-3" />
                        JSON
                      </Button>
                    </div>
                  </div>

                  <div className="min-h-0 flex-1 overflow-auto rounded-md border border-[var(--qm-border)]">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead className="sticky top-0 border-b border-[var(--qm-border)] bg-[var(--qm-bg-secondary)]">
                        <tr>
                          <th className="w-10 px-2 py-1.5 text-right font-mono text-[10px] text-[var(--qm-text-muted)]">
                            #
                          </th>
                          {page.columns.map((col) => (
                            <th key={col.name} className="whitespace-nowrap px-2.5 py-1.5 font-semibold text-[var(--qm-text)]">
                              <button
                                type="button"
                                onClick={() => {
                                  const nextDir =
                                    sortState?.col === col.name && sortState.dir === "asc" ? "desc" : "asc";
                                  setSortState({ col: col.name, dir: nextDir });
                                  void handleFetchPage({
                                    page: 1,
                                    sortBy: col.name,
                                    sortDir: nextDir,
                                    filter: filterDraft,
                                  });
                                }}
                                className="inline-flex items-center gap-1 hover:text-[var(--qm-accent)] cursor-pointer"
                              >
                                <span>{col.name}</span>
                                <ArrowUpDown className="h-3 w-3 opacity-50" />
                              </button>
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--qm-border)]/60">
                        {pageLoading ? (
                          <tr>
                            <td colSpan={page.columns.length + 1} className="py-6 text-center text-[var(--qm-text-muted)]">
                              Loading page…
                            </td>
                          </tr>
                        ) : page.rows.length === 0 ? (
                          <tr>
                            <td colSpan={page.columns.length + 1} className="py-6 text-center text-[var(--qm-text-muted)]">
                              No matching rows in buffered result.
                            </td>
                          </tr>
                        ) : (
                          page.rows.map((row, rowIdx) => (
                            <tr
                              key={rowIdx}
                              onDoubleClick={() => void copyText(JSON.stringify(row), `row-${rowIdx}`)}
                              title="Double-click row to copy JSON · Click cell to copy value"
                              className="hover:bg-[var(--qm-accent-soft)]/35"
                            >
                              <td className="px-2 py-1 text-right font-mono text-[10px] text-[var(--qm-text-muted)]">
                                {(page.page - 1) * page.pageSize + rowIdx + 1}
                              </td>
                              {row.map((cell, cellIdx) => {
                                const text = cell === null ? "NULL" : String(cell);
                                return (
                                  <td
                                    key={cellIdx}
                                    onClick={() => void copyText(cell === null ? "" : String(cell), `c-${rowIdx}-${cellIdx}`)}
                                    className={cn(
                                      "max-w-[260px] cursor-pointer truncate whitespace-nowrap px-2.5 py-1 font-mono text-[11.5px]",
                                      cell === null ? "italic text-[var(--qm-text-muted)]" : "text-[var(--qm-text)]",
                                    )}
                                  >
                                    {text}
                                  </td>
                                );
                              })}
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>

                  <div className="flex shrink-0 items-center justify-between text-[11px] text-[var(--qm-text-secondary)]">
                    <span>
                      Page {page.page} · Showing {page.rows.length} of {page.filteredRows} buffered rows
                    </span>
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={page.page <= 1 || pageLoading}
                        onClick={() =>
                          void handleFetchPage({
                            page: page.page - 1,
                            sortBy: sortState?.col,
                            sortDir: sortState?.dir,
                            filter: filterDraft,
                          })
                        }
                        className="h-6 px-2 text-xs"
                      >
                        Prev
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={page.page * page.pageSize >= page.filteredRows || pageLoading}
                        onClick={() =>
                          void handleFetchPage({
                            page: page.page + 1,
                            sortBy: sortState?.col,
                            sortDir: sortState?.dir,
                            filter: filterDraft,
                          })
                        }
                        className="h-6 px-2 text-xs"
                      >
                        Next
                      </Button>
                    </div>
                  </div>
                </div>
              )
            ) : activeTab.activeDrawerTab === "messages" ? (
              activeTab.messages.length === 0 ? (
                <p className="py-6 text-center text-xs text-[var(--qm-text-muted)]">
                  Validation results, execution metrics, and database errors appear here.
                </p>
              ) : (
                <ul className="space-y-1.5">
                  {activeTab.messages.map((m) => (
                    <li
                      key={m.id}
                      className={cn(
                        "flex items-start justify-between gap-2 rounded-md border px-2.5 py-2 text-xs",
                        m.level === "error"
                          ? "border-[var(--qm-error)]/30 bg-[var(--qm-error-soft)] text-[var(--qm-error)]"
                          : m.level === "warning"
                            ? "border-[var(--qm-warning)]/35 bg-[var(--qm-warning-soft)] text-[var(--qm-text)]"
                            : m.level === "success"
                              ? "border-[var(--qm-success)]/35 bg-[var(--qm-success-soft)] text-[var(--qm-text)]"
                              : "border-[var(--qm-border)] bg-[var(--qm-bg-secondary)]/50 text-[var(--qm-text)]",
                      )}
                    >
                      <div className="flex min-w-0 items-start gap-2">
                        {m.level === "error" ? (
                          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        ) : (
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--qm-success)]" />
                        )}
                        <div className="min-w-0">
                          <p className="font-medium">{m.title}</p>
                          {m.detail ? (
                            <p className="mt-0.5 text-[11px] opacity-85">{m.detail}</p>
                          ) : null}
                        </div>
                      </div>
                      <span className="shrink-0 font-mono text-[10px] opacity-75">
                        {m.durationMs !== null && m.durationMs !== undefined ? `${m.durationMs}ms · ` : ""}
                        {formatTime(m.timestamp)}
                      </span>
                    </li>
                  ))}
                </ul>
              )
            ) : history.length === 0 ? (
              <p className="py-6 text-center text-xs text-[var(--qm-text-muted)]">
                No SQL Workspace executions recorded yet.
              </p>
            ) : (
              <ul className="space-y-1.5">
                {history.map((entry) => (
                  <li
                    key={entry.id}
                    className="flex items-start justify-between gap-2 rounded-md border border-[var(--qm-border)] bg-[var(--qm-bg-secondary)]/40 px-2.5 py-2 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={cn(
                            "rounded px-1.5 py-0.5 text-[10px] font-semibold",
                            entry.outcome === "SUCCEEDED"
                              ? "bg-[var(--qm-success-soft)] text-[var(--qm-success)]"
                              : "bg-[var(--qm-error-soft)] text-[var(--qm-error)]",
                          )}
                        >
                          {entry.outcome}
                        </span>
                        <span className="text-[11px] text-[var(--qm-text-secondary)]">
                          {entry.connectionLabel} ({entry.engine})
                        </span>
                        <span className="font-mono text-[10px] text-[var(--qm-text-muted)]">
                          {entry.rowCount} rows · {entry.durationMs}ms · {formatTime(entry.timestamp)}
                        </span>
                      </div>
                      <pre className="mt-1 truncate font-mono text-[11px] text-[var(--qm-text)]">
                        {entry.sql}
                      </pre>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => onCreateTab(entry.sql, undefined, entry.connectionId)}
                        className="h-6 px-2 text-[11px]"
                      >
                        Open
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => void copyText(entry.sql, `hist-${entry.id}`)}
                        className="h-6 px-1.5 text-[11px]"
                        aria-label="Copy SQL from history"
                      >
                        {copiedKey === `hist-${entry.id}` ? (
                          <Check className="h-3 w-3 text-[var(--qm-success)]" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : null}
      </div>

      {/* Confirm Closing Dirty Tab */}
      <Dialog
        open={confirmCloseTab !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmCloseTab(null);
        }}
      >
        <DialogContent
          title="Unsaved SQL Changes"
          description={
            confirmCloseTab
              ? `"${confirmCloseTab.title}" has unsaved edits. Close this tab anyway?`
              : ""
          }
        >
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" size="sm" onClick={() => setConfirmCloseTab(null)}>
              Keep Open
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              onClick={() => {
                if (confirmCloseTab) onCloseTab(confirmCloseTab.id);
                setConfirmCloseTab(null);
              }}
            >
              Close Tab
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Confirm Write SQL Execution (preserves existing security/approval workflow) */}
      <Dialog
        open={confirmWritePayload !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmWritePayload(null);
        }}
      >
        <DialogContent
          title="Approve Write SQL Execution"
          description={
            confirmWritePayload
              ? `You are about to approve and run a ${confirmWritePayload.gov.operationType} statement against ${confirmWritePayload.conn.label} (${confirmWritePayload.conn.engine}).`
              : ""
          }
        >
          {confirmWritePayload ? (
            <div className="space-y-3">
              <pre className="max-h-48 overflow-auto rounded-md border border-[var(--qm-border)] bg-[var(--qm-code-bg)] p-3 font-mono text-xs text-[var(--qm-text)]">
                {confirmWritePayload.sql}
              </pre>
              {confirmWritePayload.gov.warnings.length > 0 ? (
                <ul className="list-disc space-y-0.5 pl-5 text-xs text-[var(--qm-warning)]">
                  {confirmWritePayload.gov.warnings.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              ) : null}
              <div className="flex justify-end gap-2">
                <Button type="button" variant="secondary" size="sm" onClick={() => setConfirmWritePayload(null)}>
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  onClick={() =>
                    void executeGovernedSql(
                      confirmWritePayload.tab,
                      confirmWritePayload.sql,
                      confirmWritePayload.conn,
                      confirmWritePayload.gov,
                    )
                  }
                >
                  Approve &amp; Execute
                </Button>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
