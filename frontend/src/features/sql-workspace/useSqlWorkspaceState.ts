import { useCallback, useEffect, useState } from "react";
import type {
  ExecutionResponse,
  PagedResultResponse,
  SqlGovernanceResult,
} from "../../types/api";
import type {
  PersistedSqlWorkspacePrefs,
  SqlDockPosition,
  SqlDrawerTab,
  SqlHistoryEntry,
  SqlTab,
  SqlWorkspaceMessage,
  WorkspaceLayoutMode,
} from "../../types/sqlWorkspace";

const MAX_HISTORY_ENTRIES = 50;
const DEFAULT_SPLIT_RATIO = 46;
const DEFAULT_EDITOR_RESULTS_RATIO = 55;

function storageKey(workspaceId: string): string {
  return `qm-sql-workspace-v1:${workspaceId}`;
}

function makeTabId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `tab-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `tab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

function createEmptyTab(
  index: number,
  connectionId: string | null,
  initialSql = "",
  title?: string,
): SqlTab {
  const now = new Date().toISOString();
  return {
    id: makeTabId(),
    title: title ?? `Query ${index}`,
    sql: initialSql,
    savedSql: initialSql,
    connectionId,
    activeDrawerTab: "results",
    governance: null,
    execution: null,
    resultPage: null,
    messages: [],
    errorLine: null,
    updatedAt: now,
  };
}

function loadPersistedState(
  workspaceId: string,
  defaultConnectionId: string | null,
): PersistedSqlWorkspacePrefs {
  const fallbackTab = createEmptyTab(1, defaultConnectionId);
  const fallback: PersistedSqlWorkspacePrefs = {
    layoutMode: "chat",
    dockPosition: "right",
    splitRatio: DEFAULT_SPLIT_RATIO,
    editorResultsRatio: DEFAULT_EDITOR_RESULTS_RATIO,
    drawerCollapsed: false,
    tabs: [
      {
        id: fallbackTab.id,
        title: fallbackTab.title,
        sql: fallbackTab.sql,
        savedSql: fallbackTab.savedSql,
        connectionId: fallbackTab.connectionId,
        activeDrawerTab: fallbackTab.activeDrawerTab,
        updatedAt: fallbackTab.updatedAt,
      },
    ],
    activeTabId: fallbackTab.id,
    history: [],
  };

  if (!workspaceId) return fallback;
  try {
    const raw = window.localStorage.getItem(storageKey(workspaceId));
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PersistedSqlWorkspacePrefs>;
    const tabs = Array.isArray(parsed.tabs) && parsed.tabs.length > 0
      ? parsed.tabs.map((t, i) => ({
          id: typeof t.id === "string" && t.id ? t.id : makeTabId(),
          title: typeof t.title === "string" && t.title.trim() ? t.title : `Query ${i + 1}`,
          sql: typeof t.sql === "string" ? t.sql : "",
          savedSql: typeof t.savedSql === "string" ? t.savedSql : "",
          connectionId: typeof t.connectionId === "string" ? t.connectionId : defaultConnectionId,
          activeDrawerTab:
            t.activeDrawerTab === "messages" || t.activeDrawerTab === "history"
              ? t.activeDrawerTab
              : ("results" as SqlDrawerTab),
          updatedAt: typeof t.updatedAt === "string" ? t.updatedAt : new Date().toISOString(),
        }))
      : fallback.tabs;
    const activeTabId =
      typeof parsed.activeTabId === "string" && tabs.some((t) => t.id === parsed.activeTabId)
        ? parsed.activeTabId
        : tabs[0].id;

    return {
      layoutMode:
        parsed.layoutMode === "split" || parsed.layoutMode === "sql" || parsed.layoutMode === "chat"
          ? parsed.layoutMode
          : "chat",
      dockPosition: parsed.dockPosition === "bottom" ? "bottom" : "right",
      splitRatio:
        typeof parsed.splitRatio === "number"
          ? Math.min(80, Math.max(20, parsed.splitRatio))
          : DEFAULT_SPLIT_RATIO,
      editorResultsRatio:
        typeof parsed.editorResultsRatio === "number"
          ? Math.min(80, Math.max(25, parsed.editorResultsRatio))
          : DEFAULT_EDITOR_RESULTS_RATIO,
      drawerCollapsed: Boolean(parsed.drawerCollapsed),
      tabs,
      activeTabId,
      history: Array.isArray(parsed.history) ? parsed.history.slice(0, MAX_HISTORY_ENTRIES) : [],
    };
  } catch {
    return fallback;
  }
}

function hydrateTabs(persisted: PersistedSqlWorkspacePrefs): SqlTab[] {
  return persisted.tabs.map((t) => ({
    ...t,
    governance: null,
    execution: null,
    resultPage: null,
    messages: [],
    errorLine: null,
  }));
}

export function useSqlWorkspaceState(
  workspaceId: string,
  defaultConnectionId: string | null,
) {
  const [layoutMode, setLayoutMode] = useState<WorkspaceLayoutMode>(
    () => loadPersistedState(workspaceId, defaultConnectionId).layoutMode,
  );
  const [dockPosition, setDockPosition] = useState<SqlDockPosition>(
    () => loadPersistedState(workspaceId, defaultConnectionId).dockPosition,
  );
  const [splitRatio, setSplitRatio] = useState<number>(
    () => loadPersistedState(workspaceId, defaultConnectionId).splitRatio,
  );
  const [editorResultsRatio, setEditorResultsRatio] = useState<number>(
    () => loadPersistedState(workspaceId, defaultConnectionId).editorResultsRatio,
  );
  const [drawerCollapsed, setDrawerCollapsed] = useState<boolean>(
    () => loadPersistedState(workspaceId, defaultConnectionId).drawerCollapsed,
  );
  const [tabs, setTabs] = useState<SqlTab[]>(() =>
    hydrateTabs(loadPersistedState(workspaceId, defaultConnectionId)),
  );
  const [activeTabId, setActiveTabId] = useState<string>(() =>
    loadPersistedState(workspaceId, defaultConnectionId).activeTabId,
  );
  const [history, setHistory] = useState<SqlHistoryEntry[]>(() =>
    loadPersistedState(workspaceId, defaultConnectionId).history,
  );
  const [lastSplitBeforeMax, setLastSplitBeforeMax] = useState<WorkspaceLayoutMode>("split");

  // Reload state when switching to a different workspace
  useEffect(() => {
    const loaded = loadPersistedState(workspaceId, defaultConnectionId);
    setLayoutMode(loaded.layoutMode);
    setDockPosition(loaded.dockPosition);
    setSplitRatio(loaded.splitRatio);
    setEditorResultsRatio(loaded.editorResultsRatio);
    setDrawerCollapsed(loaded.drawerCollapsed);
    setTabs(hydrateTabs(loaded));
    setActiveTabId(loaded.activeTabId);
    setHistory(loaded.history);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workspaceId]);

  // Persist layout, tab SQL drafts, and non-sensitive execution history metadata
  // (never persists credentials or query row payloads).
  useEffect(() => {
    if (!workspaceId) return;
    try {
      const payload: PersistedSqlWorkspacePrefs = {
        layoutMode,
        dockPosition,
        splitRatio,
        editorResultsRatio,
        drawerCollapsed,
        tabs: tabs.map((t) => ({
          id: t.id,
          title: t.title,
          sql: t.sql,
          savedSql: t.savedSql,
          connectionId: t.connectionId,
          activeDrawerTab: t.activeDrawerTab,
          updatedAt: t.updatedAt,
        })),
        activeTabId,
        history: history.slice(0, MAX_HISTORY_ENTRIES),
      };
      window.localStorage.setItem(storageKey(workspaceId), JSON.stringify(payload));
    } catch {
      // ignore storage quota errors
    }
  }, [workspaceId, layoutMode, dockPosition, splitRatio, editorResultsRatio, drawerCollapsed, tabs, activeTabId, history]);

  const activeTab = tabs.find((t) => t.id === activeTabId) ?? tabs[0];

  const toggleSqlWorkspace = useCallback(() => {
    setLayoutMode((prev) => {
      if (prev === "chat") return "split";
      if (prev === "split") return "chat";
      return "chat";
    });
  }, []);

  const toggleMaximizeSql = useCallback(() => {
    setLayoutMode((prev) => {
      if (prev === "sql") return lastSplitBeforeMax;
      setLastSplitBeforeMax(prev);
      return "sql";
    });
  }, [lastSplitBeforeMax]);

  const toggleMaximizeChat = useCallback(() => {
    setLayoutMode((prev) => {
      if (prev === "chat") return lastSplitBeforeMax;
      setLastSplitBeforeMax(prev);
      return "chat";
    });
  }, [lastSplitBeforeMax]);

  const createTab = useCallback(
    (initialSql = "", title?: string, connectionId?: string | null) => {
      const id = makeTabId();
      const now = new Date().toISOString();
      setTabs((prev) => {
        const nextNum = prev.length + 1;
        const tab: SqlTab = {
          id,
          title: title ?? `Query ${nextNum}`,
          sql: initialSql,
          savedSql: initialSql,
          connectionId: connectionId ?? defaultConnectionId,
          activeDrawerTab: "results",
          governance: null,
          execution: null,
          resultPage: null,
          messages: [],
          errorLine: null,
          updatedAt: now,
        };
        return [...prev, tab];
      });
      setActiveTabId(id);
      return id;
    },
    [defaultConnectionId],
  );

  const closeTab = useCallback(
    (tabId: string) => {
      setTabs((prev) => {
        if (prev.length <= 1) {
          const reset = createEmptyTab(1, defaultConnectionId);
          setActiveTabId(reset.id);
          return [reset];
        }
        const idx = prev.findIndex((t) => t.id === tabId);
        const next = prev.filter((t) => t.id !== tabId);
        if (activeTabId === tabId) {
          const fallback = next[Math.max(0, idx - 1)] ?? next[0];
          setActiveTabId(fallback.id);
        }
        return next;
      });
    },
    [activeTabId, defaultConnectionId],
  );

  const renameTab = useCallback((tabId: string, newTitle: string) => {
    const trimmed = newTitle.trim().slice(0, 60);
    if (!trimmed) return;
    setTabs((prev) =>
      prev.map((t) => (t.id === tabId ? { ...t, title: trimmed, updatedAt: new Date().toISOString() } : t)),
    );
  }, []);

  const updateTabSql = useCallback((tabId: string, sql: string) => {
    setTabs((prev) =>
      prev.map((t) =>
        t.id === tabId
          ? { ...t, sql, errorLine: null, updatedAt: new Date().toISOString() }
          : t,
      ),
    );
  }, []);

  const updateTabConnection = useCallback((tabId: string, connectionId: string | null) => {
    setTabs((prev) =>
      prev.map((t) => (t.id === tabId ? { ...t, connectionId, updatedAt: new Date().toISOString() } : t)),
    );
  }, []);

  const setTabDrawerTab = useCallback((tabId: string, drawerTab: SqlDrawerTab) => {
    setDrawerCollapsed(false);
    setTabs((prev) =>
      prev.map((t) => (t.id === tabId ? { ...t, activeDrawerTab: drawerTab } : t)),
    );
  }, []);

  const setTabGovernance = useCallback(
    (tabId: string, governance: SqlGovernanceResult | null, message?: SqlWorkspaceMessage) => {
      setTabs((prev) =>
        prev.map((t) =>
          t.id === tabId
            ? {
                ...t,
                governance,
                errorLine: governance && !governance.valid ? 1 : null,
                messages: message ? [message, ...t.messages].slice(0, 30) : t.messages,
              }
            : t,
        ),
      );
    },
    [],
  );

  const setTabExecution = useCallback(
    (
      tabId: string,
      execution: ExecutionResponse | null,
      resultPage: PagedResultResponse | null,
      message?: SqlWorkspaceMessage,
    ) => {
      setTabs((prev) =>
        prev.map((t) =>
          t.id === tabId
            ? {
                ...t,
                execution,
                resultPage,
                savedSql: execution?.outcome === "SUCCEEDED" ? t.sql : t.savedSql,
                activeDrawerTab: execution?.initialPage ? "results" : "messages",
                messages: message ? [message, ...t.messages].slice(0, 30) : t.messages,
              }
            : t,
        ),
      );
    },
    [],
  );

  const setTabResultPage = useCallback((tabId: string, resultPage: PagedResultResponse) => {
    setTabs((prev) => prev.map((t) => (t.id === tabId ? { ...t, resultPage } : t)));
  }, []);

  const pushTabMessage = useCallback((tabId: string, message: SqlWorkspaceMessage) => {
    setTabs((prev) =>
      prev.map((t) =>
        t.id === tabId ? { ...t, messages: [message, ...t.messages].slice(0, 30) } : t,
      ),
    );
  }, []);

  const recordHistory = useCallback((entry: SqlHistoryEntry) => {
    setHistory((prev) => [entry, ...prev].slice(0, MAX_HISTORY_ENTRIES));
  }, []);

  const openSqlInWorkspace = useCallback(
    (
      sql: string,
      mode: "new_tab" | "append" | "replace",
      opts?: { title?: string; connectionId?: string | null },
    ) => {
      const clean = sql.trim();
      if (!clean) return;
      if (layoutMode === "chat") {
        setLayoutMode("split");
      }
      if (mode === "new_tab") {
        const title = opts?.title?.trim().slice(0, 42) || undefined;
        createTab(clean, title, opts?.connectionId ?? defaultConnectionId);
        return;
      }
      setTabs((prev) =>
        prev.map((t) => {
          if (t.id !== activeTab.id) return t;
          if (mode === "append") {
            const sep = t.sql.trim() ? "\n\n" : "";
            return {
              ...t,
              sql: `${t.sql.trimEnd()}${sep}${clean}`,
              connectionId: opts?.connectionId ?? t.connectionId,
              updatedAt: new Date().toISOString(),
            };
          }
          return {
            ...t,
            sql: clean,
            governance: null,
            errorLine: null,
            connectionId: opts?.connectionId ?? t.connectionId,
            updatedAt: new Date().toISOString(),
          };
        }),
      );
    },
    [activeTab?.id, createTab, defaultConnectionId, layoutMode],
  );

  return {
    layoutMode,
    setLayoutMode,
    dockPosition,
    setDockPosition,
    splitRatio,
    setSplitRatio,
    editorResultsRatio,
    setEditorResultsRatio,
    drawerCollapsed,
    setDrawerCollapsed,
    tabs,
    activeTab,
    activeTabId,
    setActiveTabId,
    history,
    toggleSqlWorkspace,
    toggleMaximizeSql,
    toggleMaximizeChat,
    createTab,
    closeTab,
    renameTab,
    updateTabSql,
    updateTabConnection,
    setTabDrawerTab,
    setTabGovernance,
    setTabExecution,
    setTabResultPage,
    pushTabMessage,
    recordHistory,
    openSqlInWorkspace,
    resetSplitRatio: () => setSplitRatio(DEFAULT_SPLIT_RATIO),
    resetEditorResultsRatio: () => setEditorResultsRatio(DEFAULT_EDITOR_RESULTS_RATIO),
  };
}
