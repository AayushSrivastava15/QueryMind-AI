import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  AlertCircle,
  ArrowDown,
  ArrowLeftRight,
  ArrowUpDown,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  Code2,
  Columns2,
  CornerDownLeft,
  Database,
  Download,
  Eye,
  EyeOff,
  HelpCircle,
  KeyRound,
  Loader2,
  Lock,
  MessageSquare,
  MessageSquarePlus,
  MoreHorizontal,
  PanelLeftOpen,
  Pencil,
  Play,
  PlugZap,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Square,
  Table2,
  Trash2,
  X,
} from "lucide-react";
import { AiActivityTimeline } from "../components/ai/AiActivityTimeline";
import { StreamingMarkdown } from "../components/ai/StreamingMarkdown";
import {
  CommandPalette,
  isMacPlatform,
} from "../components/app/CommandPalette";
import { UserProfileMenu } from "../components/app/UserProfileMenu";
import { QueryMindLogo } from "../components/brand/QueryMindLogo";
import { ResizableSplitter } from "../components/sql-workspace/ResizableSplitter";
import { ByokVaultDialog } from "../components/studio/ByokVaultDialog";
import { useSqlWorkspaceState } from "../features/sql-workspace/useSqlWorkspaceState";
import { useTheme } from "../components/theme/ThemeProvider";
import { matchesShortcut, useMacros, type UserMacro } from "../hooks/useMacros";

const SqlWorkspacePanel = lazy(() =>
  import("../components/sql-workspace/SqlWorkspacePanel").then((m) => ({
    default: m.SqlWorkspacePanel,
  })),
);
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import { Dialog, DialogContent } from "../components/ui/dialog";
import { Skeleton } from "../components/ui/skeleton";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "../components/ui/tabs";
import { SqlEditor } from "../components/visualizations/SqlEditor";
import {
  isEgressBlockedError,
  isHostedWebRuntime,
  isLoopbackHost,
  isPrivateLanHost,
} from "../lib/connectionTarget";
import { evaluateLocalModelHealth } from "../lib/localAiHealth";
import { getUserPreferences } from "../lib/workspacePrefs";
import { useAuth } from "../features/auth/AuthContext";
import { ApiClientError } from "../services/apiClient";
import {
  streamGenerateIncognitoSqlTurn,
  streamGenerateSqlTurn,
} from "../services/streamingApi";
import {
  createApprovalChallenge,
  createConnection,
  createQuerySession,
  createSavedQueryApi,
  decideApproval,
  deleteConnection,
  deleteQuerySession,
  discoverLocalAiRuntimes,
  downloadExportedResults,
  executeApprovedSql,
  fetchBufferedResultPage,
  fetchSchema,
  getQuerySession,
  getWorkspace,
  listByokKeys,
  listConnections,
  listQuerySessions,
  refreshSchema,
  renameQuerySession,
  testAdHocConnection,
  testSavedConnection,
  updateConnection,
  validateSql,
} from "../services/studioApi";
import type {
  ActivityEvent,
  ByokCredentialDto,
  ConnectionDto,
  ConnectionProbeResult,
  CreateConnectionPayload,
  DatabaseEngine,
  ExecutionResponse,
  GeneratedQueryDto,
  LocalRuntimeStatus,
  OracleServiceMode,
  PagedResultResponse,
  QuerySessionDto,
  SchemaGraph,
  SqlGovernanceResult,
  SslMode,
  WorkspaceDto,
} from "../types/api";

const SIDEBAR_STORAGE_KEY = "qm-studio-sidebar-open";
const SIDEBAR_WIDE_STORAGE_KEY = "qm-studio-sidebar-wide";

export function WorkspaceStudioPage() {
  const { workspaceId = "" } = useParams<{ workspaceId: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { resolvedTheme, setPreference } = useTheme();
  const { macros } = useMacros();
  const { getIdToken } = useAuth();
  const prefersReducedMotion = useReducedMotion();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLElement>(null);
  const promptInputRef = useRef<HTMLTextAreaElement>(null);
  const modKey = isMacPlatform() ? "Cmd" : "Ctrl";
  const [showScrollDown, setShowScrollDown] = useState(false);
  const [probeHovered, setProbeHovered] = useState(false);

  const [workspace, setWorkspace] = useState<WorkspaceDto | null>(null);
  const [connections, setConnections] = useState<ConnectionDto[]>([]);
  const [activeConnectionId, setActiveConnectionId] = useState<string | null>(
    null,
  );
  const [bootLoading, setBootLoading] = useState(true);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [bannerSuccess, setBannerSuccess] = useState<string | null>(null);
  const [successHovered, setSuccessHovered] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

  // Persistent responsive sidebar & tabs
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem(SIDEBAR_STORAGE_KEY);
      return saved === null ? true : saved === "true";
    } catch {
      return true;
    }
  });
  const [desktopSidebarWide, setDesktopSidebarWide] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(SIDEBAR_WIDE_STORAGE_KEY) === "true";
    } catch {
      return false;
    }
  });
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [sidebarTab, setSidebarTab] = useState<"sessions" | "schema">("schema");
  const [schemaSearch, setSchemaSearch] = useState("");

  const hostedWeb = isHostedWebRuntime();
  // Schema state (Phase 4)
  const [schema, setSchema] = useState<SchemaGraph | null>(null);
  const [schemaLoading, setSchemaLoading] = useState(false);
  const [schemaError, setSchemaError] = useState<string | null>(null);
  const [schemaBlockedLocal, setSchemaBlockedLocal] = useState(false);
  const [expandedTables, setExpandedTables] = useState<Record<string, boolean>>(
    {},
  );

  // Sessions & turns state (Phase 5 + Live SSE Streaming)
  const [sessions, setSessions] = useState<QuerySessionDto[]>([]);
  const [activeSession, setActiveSession] = useState<QuerySessionDto | null>(
    null,
  );
  const [sessionsLoading, setSessionsLoading] = useState(false);
  const [promptInput, setPromptInput] = useState("");
  const [generatingTurn, setGeneratingTurn] = useState(false);
  const streamAbortRef = useRef<AbortController | null>(null);
  const [streamingDraft, setStreamingDraft] = useState<{
    prompt: string;
    sql: string;
    explanation: string;
    clarification: string;
    events: ActivityEvent[];
    status: "streaming" | "cancelled" | "failed";
    error: string | null;
  } | null>(null);
  const [turnTimelines, setTurnTimelines] = useState<
    Record<string, ActivityEvent[]>
  >({});
  const [executionTimelines, setExecutionTimelines] = useState<
    Record<string, ActivityEvent[]>
  >({});
  const [openChatMenuId, setOpenChatMenuId] = useState<string | null>(null);
  const [renamingSession, setRenamingSession] =
    useState<QuerySessionDto | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const [renameSaving, setRenameSaving] = useState(false);
  const [deletingSession, setDeletingSession] =
    useState<QuerySessionDto | null>(null);
  const [deleteSessionBusy, setDeleteSessionBusy] = useState(false);
  const [incognitoMode, setIncognitoMode] = useState(false);
  const [incognitoTurns, setIncognitoTurns] = useState<GeneratedQueryDto[]>([]);

  // Inline SQL editor & deterministic re-validation state (Phase 6)
  const [editingTurnId, setEditingTurnId] = useState<string | null>(null);
  const [editedSqlDraft, setEditedSqlDraft] = useState("");
  const [revalidating, setRevalidating] = useState(false);
  const [governanceOverrides, setGovernanceOverrides] = useState<
    Record<string, SqlGovernanceResult>
  >({});
  const [sqlOverrides, setSqlOverrides] = useState<Record<string, string>>({});

  // Phase 7 & 8: Approval, controlled execution & buffered results state
  const [executingTurnId, setExecutingTurnId] = useState<string | null>(null);
  const [executions, setExecutions] = useState<
    Record<string, ExecutionResponse>
  >({});
  const [resultPages, setResultPages] = useState<
    Record<string, PagedResultResponse>
  >({});
  const [resultFilters, setResultFilters] = useState<Record<string, string>>(
    {},
  );
  const [resultSorts, setResultSorts] = useState<
    Record<string, { col: string; dir: "asc" | "desc" }>
  >({});
  const [resultLoading, setResultLoading] = useState<Record<string, boolean>>(
    {},
  );
  const [collapsedResults, setCollapsedResults] = useState<
    Record<string, boolean>
  >({});
  const splitContainerRef = useRef<HTMLDivElement>(null);
  const [isDraggingSplit, setIsDraggingSplit] = useState(false);
  const [sqlReplaceConfirm, setSqlReplaceConfirm] = useState<{
    sql: string;
    connectionId: string | null;
  } | null>(null);
  const handledOpenSqlRef = useRef<string | null>(null);
  const sqlWs = useSqlWorkspaceState(workspaceId, activeConnectionId);

  // Open a query sent from Saved Queries directly in a new Studio SQL tab
  useEffect(() => {
    const state = location.state as { openSql?: string; openSqlTitle?: string } | null;
    if (!state?.openSql || !state.openSql.trim()) return;
    const token = `${location.key}:${state.openSql}`;
    if (handledOpenSqlRef.current === token) return;
    handledOpenSqlRef.current = token;
    sqlWs.createTab(state.openSql, state.openSqlTitle || undefined, activeConnectionId);
    if (sqlWs.layoutMode === "chat") {
      sqlWs.setLayoutMode("sql");
    }
    navigate(location.pathname, { replace: true, state: null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.key, location.pathname, location.state, activeConnectionId, navigate]);

  // Keyboard shortcuts for switching AI Chat / Split / SQL Workspace modes
  useEffect(() => {
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey)) return;
      if (event.shiftKey && event.key.toLowerCase() === "e") {
        event.preventDefault();
        sqlWs.toggleSqlWorkspace();
      } else if (event.altKey && event.key === "1") {
        event.preventDefault();
        sqlWs.setLayoutMode("chat");
      } else if (event.altKey && event.key === "2") {
        event.preventDefault();
        sqlWs.setLayoutMode("split");
      } else if (event.altKey && event.key === "3") {
        event.preventDefault();
        sqlWs.setLayoutMode("sql");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [sqlWs]);
  const [confirmWriteTurn, setConfirmWriteTurn] = useState<{
    turn: GeneratedQueryDto;
    sql: string;
    gov: SqlGovernanceResult;
  } | null>(null);

  // Saved encrypted BYOK vault state (Phase 9)
  const [byokOpen, setByokOpen] = useState(false);
  const [aiUnconfiguredMessage, setAiUnconfiguredMessage] = useState<
    string | null
  >(null);
  const [byokKeys, setByokKeys] = useState<ByokCredentialDto[]>([]);
  const activeByokKey = useMemo(
    () => byokKeys.find((k) => k.status === "ACTIVE" && k.active) ?? null,
    [byokKeys],
  );
  const [localRuntimes, setLocalRuntimes] = useState<LocalRuntimeStatus[] | null>(null);
  const [localRuntimeChecking, setLocalRuntimeChecking] = useState(false);

  const probeActiveLocalRuntime = useCallback(async () => {
    setLocalRuntimeChecking(true);
    try {
      const token = await getIdToken();
      const found = await discoverLocalAiRuntimes(token);
      setLocalRuntimes(found);
    } catch {
      setLocalRuntimes([]);
    } finally {
      setLocalRuntimeChecking(false);
    }
  }, [getIdToken]);

  useEffect(() => {
    if (activeByokKey?.providerType !== "LOCAL_OPENAI") {
      return;
    }
    void probeActiveLocalRuntime();
    const intervalId = window.setInterval(() => {
      void probeActiveLocalRuntime();
    }, 15000);
    const onFocus = () => {
      void probeActiveLocalRuntime();
    };
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("focus", onFocus);
    };
  }, [activeByokKey?.id, activeByokKey?.providerType, activeByokKey?.modelName, byokOpen, probeActiveLocalRuntime]);

  const activeLocalHealth = useMemo(
    () => evaluateLocalModelHealth(activeByokKey, localRuntimes, localRuntimeChecking),
    [activeByokKey, localRuntimes, localRuntimeChecking],
  );

  // New / Edit / Preview connection modal state (Phase 3)
  const [connDialogOpen, setConnDialogOpen] = useState(false);
  const [editingConn, setEditingConn] = useState<ConnectionDto | null>(null);
  const [previewConn, setPreviewConn] = useState<ConnectionDto | null>(null);
  const [connLabel, setConnLabel] = useState("");
  const [connEngine, setConnEngine] = useState<DatabaseEngine>("POSTGRESQL");
  const [connHost, setConnHost] = useState("");
  const [connPort, setConnPort] = useState("5432");
  const [connDbOrService, setConnDbOrService] = useState("");
  const [connOracleMode, setConnOracleMode] =
    useState<OracleServiceMode>("SERVICE_NAME");
  const [connSslMode, setConnSslMode] = useState<SslMode>("REQUIRE");
  const [connSchema, setConnSchema] = useState("");
  const [connUsername, setConnUsername] = useState("");
  const [connPassword, setConnPassword] = useState("");
  const [connFormError, setConnFormError] = useState<string | null>(null);
  const [connSaving, setConnSaving] = useState(false);
  const [connTesting, setConnTesting] = useState(false);
  const [probeMessage, setProbeMessage] =
    useState<ConnectionProbeResult | null>(null);
  const [connectionVerified, setConnectionVerified] = useState(false);

  const activeConnection =
    connections.find((c) => c.id === activeConnectionId) ?? null;

  // Persist sidebar toggle preference
  const toggleDesktopSidebar = useCallback((next: boolean) => {
    setDesktopSidebarOpen(next);
    try {
      window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
    } catch {
      // ignore storage errors
    }
  }, []);

  const handleFocusPrompt = useCallback(() => {
    window.requestAnimationFrame(() => {
      promptInputRef.current?.focus();
    });
  }, []);

  const handleRunMacro = useCallback(
    (macro: UserMacro) => {
      if (macro.target === "sql") {
        sqlWs.openSqlInWorkspace(macro.content, "new_tab", {
          title: macro.name.slice(0, 32),
          connectionId: activeConnection?.id,
        });
      } else {
        setPromptInput((prev) =>
          prev.trim() ? `${prev.trimEnd()}\n${macro.content}` : macro.content,
        );
        handleFocusPrompt();
      }
    },
    [sqlWs, activeConnection?.id, handleFocusPrompt],
  );

  // Global keyboard shortcuts & custom user macros
  useEffect(() => {
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      const mod = event.metaKey || event.ctrlKey;
      const lower = event.key.toLowerCase();

      if (mod && lower === "k") {
        event.preventDefault();
        setPaletteOpen((prev) => !prev);
        return;
      }

      if (mod && event.key === "/") {
        event.preventDefault();
        handleFocusPrompt();
        return;
      }

      if (mod && lower === "b") {
        event.preventDefault();
        toggleDesktopSidebar(!desktopSidebarOpen);
        return;
      }

      if (event.altKey && !mod && !event.shiftKey && lower === "n" && activeConnection) {
        event.preventDefault();
        handleNewChat();
        return;
      }

      if (event.altKey && event.shiftKey && !mod && lower === "d") {
        event.preventDefault();
        setPreference(resolvedTheme === "dark" ? "light" : "dark");
        return;
      }

      if (event.altKey && !mod && !event.shiftKey && event.key === ",") {
        event.preventDefault();
        navigate("/settings");
        return;
      }

      if (paletteOpen) return;
      for (const macro of macros) {
        if (macro.shortcut && matchesShortcut(event, macro.shortcut)) {
          event.preventDefault();
          handleRunMacro(macro);
          return;
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    handleFocusPrompt,
    toggleDesktopSidebar,
    desktopSidebarOpen,
    activeConnection,
    setPreference,
    resolvedTheme,
    navigate,
    paletteOpen,
    macros,
    handleRunMacro,
  ]);

  const filteredTables = useMemo(() => {
    if (!schema) return [];
    const q = schemaSearch.trim().toLowerCase();
    if (!q) return schema.tables;
    return schema.tables.filter(
      (t) =>
        t.tableName.toLowerCase().includes(q) ||
        t.columns.some((c) => c.name.toLowerCase().includes(q)),
    );
  }, [schema, schemaSearch]);

  // Real schema-derived suggested prompts (no fabricated table names)
  const suggestedPrompts = useMemo(() => {
    if (!schema || schema.tables.length === 0) return [];
    const tables = schema.tables.slice(0, 3);
    const suggestions: string[] = [];
    if (tables[0]) {
      suggestions.push(`Show the first 25 rows from ${tables[0].tableName}`);
    }
    if (tables[1]) {
      suggestions.push(`Count total records in ${tables[1].tableName}`);
    } else if (tables[0]) {
      suggestions.push(`Count total records in ${tables[0].tableName}`);
    }
    if (tables[2]) {
      suggestions.push(
        `List distinct values or recent entries from ${tables[2].tableName}`,
      );
    }
    return suggestions;
  }, [schema]);

  // Auto-dismiss success banner after 6s unless hovered
  useEffect(() => {
    if (!bannerSuccess || successHovered) return;
    const timer = window.setTimeout(() => {
      setBannerSuccess(null);
    }, 6_000);
    return () => window.clearTimeout(timer);
  }, [bannerSuccess, successHovered]);

  // Auto-dismiss connection probe banner after 10s unless hovered
  useEffect(() => {
    if (!probeMessage || connDialogOpen || probeHovered) return;
    const timer = window.setTimeout(() => {
      setProbeMessage(null);
    }, 10_000);
    return () => window.clearTimeout(timer);
  }, [probeMessage, connDialogOpen, probeHovered]);

  const scrollToBottom = useCallback(
    (instant = false) => {
      if (typeof messagesEndRef.current?.scrollIntoView === "function") {
        messagesEndRef.current.scrollIntoView({
          behavior: instant || prefersReducedMotion ? "auto" : "smooth",
        });
      }
    },
    [prefersReducedMotion],
  );

  const handleChatScroll = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setShowScrollDown(distanceFromBottom > 120);
  }, []);

  const executionCount = Object.keys(executions).length;

  const displayedTurns = incognitoMode
    ? incognitoTurns
    : (activeSession?.queries ?? []);

  // Smooth auto-scroll on new turns, generation, execution skeleton, and arriving results
  useEffect(() => {
    if (
      displayedTurns.length > 0 ||
      generatingTurn ||
      executingTurnId !== null ||
      executionCount > 0
    ) {
      scrollToBottom();
    }
  }, [
    displayedTurns.length,
    generatingTurn,
    executingTurnId,
    executionCount,
    scrollToBottom,
  ]);

  useEffect(() => {
    if (!workspaceId) return;
    const controller = new AbortController();
    setBootLoading(true);
    setBannerError(null);

    void (async () => {
      try {
        const token = await getIdToken();
        const [ws, conns, savedKeys] = await Promise.all([
          getWorkspace(token, workspaceId, controller.signal),
          listConnections(token, workspaceId, controller.signal),
          listByokKeys(token, workspaceId, controller.signal).catch(() => []),
        ]);
        setWorkspace(ws);
        setConnections(conns);
        setByokKeys(savedKeys);

        // Restore last selected connection if still valid in this workspace
        let initialConnId: string | null = conns[0]?.id ?? null;
        try {
          const savedConnId = window.localStorage.getItem(
            `qm-last-conn-${workspaceId}`,
          );
          if (savedConnId && conns.some((c) => c.id === savedConnId)) {
            initialConnId = savedConnId;
          }
        } catch {
          // ignore storage failures
        }
        setActiveConnectionId(initialConnId);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setBannerError(
          err instanceof Error
            ? err.message
            : "Failed to load workspace studio.",
        );
      } finally {
        setBootLoading(false);
      }
    })();

    return () => controller.abort();
  }, [workspaceId, getIdToken]);

  const selectConnection = useCallback(
    (connectionId: string) => {
      setActiveConnectionId(connectionId);
      try {
        window.localStorage.setItem(
          `qm-last-conn-${workspaceId}`,
          connectionId,
        );
      } catch {
        // ignore storage failures
      }
    },
    [workspaceId],
  );

  const loadConnectionContext = useCallback(
    async (connectionId: string, signal?: AbortSignal, targetHost?: string) => {
      setSchema(null);
      setSchemaError(null);
      setSchemaBlockedLocal(false);
      setSessions([]);
      setActiveSession(null);
      setSchemaLoading(true);
      setSessionsLoading(true);

      try {
        const token = await getIdToken();
        const loadedSessions = await listQuerySessions(
          token,
          workspaceId,
          connectionId,
          signal,
        );
        setSessions(loadedSessions);
        if (loadedSessions.length > 0) {
          const detail = await getQuerySession(
            token,
            workspaceId,
            connectionId,
            loadedSessions[0].id,
            signal,
          );
          setActiveSession(detail);
        }
      } catch (err) {
        if (!(err instanceof DOMException && err.name === "AbortError")) {
          setBannerError(
            err instanceof Error
              ? err.message
              : "Failed to load query sessions.",
          );
        }
      } finally {
        setSessionsLoading(false);
      }

      if (hostedWeb && targetHost && isLoopbackHost(targetHost)) {
        setSchemaBlockedLocal(true);
        setSchemaLoading(false);
        return;
      }

      try {
        const token = await getIdToken();
        const graph = await fetchSchema(
          token,
          workspaceId,
          connectionId,
          signal,
        );
        setSchema(graph);
      } catch (err) {
        if (!(err instanceof DOMException && err.name === "AbortError")) {
          if (isEgressBlockedError(err)) {
            setSchemaBlockedLocal(true);
          } else {
            setSchemaError(
              err instanceof Error
                ? err.message
                : "Unable to introspect target database schema.",
            );
          }
        }
      } finally {
        setSchemaLoading(false);
      }
    },
    [workspaceId, getIdToken, hostedWeb],
  );

  useEffect(() => {
    if (!activeConnectionId) {
      setSchema(null);
      setSchemaBlockedLocal(false);
      setSessions([]);
      setActiveSession(null);
      return;
    }
    const controller = new AbortController();
    void loadConnectionContext(
      activeConnectionId,
      controller.signal,
      activeConnection?.host,
    );
    return () => controller.abort();
  }, [activeConnectionId, activeConnection?.host, loadConnectionContext]);

  function openNewConnectionModal() {
    const prefs = getUserPreferences();
    setEditingConn(null);
    setConnLabel("");
    setConnEngine(prefs.defaultEngine);
    setConnHost("");
    setConnPort(prefs.defaultEngine === "ORACLE" ? "1521" : "5432");
    setConnDbOrService("");
    setConnOracleMode("SERVICE_NAME");
    setConnSslMode(prefs.defaultSslMode);
    setConnSchema("");
    setConnUsername("");
    setConnPassword("");
    setConnFormError(null);
    setProbeMessage(null);
    setConnectionVerified(false);
    setConnDialogOpen(true);
  }

  function openEditConnectionModal(conn: ConnectionDto) {
    setPreviewConn(null);
    setEditingConn(conn);
    setConnLabel(conn.label);
    setConnEngine(conn.engine);
    setConnHost(conn.host);
    setConnPort(String(conn.port));
    setConnDbOrService(conn.databaseOrService);
    setConnOracleMode(conn.oracleServiceMode ?? "SERVICE_NAME");
    setConnSslMode(conn.sslMode);
    setConnSchema(conn.defaultSchema ?? "");
    setConnUsername(conn.username);
    setConnPassword("");
    setConnFormError(null);
    setProbeMessage(null);
    setConnectionVerified(true);
    setConnDialogOpen(true);
  }

  function buildConnectionPayload(): CreateConnectionPayload | null {
    const portNum = Number(connPort);
    if (
      !connLabel.trim() ||
      !connHost.trim() ||
      !connDbOrService.trim() ||
      !connUsername.trim() ||
      !connPassword
    ) {
      setConnFormError(
        "Label, host, database/service, username, and password are all required.",
      );
      return null;
    }
    if (!Number.isInteger(portNum) || portNum < 1 || portNum > 65535) {
      setConnFormError("Port must be an integer between 1 and 65535.");
      return null;
    }
    return {
      label: connLabel.trim(),
      engine: connEngine,
      host: connHost.trim(),
      port: portNum,
      databaseOrService: connDbOrService.trim(),
      oracleServiceMode: connEngine === "ORACLE" ? connOracleMode : null,
      sslMode: connSslMode,
      defaultSchema: connSchema.trim() || null,
      username: connUsername.trim(),
      password: connPassword,
    };
  }

  async function handleTestAdHoc() {
    setConnFormError(null);
    setProbeMessage(null);
    setConnectionVerified(false);
    const payload = buildConnectionPayload();
    if (!payload) return;

    setConnTesting(true);
    try {
      const token = await getIdToken();
      const result = await testAdHocConnection(token, workspaceId, payload);
      setProbeMessage(result);
      setConnectionVerified(Boolean(result.reachable));
    } catch (err) {
      setConnectionVerified(false);
      setConnFormError(
        err instanceof Error ? err.message : "Connectivity test failed.",
      );
    } finally {
      setConnTesting(false);
    }
  }

  async function handleSaveConnection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setConnFormError(null);

    if (!editingConn && !connectionVerified) {
      setConnFormError(
        "Please run 'Test Connection' and verify connectivity before saving.",
      );
      return;
    }

    if (editingConn) {
      const portNum = Number(connPort);
      if (
        !connLabel.trim() ||
        !connHost.trim() ||
        !connDbOrService.trim() ||
        !connUsername.trim()
      ) {
        setConnFormError(
          "Label, host, database/service, and username are required.",
        );
        return;
      }
      if (!Number.isInteger(portNum) || portNum < 1 || portNum > 65535) {
        setConnFormError("Port must be an integer between 1 and 65535.");
        return;
      }
      setConnSaving(true);
      try {
        const token = await getIdToken();
        const updated = await updateConnection(
          token,
          workspaceId,
          editingConn.id,
          {
            label: connLabel.trim(),
            host: connHost.trim(),
            port: portNum,
            databaseOrService: connDbOrService.trim(),
            oracleServiceMode:
              editingConn.engine === "ORACLE" ? connOracleMode : null,
            sslMode: connSslMode,
            defaultSchema: connSchema.trim() || null,
            username: connUsername.trim(),
            password: connPassword.trim() || undefined,
          },
        );
        setConnections((prev) =>
          prev.map((c) => (c.id === updated.id ? updated : c)),
        );
        setConnDialogOpen(false);
        setEditingConn(null);
        if (activeConnectionId === updated.id) {
          void loadConnectionContext(updated.id);
        }
      } catch (err) {
        setConnFormError(
          err instanceof Error ? err.message : "Failed to update connection.",
        );
      } finally {
        setConnSaving(false);
      }
      return;
    }

    const payload = buildConnectionPayload();
    if (!payload) return;

    setConnSaving(true);
    try {
      const token = await getIdToken();
      const created = await createConnection(token, workspaceId, payload);
      setConnections((prev) => [...prev, created]);
      selectConnection(created.id);
      setConnDialogOpen(false);
    } catch (err) {
      setConnFormError(
        err instanceof Error ? err.message : "Failed to save connection.",
      );
    } finally {
      setConnSaving(false);
    }
  }

  async function handleTestSaved(connectionId: string) {
    setBannerError(null);
    try {
      const token = await getIdToken();
      const res = await testSavedConnection(token, workspaceId, connectionId);
      setProbeMessage(res);
    } catch (err) {
      setBannerError(
        err instanceof Error ? err.message : "Connection test failed.",
      );
    }
  }

  async function handleDeleteConnection(connectionId: string) {
    setBannerError(null);
    try {
      const token = await getIdToken();
      await deleteConnection(token, workspaceId, connectionId);
      const remaining = connections.filter((c) => c.id !== connectionId);
      setConnections(remaining);
      if (activeConnectionId === connectionId) {
        setActiveConnectionId(remaining[0]?.id ?? null);
      }
    } catch (err) {
      setBannerError(
        err instanceof Error ? err.message : "Failed to delete connection.",
      );
    }
  }

  async function handleRefreshSchema() {
    if (!activeConnectionId) return;
    if (hostedWeb && activeConnection && isLoopbackHost(activeConnection.host)) {
      setSchemaError(null);
      setSchemaBlockedLocal(true);
      return;
    }
    setSchemaLoading(true);
    setSchemaError(null);
    setSchemaBlockedLocal(false);
    try {
      const token = await getIdToken();
      const refreshed = await refreshSchema(
        token,
        workspaceId,
        activeConnectionId,
      );
      setSchema(refreshed);
    } catch (err) {
      if (isEgressBlockedError(err)) {
        setSchemaBlockedLocal(true);
      } else {
        setSchemaError(
          err instanceof Error ? err.message : "Schema refresh failed.",
        );
      }
    } finally {
      setSchemaLoading(false);
    }
  }

  async function handleSelectSession(sessionId: string) {
    if (!activeConnectionId) return;
    setIncognitoMode(false);
    setIncognitoTurns([]);
    setSessionsLoading(true);
    setMobileSidebarOpen(false);
    try {
      const token = await getIdToken();
      const detail = await getQuerySession(
        token,
        workspaceId,
        activeConnectionId,
        sessionId,
      );
      setActiveSession(detail);
    } catch (err) {
      setBannerError(
        err instanceof Error ? err.message : "Unable to load session history.",
      );
    } finally {
      setSessionsLoading(false);
    }
  }

  // Close chat 3-dot menu on Escape or click outside
  useEffect(() => {
    if (!openChatMenuId) return;
    const closeMenu = () => setOpenChatMenuId(null);
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") closeMenu();
    };
    window.addEventListener("click", closeMenu);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("click", closeMenu);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [openChatMenuId]);

  function handleNewChat() {
    if (!activeConnection) return;
    setBannerError(null);
    setOpenChatMenuId(null);
    setMobileSidebarOpen(false);
    setActiveSession(null);
    setIncognitoTurns([]);
    setPromptInput("");
    setEditingTurnId(null);
    setShowScrollDown(false);
  }

  function handleToggleIncognito() {
    setBannerError(null);
    setEditingTurnId(null);
    setOpenChatMenuId(null);
    setShowScrollDown(false);
    setIncognitoMode((prev) => {
      const next = !prev;
      if (!next) {
        setIncognitoTurns([]);
      }
      return next;
    });
  }

  async function handleConfirmRenameSession(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeConnectionId || !renamingSession) return;
    const trimmed = renameDraft.trim();
    if (!trimmed) {
      setBannerError("Chat name cannot be empty.");
      return;
    }
    setRenameSaving(true);
    setBannerError(null);
    try {
      const token = await getIdToken();
      const updated = await renameQuerySession(
        token,
        workspaceId,
        activeConnectionId,
        renamingSession.id,
        trimmed,
      );
      setSessions((prev) =>
        prev.map((s) =>
          s.id === updated.id ? { ...s, title: updated.title } : s,
        ),
      );
      setActiveSession((prev) =>
        prev && prev.id === updated.id
          ? { ...prev, title: updated.title }
          : prev,
      );
      setRenamingSession(null);
    } catch (err) {
      setBannerError(
        err instanceof Error ? err.message : "Failed to rename chat.",
      );
    } finally {
      setRenameSaving(false);
    }
  }

  async function handleConfirmDeleteSession() {
    if (!activeConnectionId || !deletingSession) return;
    setDeleteSessionBusy(true);
    setBannerError(null);
    try {
      const token = await getIdToken();
      const deletedTitle = deletingSession.title;
      await deleteQuerySession(
        token,
        workspaceId,
        activeConnectionId,
        deletingSession.id,
      );
      setSessions((prev) => prev.filter((s) => s.id !== deletingSession.id));
      setActiveSession((prev) =>
        prev && prev.id === deletingSession.id ? null : prev,
      );
      setDeletingSession(null);
      setBannerSuccess(`Chat "${deletedTitle}" has been deleted.`);
    } catch (err) {
      setBannerError(
        err instanceof Error ? err.message : "Failed to delete chat.",
      );
    } finally {
      setDeleteSessionBusy(false);
    }
  }

  function mergeActivityEvent(
    events: ActivityEvent[],
    incoming: ActivityEvent,
  ): ActivityEvent[] {
    const idx = events.findIndex((e) => e.id === incoming.id);
    if (idx === -1) return [...events, incoming];
    const next = events.slice();
    next[idx] = incoming;
    return next;
  }

  function cancelActiveGeneration() {
    streamAbortRef.current?.abort();
  }

  useEffect(() => {
    return () => {
      streamAbortRef.current?.abort();
    };
  }, []);

  async function submitPrompt(promptText: string) {
    const cleanPrompt = promptText.trim();
    if (!activeConnectionId || !cleanPrompt || generatingTurn) return;
    setBannerError(null);
    setGeneratingTurn(true);

    const abortController = new AbortController();
    streamAbortRef.current = abortController;

    let collectedEvents: ActivityEvent[] = [];
    let finalResult: GeneratedQueryDto | null = null;
    let streamError: ApiClientError | null = null;

    setStreamingDraft({
      prompt: cleanPrompt,
      sql: "",
      explanation: "",
      clarification: "",
      events: [],
      status: "streaming",
      error: null,
    });

    const handlers = {
      onActivity: (event: ActivityEvent) => {
        collectedEvents = mergeActivityEvent(collectedEvents, event);
        setStreamingDraft((prev) =>
          prev
            ? { ...prev, events: mergeActivityEvent(prev.events, event) }
            : prev,
        );
      },
      onToken: (token: { field: string; delta: string }) => {
        setStreamingDraft((prev) => {
          if (!prev) return prev;
          if (token.field === "sql") {
            return { ...prev, sql: prev.sql + token.delta };
          }
          if (token.field === "explanation") {
            return { ...prev, explanation: prev.explanation + token.delta };
          }
          if (token.field === "clarification") {
            return { ...prev, clarification: prev.clarification + token.delta };
          }
          return prev;
        });
      },
      onResult: (generated: GeneratedQueryDto) => {
        finalResult = generated;
      },
      onError: (err: ApiClientError) => {
        streamError = err;
      },
    };

    try {
      const token = await getIdToken();

      if (incognitoMode) {
        await streamGenerateIncognitoSqlTurn(
          token,
          workspaceId,
          activeConnectionId,
          { prompt: cleanPrompt },
          abortController.signal,
          handlers,
        );
        if (finalResult) {
          const saved = finalResult as GeneratedQueryDto;
          if (collectedEvents.length > 0) {
            setTurnTimelines((prev) => ({
              ...prev,
              [saved.id]: collectedEvents,
            }));
          }
          setIncognitoTurns((prev) => [...prev, saved]);
          setStreamingDraft(null);
          setPromptInput("");
        }
        return;
      }

      let targetSession = activeSession;
      if (!targetSession) {
        const rawTitle = cleanPrompt.replace(/\s+/g, " ");
        const autoTitle =
          rawTitle.length > 60 ? `${rawTitle.slice(0, 60).trim()}…` : rawTitle;
        targetSession = await createQuerySession(
          token,
          workspaceId,
          activeConnectionId,
          autoTitle,
        );
        setSessions((prev) => [targetSession!, ...prev]);
      }

      await streamGenerateSqlTurn(
        token,
        workspaceId,
        activeConnectionId,
        targetSession.id,
        { prompt: cleanPrompt },
        abortController.signal,
        handlers,
      );

      if (finalResult) {
        const saved = finalResult as GeneratedQueryDto;
        if (collectedEvents.length > 0) {
          setTurnTimelines((prev) => ({
            ...prev,
            [saved.id]: collectedEvents,
          }));
        }
        setActiveSession((prev) => {
          const base = prev ?? targetSession!;
          return {
            ...base,
            queries: [...base.queries, saved],
          };
        });
        setStreamingDraft(null);
        setPromptInput("");
      } else if (!abortController.signal.aborted) {
        setStreamingDraft((prev) =>
          prev
            ? {
                ...prev,
                status: "failed",
                error:
                  "Stream ended unexpectedly before receiving a completed response.",
              }
            : null,
        );
      }
    } catch (err) {
      if (
        abortController.signal.aborted ||
        (err instanceof DOMException && err.name === "AbortError")
      ) {
        const nowIso = new Date().toISOString();
        setStreamingDraft((prev) =>
          prev
            ? {
                ...prev,
                status: "cancelled",
                error: "Generation cancelled.",
                events: prev.events.map((e) =>
                  e.status === "RUNNING"
                    ? {
                        ...e,
                        status: "CANCELLED",
                        message: "Cancelled by user",
                        timestamp: nowIso,
                      }
                    : e,
                ),
              }
            : null,
        );
        return;
      }

      const resolvedErr = streamError ?? err;
      const errMessage =
        resolvedErr instanceof Error
          ? resolvedErr.message
          : "SQL generation failed.";

      if (
        resolvedErr instanceof ApiClientError &&
        (resolvedErr.code === "AI_PROVIDER_UNCONFIGURED" ||
          resolvedErr.code === "BYOK_CREDENTIALS_REQUIRED" ||
          resolvedErr.code === "AI_MODEL_REQUIRED")
      ) {
        setAiUnconfiguredMessage(resolvedErr.message);
        setStreamingDraft(null);
      } else {
        const nowIso = new Date().toISOString();
        setStreamingDraft((prev) =>
          prev
            ? {
                ...prev,
                status: "failed",
                error: errMessage,
                events: prev.events.map((e) =>
                  e.status === "RUNNING"
                    ? {
                        ...e,
                        status: "FAILED",
                        message: errMessage,
                        timestamp: nowIso,
                      }
                    : e,
                ),
              }
            : null,
        );
      }
    } finally {
      if (streamAbortRef.current === abortController) {
        streamAbortRef.current = null;
      }
      setGeneratingTurn(false);
    }
  }

  async function handleAskQuestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await submitPrompt(promptInput);
  }

  function handleComposerKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void submitPrompt(promptInput);
    }
  }

  async function handleRevalidateSql(turn: GeneratedQueryDto) {
    if (!activeConnectionId || !editedSqlDraft.trim()) return;
    setRevalidating(true);
    setBannerError(null);
    try {
      const token = await getIdToken();
      const verdict = await validateSql(
        token,
        workspaceId,
        activeConnectionId,
        editedSqlDraft,
      );
      setGovernanceOverrides((prev) => ({ ...prev, [turn.id]: verdict }));
      setSqlOverrides((prev) => ({
        ...prev,
        [turn.id]: verdict.canonicalSql ?? editedSqlDraft.trim(),
      }));
      setExecutions((prev) => {
        const next = { ...prev };
        delete next[turn.id];
        return next;
      });
      setResultPages((prev) => {
        const next = { ...prev };
        delete next[turn.id];
        return next;
      });
      setEditingTurnId(null);
    } catch (err) {
      setBannerError(
        err instanceof Error ? err.message : "SQL AST validation failed.",
      );
    } finally {
      setRevalidating(false);
    }
  }

  async function runApprovedQuery(turn: GeneratedQueryDto, sqlToRun: string) {
    if (!activeConnectionId || incognitoMode) return;
    setExecutingTurnId(turn.id);
    setConfirmWriteTurn(null);
    setBannerError(null);

    const setExecStep = (event: ActivityEvent) => {
      setExecutionTimelines((prev) => ({
        ...prev,
        [turn.id]: mergeActivityEvent(prev[turn.id] ?? [], event),
      }));
    };

    const approvalStart = performance.now();
    setExecutionTimelines((prev) => ({ ...prev, [turn.id]: [] }));
    setExecStep({
      id: "awaiting_approval",
      stage: "AWAITING_APPROVAL",
      label: "Awaiting user approval",
      message: "Binding approval challenge to exact SQL and connection",
      status: "RUNNING",
      timestamp: new Date().toISOString(),
      durationMs: null,
    });

    try {
      const token = await getIdToken();
      const challenge = await createApprovalChallenge(
        token,
        workspaceId,
        activeConnectionId,
        sqlToRun,
        turn.id,
      );
      const approved = await decideApproval(
        token,
        workspaceId,
        activeConnectionId,
        challenge.id,
        "APPROVE",
      );
      setExecStep({
        id: "awaiting_approval",
        stage: "AWAITING_APPROVAL",
        label: "Awaiting user approval",
        message: "Approval verified and bound",
        status: "COMPLETED",
        timestamp: new Date().toISOString(),
        durationMs: Math.round(performance.now() - approvalStart),
      });

      const execStart = performance.now();
      setExecStep({
        id: "executing_query",
        stage: "EXECUTING_QUERY",
        label: "Executing query",
        message: "Running governed statement against target database",
        status: "RUNNING",
        timestamp: new Date().toISOString(),
        durationMs: null,
      });

      const idempotencyKey =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `exec-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      const outcome = await executeApprovedSql(
        token,
        workspaceId,
        activeConnectionId,
        approved.id,
        idempotencyKey,
      );
      setExecStep({
        id: "executing_query",
        stage: "EXECUTING_QUERY",
        label: "Executing query",
        message:
          outcome.outcome === "SUCCEEDED"
            ? "Database execution succeeded"
            : `Execution outcome: ${outcome.outcome}`,
        status: outcome.outcome === "SUCCEEDED" ? "COMPLETED" : "FAILED",
        timestamp: new Date().toISOString(),
        durationMs: Math.round(performance.now() - execStart),
      });

      setExecStep({
        id: "processing_results",
        stage: "PROCESSING_RESULTS",
        label: "Processing database results",
        message: outcome.initialPage
          ? `Buffered ${outcome.initialPage.totalBufferedRows} row(s)`
          : `${outcome.rowCount ?? 0} row(s) affected`,
        status: "COMPLETED",
        timestamp: new Date().toISOString(),
        durationMs: 0,
      });

      setExecutions((prev) => ({ ...prev, [turn.id]: outcome }));
      if (outcome.initialPage) {
        setResultPages((prev) => ({
          ...prev,
          [turn.id]: outcome.initialPage!,
        }));
      }
      setCollapsedResults((prev) => ({ ...prev, [turn.id]: false }));
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Query execution failed.";
      setExecStep({
        id: "executing_query",
        stage: "EXECUTING_QUERY",
        label: "Executing query",
        message: msg,
        status: "FAILED",
        timestamp: new Date().toISOString(),
        durationMs: null,
      });
      setBannerError(msg);
    } finally {
      setExecutingTurnId(null);
    }
  }

  async function handleFetchResultPage(
    turnId: string,
    executionId: string,
    opts: {
      page: number;
      pageSize?: number;
      sortBy?: string;
      sortDir?: "asc" | "desc";
      filter?: string;
    },
  ) {
    setResultLoading((prev) => ({ ...prev, [turnId]: true }));
    setBannerError(null);
    try {
      const token = await getIdToken();
      const page = await fetchBufferedResultPage(
        token,
        workspaceId,
        executionId,
        {
          page: opts.page,
          pageSize: opts.pageSize ?? 25,
          sortBy: opts.sortBy,
          sortDir: opts.sortDir,
          filter: opts.filter,
        },
      );
      setResultPages((prev) => ({ ...prev, [turnId]: page }));
    } catch (err) {
      setBannerError(
        err instanceof Error ? err.message : "Unable to load result page.",
      );
    } finally {
      setResultLoading((prev) => ({ ...prev, [turnId]: false }));
    }
  }

  async function handleExportResults(
    executionId: string,
    format: "csv" | "json",
  ) {
    setBannerError(null);
    try {
      const token = await getIdToken();
      const blob = await downloadExportedResults(
        token,
        workspaceId,
        executionId,
        format,
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `querymind-${executionId.slice(0, 8)}.${format}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : "Export failed.");
    }
  }

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[var(--qm-bg-secondary)]">
      {/* Sidebar brand header */}
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-[var(--qm-border)] px-3.5">
        <Link to="/workspaces" className="min-w-0">
          <QueryMindLogo size="sm" />
        </Link>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              const next = !desktopSidebarWide;
              setDesktopSidebarWide(next);
              try {
                window.localStorage.setItem(
                  SIDEBAR_WIDE_STORAGE_KEY,
                  String(next),
                );
              } catch {
                // ignore storage failures
              }
            }}
            aria-label={desktopSidebarWide ? "Narrow sidebar" : "Widen sidebar"}
            title={
              desktopSidebarWide
                ? "Switch to standard width"
                : "Widen sidebar for long table names"
            }
            className="hidden rounded-md p-1.5 text-[var(--qm-text-secondary)] transition-colors hover:bg-[var(--qm-accent-soft)] hover:text-[var(--qm-text)] lg:block cursor-pointer"
          >
            <ArrowLeftRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(false)}
            aria-label="Close sidebar"
            className="cursor-pointer rounded-md p-1.5 text-[var(--qm-text-secondary)] transition-colors hover:bg-[var(--qm-accent-soft)] hover:text-[var(--qm-text)] lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* New Chat button — opens an unsaved draft until first message sets its name */}
      <div className="shrink-0 p-3">
        <button
          type="button"
          disabled={!activeConnection}
          onClick={handleNewChat}
          className="flex w-full items-center justify-between rounded-lg border border-[var(--qm-border)] bg-[var(--qm-surface-elevated)] px-3 py-2 text-xs font-medium text-[var(--qm-text)] shadow-[var(--qm-shadow-sm)] transition-colors hover:border-[var(--qm-accent)] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
        >
          <span className="inline-flex items-center gap-2">
            <MessageSquarePlus className="h-3.5 w-3.5 text-[var(--qm-accent)]" />
            New Chat
          </span>
          <Plus className="h-3.5 w-3.5 text-[var(--qm-text-muted)]" />
        </button>
      </div>

      {/* Database Connections */}
      <div className="shrink-0 border-b border-[var(--qm-border)] px-3 pb-3">
        <div className="mb-2 flex items-center justify-between px-1">
          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--qm-text-muted)]">
            Connections ({connections.length})
          </span>
          <button
            type="button"
            onClick={openNewConnectionModal}
            className="text-xs font-medium text-[var(--qm-accent)] hover:underline cursor-pointer"
          >
            + Add
          </button>
        </div>

        {connections.length === 0 ? (
          <div className="rounded-lg border border-dashed border-[var(--qm-border-strong)] bg-[var(--qm-surface)] p-3 text-xs text-[var(--qm-text-secondary)]">
            No database connected yet.
          </div>
        ) : (
          <div className="max-h-40 space-y-1.5 overflow-y-auto pr-0.5">
            {connections.map((conn) => {
              const selected = conn.id === activeConnectionId;
              return (
                <div
                  key={conn.id}
                  className={`rounded-lg border p-2.5 transition-colors ${
                    selected
                      ? "border-[var(--qm-accent)] bg-[var(--qm-surface-elevated)] shadow-[var(--qm-shadow-sm)]"
                      : "border-[var(--qm-border)] bg-[var(--qm-surface)] hover:border-[var(--qm-border-strong)]"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => selectConnection(conn.id)}
                    className="w-full text-left cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-semibold text-[var(--qm-text)]">
                        {conn.label}
                      </span>
                      <Badge
                        variant={selected ? "accent" : "default"}
                        className="font-mono text-xs px-1.5 py-0"
                      >
                        {conn.engine}
                      </Badge>
                    </div>
                    <p className="mt-0.5 truncate font-mono text-xs text-[var(--qm-text-secondary)]">
                      {conn.host}:{conn.port}/{conn.databaseOrService}
                    </p>
                  </button>

                  <div className="mt-2 flex items-center justify-between border-t border-[var(--qm-border)] pt-1.5 text-xs">
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => setPreviewConn(conn)}
                        aria-label={`Preview connection ${conn.label}`}
                        className="inline-flex items-center gap-1 text-[var(--qm-text-secondary)] hover:text-[var(--qm-text)] cursor-pointer"
                      >
                        <Eye className="h-3 w-3" />
                        Preview
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditConnectionModal(conn)}
                        aria-label={`Edit connection ${conn.label}`}
                        className="inline-flex items-center gap-1 text-[var(--qm-accent)] hover:underline cursor-pointer"
                      >
                        <Pencil className="h-3 w-3" />
                        Edit
                      </button>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => void handleTestSaved(conn.id)}
                        className="inline-flex items-center gap-1 text-[var(--qm-success)] hover:underline cursor-pointer"
                      >
                        <PlugZap className="h-3 w-3" />
                        Test
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteConnection(conn.id)}
                        aria-label={`Delete connection ${conn.label}`}
                        className="text-[var(--qm-error)] hover:opacity-80 cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Chats & Schema Tabs */}
      <div className="flex min-h-0 flex-1 flex-col p-3">
        <Tabs
          value={sidebarTab}
          onValueChange={(val) => setSidebarTab(val as "sessions" | "schema")}
          className="flex min-h-0 flex-1 flex-col gap-2.5"
        >
          <TabsList className="grid w-full shrink-0 grid-cols-2">
            <TabsTrigger value="sessions" className="justify-center">
              <MessageSquare className="h-3.5 w-3.5" />
              Chats
            </TabsTrigger>
            <TabsTrigger value="schema" className="justify-center">
              <Database className="h-3.5 w-3.5" />
              Schema
            </TabsTrigger>
          </TabsList>

          <TabsContent
            value="sessions"
            keepMounted
            className="min-h-0 flex-1 overflow-y-auto pr-0.5"
          >
            <motion.div
              animate={
                sidebarTab === "sessions"
                  ? { opacity: 1, y: 0 }
                  : { opacity: 0, y: prefersReducedMotion ? 0 : 6 }
              }
              transition={{ duration: 0.16, ease: "easeOut" }}
            >
              {!activeConnection ? (
                <p className="px-1 py-4 text-xs text-[var(--qm-text-secondary)]">
                  Select a connection to view chat history.
                </p>
              ) : sessionsLoading ? (
                <div role="status" aria-busy="true" className="space-y-2 py-1">
                  <span className="sr-only">Loading query sessions...</span>
                  <Skeleton className="h-8 w-full rounded-md" />
                  <Skeleton className="h-8 w-full rounded-md" />
                  <Skeleton className="h-8 w-5/6 rounded-md" />
                </div>
              ) : sessions.length === 0 ? (
                <p className="px-1 py-4 text-xs text-[var(--qm-text-secondary)]">
                  No chats yet for {activeConnection.label}. Ask a question to
                  start a session.
                </p>
              ) : (
                <div className="space-y-1">
                  {sessions.map((s) => {
                    const isActive = activeSession?.id === s.id;
                    const menuOpen = openChatMenuId === s.id;
                    return (
                      <div
                        key={s.id}
                        className={`group relative flex items-center rounded-md transition-colors ${
                          isActive
                            ? "bg-[var(--qm-accent-soft)] text-[var(--qm-text)]"
                            : "text-[var(--qm-text-secondary)] hover:bg-[var(--qm-surface)] hover:text-[var(--qm-text)]"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => void handleSelectSession(s.id)}
                          className={`flex min-w-0 flex-1 items-center gap-2 px-2.5 py-1.5 text-left text-xs cursor-pointer ${
                            isActive ? "font-medium" : ""
                          }`}
                        >
                          <MessageSquare className="h-3.5 w-3.5 shrink-0 opacity-70" />
                          <span className="truncate">{s.title}</span>
                        </button>

                        <button
                          type="button"
                          aria-label={`Options for ${s.title}`}
                          aria-haspopup="menu"
                          aria-expanded={menuOpen}
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenChatMenuId(menuOpen ? null : s.id);
                          }}
                          className={`mr-1 shrink-0 rounded p-1 text-[var(--qm-text-secondary)] transition-opacity hover:bg-[var(--qm-bg-secondary)] hover:text-[var(--qm-text)] cursor-pointer ${
                            menuOpen || isActive
                              ? "opacity-100"
                              : "opacity-0 group-hover:opacity-100 focus:opacity-100"
                          }`}
                        >
                          <MoreHorizontal className="h-3.5 w-3.5" />
                        </button>

                        {menuOpen ? (
                          <div
                            role="menu"
                            onClick={(e) => e.stopPropagation()}
                            className="absolute right-1 top-full z-40 mt-1 w-36 rounded-lg border border-[var(--qm-border)] bg-[var(--qm-surface-elevated)] p-1 shadow-[var(--qm-shadow-lg)]"
                          >
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setOpenChatMenuId(null);
                                setRenamingSession(s);
                                setRenameDraft(s.title);
                              }}
                              className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs text-[var(--qm-text)] transition-colors hover:bg-[var(--qm-accent-soft)] cursor-pointer"
                            >
                              <Pencil className="h-3 w-3 text-[var(--qm-text-secondary)]" />
                              Rename
                            </button>
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setOpenChatMenuId(null);
                                setDeletingSession(s);
                              }}
                              className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs text-[var(--qm-error)] transition-colors hover:bg-[var(--qm-error-soft)] cursor-pointer"
                            >
                              <Trash2 className="h-3 w-3" />
                              Delete
                            </button>
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              )}
            </motion.div>
          </TabsContent>

          <TabsContent
            value="schema"
            keepMounted
            className="flex min-h-0 flex-1 flex-col gap-2"
          >
            <motion.div
              className="flex min-h-0 flex-1 flex-col gap-2"
              animate={
                sidebarTab === "schema"
                  ? { opacity: 1, y: 0 }
                  : { opacity: 0, y: prefersReducedMotion ? 0 : 6 }
              }
              transition={{ duration: 0.16, ease: "easeOut" }}
            >
              {activeConnection ? (
                <div className="flex shrink-0 items-center gap-1.5">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--qm-text-muted)]" />
                    <input
                      type="search"
                      aria-label="Filter schema tables"
                      value={schemaSearch}
                      onChange={(e) => setSchemaSearch(e.target.value)}
                      placeholder="Filter tables..."
                      className="qm-input py-1.5 pl-8 pr-2 text-xs"
                    />
                  </div>
                  {filteredTables.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => {
                        const allExpanded = filteredTables.every(
                          (tbl) =>
                            expandedTables[
                              `${tbl.schemaName || ""}.${tbl.tableName}`
                            ],
                        );
                        if (allExpanded) {
                          setExpandedTables({});
                        } else {
                          const next: Record<string, boolean> = {};
                          for (const tbl of filteredTables) {
                            next[`${tbl.schemaName || ""}.${tbl.tableName}`] =
                              true;
                          }
                          setExpandedTables(next);
                        }
                      }}
                      aria-label="Toggle expand all tables"
                      title="Expand or collapse all tables"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[var(--qm-border)] bg-[var(--qm-surface-elevated)] text-[var(--qm-text-secondary)] transition-colors hover:text-[var(--qm-text)] cursor-pointer"
                    >
                      {filteredTables.every(
                        (tbl) =>
                          expandedTables[
                            `${tbl.schemaName || ""}.${tbl.tableName}`
                          ],
                      ) ? (
                        <ChevronsDownUp className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronsUpDown className="h-3.5 w-3.5" />
                      )}
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => void handleRefreshSchema()}
                    disabled={schemaLoading}
                    aria-label="Refresh schema"
                    title="Refresh schema"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[var(--qm-border)] bg-[var(--qm-surface-elevated)] text-[var(--qm-text-secondary)] transition-colors hover:text-[var(--qm-text)] cursor-pointer"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${schemaLoading ? "animate-spin" : ""}`}
                    />
                  </button>
                </div>
              ) : null}

              <div className="min-h-0 flex-1 overflow-y-auto pr-0.5">
                {!activeConnection ? (
                  <p className="px-1 py-4 text-xs text-[var(--qm-text-secondary)]">
                    Select a connection to inspect tables, columns, and foreign
                    keys.
                  </p>
                ) : schemaLoading ? (
                  <div
                    role="status"
                    aria-busy="true"
                    className="space-y-2 py-1"
                  >
                    <span className="sr-only">
                      Introspecting database schema...
                    </span>
                    <Skeleton className="h-8 w-full rounded-md" />
                    <Skeleton className="h-8 w-full rounded-md" />
                    <Skeleton className="h-8 w-full rounded-md" />
                    <Skeleton className="h-8 w-5/6 rounded-md" />
                  </div>
                ) : schemaBlockedLocal && activeConnection ? (
                  <div className="rounded-lg border border-[var(--qm-warning)]/40 bg-[var(--qm-warning-soft)] p-3 text-xs text-[var(--qm-text)]">
                    <div className="flex items-start gap-2">
                      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--qm-warning)]" />
                      <div className="min-w-0">
                        <p className="font-semibold">Local database requires Desktop App</p>
                        <p className="mt-1 text-[11px] leading-relaxed text-[var(--qm-text-secondary)]">
                          The cloud web app cannot reach{" "}
                          <span className="font-mono">{activeConnection.host}:{activeConnection.port}</span>.
                          Use QueryMind Desktop for direct localhost access, or add a remote cloud database.
                        </p>
                        <div className="mt-2.5 flex flex-wrap items-center gap-2">
                          <Link
                            to="/downloads"
                            className="inline-flex items-center gap-1 rounded-md bg-[var(--qm-accent)] px-2.5 py-1 text-[11px] font-medium text-[var(--qm-accent-fg)] hover:bg-[var(--qm-accent-hover)]"
                          >
                            <Download className="h-3 w-3" />
                            Download Desktop
                          </Link>
                          <button
                            type="button"
                            onClick={openNewConnectionModal}
                            className="cursor-pointer rounded-md border border-[var(--qm-border-strong)] bg-[var(--qm-surface-elevated)] px-2.5 py-1 text-[11px] font-medium text-[var(--qm-text)] hover:bg-[var(--qm-surface)]"
                          >
                            Add Cloud DB
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : schemaError ? (
                  <div className="rounded-lg border border-[var(--qm-warning)]/35 bg-[var(--qm-warning-soft)] p-3 text-xs text-[var(--qm-warning)]">
                    <p>{schemaError}</p>
                    <button
                      type="button"
                      onClick={() => void handleRefreshSchema()}
                      className="mt-2 font-medium underline cursor-pointer"
                    >
                      Retry introspection
                    </button>
                  </div>
                ) : !schema || filteredTables.length === 0 ? (
                  <p className="px-1 py-4 text-xs text-[var(--qm-text-secondary)]">
                    {schemaSearch.trim()
                      ? "No matching tables or columns."
                      : "No user tables discovered in this schema."}
                  </p>
                ) : (
                  <div className="space-y-1">
                    {filteredTables.map((tbl) => {
                      const key = `${tbl.schemaName || ""}.${tbl.tableName}`;
                      const open = Boolean(expandedTables[key]);
                      return (
                        <div
                          key={key}
                          className="rounded-md border border-[var(--qm-border)] bg-[var(--qm-surface)]"
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedTables((prev) => ({
                                ...prev,
                                [key]: !open,
                              }))
                            }
                            className="flex w-full items-center justify-between px-2.5 py-2 text-left text-[13px] font-medium text-[var(--qm-text)] hover:bg-[var(--qm-surface-elevated)] cursor-pointer"
                          >
                            <span className="inline-flex min-w-0 items-center gap-1.5">
                              {open ? (
                                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[var(--qm-text-muted)]" />
                              ) : (
                                <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[var(--qm-text-muted)]" />
                              )}
                              <Table2 className="h-3.5 w-3.5 shrink-0 text-[var(--qm-accent)]" />
                              <span className="truncate">{tbl.tableName}</span>
                            </span>
                            <span className="ml-2 shrink-0 rounded bg-[var(--qm-bg-secondary)] px-1.5 py-0.5 font-mono text-xs text-[var(--qm-text-secondary)]">
                              {tbl.columns.length}c
                            </span>
                          </button>

                          {open ? (
                            <div className="space-y-1 border-t border-[var(--qm-border)] bg-[var(--qm-surface-elevated)] px-3 py-2">
                              {tbl.columns.map((col) => (
                                <div
                                  key={col.name}
                                  className="flex items-center justify-between gap-2 font-mono text-xs"
                                >
                                  <span className="truncate text-[var(--qm-text)]">
                                    {col.name}
                                    {col.primaryKey ? (
                                      <span className="ml-1 text-xs font-semibold text-[var(--qm-success)]">
                                        PK
                                      </span>
                                    ) : null}
                                  </span>
                                  <span className="shrink-0 text-xs text-[var(--qm-text-muted)]">
                                    {col.dataType}
                                  </span>
                                </div>
                              ))}
                              {tbl.foreignKeys.length > 0 ? (
                                <div className="mt-1.5 border-t border-[var(--qm-border)] pt-1.5">
                                  {tbl.foreignKeys.map((fk) => (
                                    <p
                                      key={fk.constraintName}
                                      className="truncate font-mono text-xs text-[var(--qm-text-secondary)]"
                                    >
                                      FK: {fk.sourceColumn} → {fk.targetTable}.
                                      {fk.targetColumn}
                                    </p>
                                  ))}
                                </div>
                              ) : null}
                            </div>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </motion.div>
          </TabsContent>
        </Tabs>
      </div>

      {/* Bottom account/profile menu */}
      <div className="shrink-0 border-t border-[var(--qm-border)] p-2.5">
        <UserProfileMenu compact placement="top" />
      </div>
    </div>
  );

  return (
    <div className="flex h-full w-full overflow-hidden bg-[var(--qm-bg)] text-[var(--qm-text)]">
      {/* Desktop collapsible sidebar with right-edge toggle */}
      <div className="relative hidden h-full shrink-0 lg:flex">
        <aside
          aria-label="Workspace sidebar"
          className={`shrink-0 border-r border-[var(--qm-border)] transition-[width] duration-200 ${
            desktopSidebarOpen
              ? desktopSidebarWide
                ? "w-[400px]"
                : "w-[308px]"
              : "w-0 overflow-hidden border-r-0"
          }`}
        >
          <div
            className={`h-full ${desktopSidebarWide ? "w-[400px]" : "w-[308px]"}`}
          >
            {sidebarContent}
          </div>
        </aside>
        <button
          type="button"
          onClick={() => toggleDesktopSidebar(!desktopSidebarOpen)}
          aria-label={desktopSidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
          title={desktopSidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
          className="absolute -right-3 top-6 z-30 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-[var(--qm-border-strong)] bg-[var(--qm-surface-elevated)] text-[var(--qm-text-secondary)] shadow-[var(--qm-shadow-sm)] transition-colors hover:border-[var(--qm-accent)] hover:text-[var(--qm-text)]"
        >
          {desktopSidebarOpen ? (
            <ChevronLeft className="h-3.5 w-3.5" strokeWidth={2} />
          ) : (
            <ChevronRight className="h-3.5 w-3.5" strokeWidth={2} />
          )}
        </button>
      </div>

      {/* Mobile slide-over sidebar */}
      <AnimatePresence>
        {mobileSidebarOpen ? (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileSidebarOpen(false)}
              className="fixed inset-0 z-40 bg-[var(--qm-backdrop)] backdrop-blur-[2px] lg:hidden"
            />
            <motion.aside
              aria-label="Workspace navigation drawer"
              initial={prefersReducedMotion ? { x: 0 } : { x: -292 }}
              animate={{ x: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { x: -292 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="fixed inset-y-0 left-0 z-50 w-[292px] max-w-[85vw] border-r border-[var(--qm-border)] shadow-[var(--qm-shadow-lg)] lg:hidden"
            >
              {sidebarContent}
            </motion.aside>
          </>
        ) : null}
      </AnimatePresence>

      {/* Main Query Studio area */}
      <div className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Top studio header with breadcrumbs */}
        <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-[var(--qm-border)] bg-[var(--qm-surface)] px-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              aria-label="Open sidebar"
              className="rounded-md p-1.5 text-[var(--qm-text-secondary)] hover:bg-[var(--qm-accent-soft)] hover:text-[var(--qm-text)] lg:hidden cursor-pointer"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>

            <nav
              aria-label="Breadcrumb"
              className="flex min-w-0 items-center gap-1.5 text-sm"
            >
              <Link
                to="/workspaces"
                className="hidden shrink-0 text-xs font-medium text-[var(--qm-text-secondary)] hover:text-[var(--qm-text)] sm:inline"
              >
                Workspaces
              </Link>
              <span className="hidden text-[var(--qm-text-muted)] sm:inline">
                /
              </span>
              {workspace ? (
                <h1 className="truncate text-sm font-semibold text-[var(--qm-text)]">
                  {activeSession?.title || workspace.name}
                </h1>
              ) : (
                <Skeleton className="h-4 w-32" />
              )}
              {activeConnection ? (
                <Badge
                  variant="accent"
                  className="ml-1 hidden shrink-0 font-mono text-xs sm:inline-flex"
                >
                  {activeConnection.label} · {activeConnection.engine}
                </Badge>
              ) : null}
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              aria-label="Open command palette"
              className="hidden items-center gap-1.5 rounded-lg border border-[var(--qm-border)] bg-[var(--qm-surface-elevated)] px-2.5 py-1 text-xs text-[var(--qm-text-secondary)] transition-colors hover:border-[var(--qm-border-strong)] hover:text-[var(--qm-text)] md:inline-flex cursor-pointer"
            >
              <Search className="h-3.5 w-3.5" />
              <kbd className="font-mono text-xs">{modKey}+K</kbd>
            </button>

            <div
              role="group"
              aria-label="Workspace layout mode"
              className="inline-flex shrink-0 items-center rounded-lg border border-[var(--qm-border)] bg-[var(--qm-bg-secondary)] p-0.5"
            >
              {(
                [
                  {
                    id: "chat",
                    label: "Chat",
                    icon: MessageSquare,
                    title: `AI Chat Only (${modKey}+Alt+1)`,
                  },
                  {
                    id: "split",
                    label: "Split",
                    icon: Columns2,
                    title: `Split View (${modKey}+Alt+2)`,
                  },
                  {
                    id: "sql",
                    label: "SQL",
                    icon: Code2,
                    title: `SQL Workspace (${modKey}+Alt+3)`,
                  },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                const active = sqlWs.layoutMode === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => sqlWs.setLayoutMode(item.id)}
                    aria-pressed={active}
                    title={item.title}
                    className={`relative inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? "text-[var(--qm-text)]"
                        : "text-[var(--qm-text-secondary)] hover:text-[var(--qm-text)]"
                    }`}
                  >
                    {active ? (
                      <motion.span
                        layoutId="studio-layout-mode-pill"
                        transition={{ type: "spring", stiffness: 460, damping: 36 }}
                        className="absolute inset-0 rounded-md bg-[var(--qm-surface-elevated)] shadow-[var(--qm-shadow-sm)]"
                      />
                    ) : null}
                    <Icon className="relative z-10 h-3.5 w-3.5" />
                    <span className="relative z-10 hidden lg:inline">{item.label}</span>
                  </button>
                );
              })}
            </div>

            <Button
              variant={incognitoMode ? "outline" : "secondary"}
              size="sm"
              onClick={handleToggleIncognito}
              aria-pressed={incognitoMode}
              title={
                incognitoMode
                  ? "Exit Incognito mode"
                  : "Incognito mode: chats never save and query execution is disabled"
              }
            >
              <EyeOff className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">
                {incognitoMode ? "Incognito On" : "Incognito"}
              </span>
            </Button>

            <Button
              variant={
                activeLocalHealth.state === "offline" || activeLocalHealth.state === "model_missing"
                  ? "outline"
                  : "secondary"
              }
              size="sm"
              onClick={() => setByokOpen(true)}
              title={
                activeLocalHealth.state === "offline"
                  ? `${activeLocalHealth.runtimeName} is offline — click to re-check or switch AI model`
                  : activeLocalHealth.state === "model_missing"
                    ? `Model "${activeByokKey?.modelName}" is not installed in ${activeLocalHealth.runtimeName}`
                    : activeByokKey
                      ? `Active AI: ${activeByokKey.label}`
                      : "Manage Workspace API Keys & Local AI"
              }
            >
              {activeByokKey?.providerType === "LOCAL_OPENAI" ? (
                <span
                  aria-hidden="true"
                  className={`h-2 w-2 shrink-0 rounded-full ${
                    activeLocalHealth.state === "online"
                      ? "bg-[var(--qm-success)]"
                      : activeLocalHealth.state === "checking"
                        ? "animate-pulse bg-[var(--qm-accent)]"
                        : "bg-[var(--qm-error)]"
                  }`}
                />
              ) : (
                <KeyRound className="h-3.5 w-3.5 text-[var(--qm-accent)]" />
              )}
              <span className="hidden max-w-[180px] truncate sm:inline">
                {activeByokKey ? activeByokKey.label : "API Keys"}
              </span>
              {activeLocalHealth.state === "offline" || activeLocalHealth.state === "model_missing" ? (
                <span className="rounded bg-[var(--qm-error-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--qm-error)]">
                  Offline
                </span>
              ) : null}
            </Button>

            <Button
              variant="primary"
              size="sm"
              onClick={openNewConnectionModal}
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Add Connection</span>
            </Button>
          </div>
        </header>

        {activeByokKey?.providerType === "LOCAL_OPENAI" &&
        (activeLocalHealth.state === "offline" || activeLocalHealth.state === "model_missing") ? (
          <div
            role="status"
            className="mx-auto mt-3 flex w-[calc(100%-2rem)] max-w-4xl flex-wrap items-center justify-between gap-2.5 rounded-lg border border-[var(--qm-warning)]/45 bg-[var(--qm-warning-soft)] px-4 py-2 text-xs text-[var(--qm-text)]"
          >
            <span className="inline-flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-[var(--qm-warning)]" />
              <span>
                {activeLocalHealth.state === "model_missing"
                  ? `${activeLocalHealth.runtimeName} is running, but model "${activeByokKey.modelName}" is not installed.`
                  : `Local model "${activeByokKey.label}" is currently offline on this PC. Start ${activeLocalHealth.runtimeName} or switch AI provider before generating SQL.`}
              </span>
            </span>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={localRuntimeChecking}
                onClick={() => void probeActiveLocalRuntime()}
                className="h-7 px-2.5 text-xs"
              >
                <RefreshCw className={`h-3 w-3 ${localRuntimeChecking ? "animate-spin" : ""}`} />
                Re-check
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => setByokOpen(true)}
                className="h-7 px-2.5 text-xs"
              >
                Switch Model
              </Button>
            </div>
          </div>
        ) : null}

        {schemaBlockedLocal && activeConnection ? (
          <div
            role="status"
            className="mx-auto mt-3 flex w-[calc(100%-2rem)] max-w-4xl flex-wrap items-center justify-between gap-2.5 rounded-lg border border-[var(--qm-warning)]/45 bg-[var(--qm-warning-soft)] px-4 py-2 text-xs text-[var(--qm-text)]"
          >
            <span className="inline-flex min-w-0 items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-[var(--qm-warning)]" />
              <span>
                <span className="font-semibold">{activeConnection.host}:{activeConnection.port}</span>{" "}
                is a local/private database and cannot be reached from the cloud web app.
                Use the QueryMind Desktop App for localhost databases, or connect a remote database.
              </span>
            </span>
            <div className="flex shrink-0 items-center gap-2">
              <Link
                to="/downloads"
                className="inline-flex h-7 items-center gap-1 rounded-md bg-[var(--qm-accent)] px-2.5 text-xs font-medium text-[var(--qm-accent-fg)] hover:bg-[var(--qm-accent-hover)]"
              >
                <Download className="h-3 w-3" />
                Download Desktop App
              </Link>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={openNewConnectionModal}
                className="h-7 px-2.5 text-xs"
              >
                Add Cloud Connection
              </Button>
            </div>
          </div>
        ) : null}

        {incognitoMode ? (
          <div className="mx-auto mt-3 flex w-[calc(100%-2rem)] max-w-4xl items-center justify-between gap-3 rounded-lg border border-[var(--qm-warning)]/40 bg-[var(--qm-warning-soft)] px-4 py-2 text-xs text-[var(--qm-warning)]">
            <span className="inline-flex items-center gap-2 font-medium">
              <EyeOff className="h-4 w-4 shrink-0" />
              Incognito mode active — prompts &amp; SQL are never saved, and
              query execution is disabled.
            </span>
            <button
              type="button"
              onClick={handleToggleIncognito}
              className="shrink-0 font-semibold underline cursor-pointer"
            >
              Exit
            </button>
          </div>
        ) : null}

        {/* Scrollable central AI + SQL workspace (full-height behind floating composer) */}
        <div
          ref={splitContainerRef}
          className={`relative flex min-h-0 flex-1 overflow-hidden ${
            sqlWs.dockPosition === "bottom"
              ? "flex-col"
              : "flex-col lg:flex-row"
          }`}
        >
          {/* Floating toast overlay for alerts, success & connection probes (never shifts layout) */}
          <div className="pointer-events-none absolute inset-x-0 top-3 z-30 flex flex-col items-center gap-2 px-4">
            <AnimatePresence>
              {bannerError ? (
                <motion.div
                  key="banner-error"
                  role="alert"
                  initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -12, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -10, scale: 0.97 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  className="pointer-events-auto flex w-full max-w-xl items-start justify-between gap-2.5 rounded-xl border border-[var(--qm-error)]/40 bg-[var(--qm-surface-elevated)]/95 px-4 py-2.5 text-xs text-[var(--qm-error)] shadow-[var(--qm-shadow-lg)] backdrop-blur-md"
                >
                  <span className="inline-flex items-start gap-2">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    {bannerError}
                  </span>
                  <button
                    type="button"
                    onClick={() => setBannerError(null)}
                    aria-label="Dismiss error"
                    className="shrink-0 cursor-pointer rounded p-0.5 hover:bg-[var(--qm-error-soft)] hover:opacity-90"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </motion.div>
              ) : null}

              {bannerSuccess ? (
                <motion.div
                  key="banner-success"
                  role="status"
                  aria-live="polite"
                  onMouseEnter={() => setSuccessHovered(true)}
                  onMouseLeave={() => setSuccessHovered(false)}
                  initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -12, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -10, scale: 0.97 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  className="pointer-events-auto flex w-full max-w-xl items-center justify-between gap-4 rounded-xl border border-[var(--qm-success)]/45 bg-[var(--qm-surface-elevated)]/95 px-4 py-2.5 shadow-[var(--qm-shadow-lg)] backdrop-blur-md"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--qm-success)]" />
                    <p className="text-xs font-semibold text-[var(--qm-success)] sm:text-sm">
                      {bannerSuccess}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSuccessHovered(false);
                      setBannerSuccess(null);
                    }}
                    className="shrink-0 cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium text-[var(--qm-success)] transition-colors hover:bg-[var(--qm-success-soft)]"
                  >
                    Dismiss
                  </button>
                </motion.div>
              ) : null}

              {probeMessage && !connDialogOpen ? (
                <motion.div
                  key="probe-message"
                  role="status"
                  aria-live="polite"
                  onMouseEnter={() => setProbeHovered(true)}
                  onMouseLeave={() => setProbeHovered(false)}
                  initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -12, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -10, scale: 0.97 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  className="pointer-events-auto flex w-full max-w-xl items-center justify-between gap-4 rounded-xl border border-[var(--qm-success)]/45 bg-[var(--qm-surface-elevated)]/95 px-4 py-2.5 shadow-[var(--qm-shadow-lg)] backdrop-blur-md"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--qm-success)]" />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[var(--qm-success)] sm:text-sm">
                        {probeMessage.message}
                      </p>
                      <p className="truncate text-xs text-[var(--qm-text-secondary)]">
                        {probeMessage.latencyMs}ms · {probeMessage.serverVersion}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setProbeHovered(false);
                      setProbeMessage(null);
                    }}
                    className="shrink-0 cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium text-[var(--qm-success)] transition-colors hover:bg-[var(--qm-success-soft)]"
                  >
                    Dismiss
                  </button>
                </motion.div>
              ) : null}
            </AnimatePresence>
          </div>
          {/* Independent AI Chat Pane — smoothly collapsed via flex/opacity to preserve all messages, streams & scroll */}
          <div
            aria-hidden={sqlWs.layoutMode === "sql" || undefined}
            className={`relative flex min-h-0 min-w-0 flex-col overflow-hidden motion-reduce:transition-none ${
              isDraggingSplit
                ? ""
                : "transition-[flex-basis,flex-grow,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
            } ${sqlWs.layoutMode === "sql" ? "pointer-events-none opacity-0" : "opacity-100"}`}
            style={{
              flex:
                sqlWs.layoutMode === "sql"
                  ? "0 0 0%"
                  : sqlWs.layoutMode === "split"
                    ? `0 0 ${sqlWs.splitRatio}%`
                    : "1 1 100%",
            }}
          >
            {/* Dedicated AI Chat Tab Bar */}
            <div className="flex h-9 shrink-0 items-center justify-between gap-1 border-b border-[var(--qm-border)] bg-[var(--qm-bg-secondary)] px-1.5">
              <div
                role="tablist"
                aria-label="AI chat tabs"
                className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              >
                {incognitoMode ? (
                  <button
                    type="button"
                    role="tab"
                    aria-selected
                    className="flex h-7 shrink-0 items-center gap-1.5 rounded-md border border-[var(--qm-accent)]/45 bg-[var(--qm-surface-elevated)] px-2 text-xs font-medium text-[var(--qm-text)] shadow-[var(--qm-shadow-sm)]"
                  >
                    <EyeOff className="h-3 w-3 shrink-0 text-[var(--qm-accent)]" />
                    <span className="max-w-[140px] truncate">Incognito Chat</span>
                  </button>
                ) : (
                  <>
                    {!activeSession ? (
                      <button
                        type="button"
                        role="tab"
                        aria-selected
                        className="flex h-7 shrink-0 items-center gap-1.5 rounded-md border border-[var(--qm-accent)]/45 bg-[var(--qm-surface-elevated)] px-2 text-xs font-medium text-[var(--qm-text)] shadow-[var(--qm-shadow-sm)]"
                      >
                        <MessageSquare className="h-3 w-3 shrink-0 text-[var(--qm-accent)]" />
                        <span className="max-w-[140px] truncate">New Chat</span>
                      </button>
                    ) : null}
                    {sessions.map((s) => {
                      const isActive = activeSession?.id === s.id;
                      return (
                        <div
                          key={s.id}
                          className={`group flex h-7 shrink-0 items-center gap-1.5 rounded-md border px-2 text-xs transition-colors ${
                            isActive
                              ? "border-[var(--qm-accent)]/45 bg-[var(--qm-surface-elevated)] font-medium text-[var(--qm-text)] shadow-[var(--qm-shadow-sm)]"
                              : "border-transparent text-[var(--qm-text-secondary)] hover:bg-[var(--qm-surface)] hover:text-[var(--qm-text)]"
                          }`}
                        >
                          <button
                            type="button"
                            role="tab"
                            aria-selected={isActive}
                            onClick={() => void handleSelectSession(s.id)}
                            onDoubleClick={() => {
                              setRenamingSession(s);
                              setRenameDraft(s.title);
                            }}
                            title="Double-click to rename"
                            className="flex max-w-[140px] cursor-pointer items-center gap-1.5 truncate"
                          >
                            <MessageSquare className="h-3 w-3 shrink-0 text-[var(--qm-accent)]" />
                            <span className="truncate">{s.title}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingSession(s)}
                            aria-label={`Close ${s.title}`}
                            className="cursor-pointer rounded p-0.5 text-[var(--qm-text-muted)] opacity-70 hover:bg-[var(--qm-accent-soft)] hover:text-[var(--qm-text)] hover:opacity-100"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      );
                    })}
                    <button
                      type="button"
                      onClick={handleNewChat}
                      disabled={!activeConnection}
                      aria-label="New AI chat tab"
                      title="New AI chat"
                      className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-[var(--qm-text-secondary)] hover:bg-[var(--qm-surface)] hover:text-[var(--qm-text)] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </>
                )}
              </div>
            </div>

            <main
              ref={scrollContainerRef}
              onScroll={handleChatScroll}
              className="relative flex-1 overflow-y-auto px-4 sm:px-6"
            >
              <div className="mx-auto flex min-h-full w-full max-w-4xl flex-col pt-6 pb-44">
                {bootLoading ? (
                  <div
                    role="status"
                    aria-busy="true"
                    className="space-y-4 py-6"
                  >
                    <span className="sr-only">Loading workspace studio...</span>
                    <Skeleton className="mx-auto h-9 w-64 rounded-md" />
                    <Skeleton className="h-24 w-full rounded-lg" />
                    <Skeleton className="h-36 w-full rounded-lg" />
                  </div>
                ) : !activeConnection ? (
                  <div className="my-auto py-12 text-center">
                    <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-lg border border-[var(--qm-border)] bg-[var(--qm-surface)]">
                      <Database className="h-6 w-6 text-[var(--qm-accent)]" />
                    </div>
                    <h2 className="text-xl font-semibold tracking-tight text-[var(--qm-text)]">
                      Connect a database to begin
                    </h2>
                    <p className="mx-auto mt-1.5 max-w-md text-sm text-[var(--qm-text-secondary)]">
                      Add an Oracle or PostgreSQL connection to introspect
                      schema metadata, generate validated SQL, and inspect
                      results with explicit approval controls.
                    </p>
                    <Button
                      variant="primary"
                      size="md"
                      className="mt-5"
                      onClick={openNewConnectionModal}
                    >
                      <Plus className="h-4 w-4" />
                      Add Database Connection
                    </Button>
                  </div>
                ) : displayedTurns.length === 0 &&
                  !generatingTurn &&
                  !streamingDraft ? (
                  <motion.div
                    key={incognitoMode ? "incognito-empty" : "draft-empty"}
                    initial={
                      prefersReducedMotion ? false : { opacity: 0, y: 8 }
                    }
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.18, ease: "easeOut" }}
                    className="my-auto py-10 text-center"
                  >
                    <div className="mx-auto mb-3.5 flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--qm-border)] bg-[var(--qm-surface)]">
                      {incognitoMode ? (
                        <EyeOff className="h-5 w-5 text-[var(--qm-warning)]" />
                      ) : (
                        <Sparkles className="h-5 w-5 text-[var(--qm-accent)]" />
                      )}
                    </div>
                    <h2 className="text-xl font-semibold tracking-tight text-[var(--qm-text)]">
                      {incognitoMode
                        ? "Incognito SQL Assistant"
                        : "Ask QueryMind anything"}
                    </h2>
                    <p className="mx-auto mt-1.5 max-w-lg text-sm text-[var(--qm-text-secondary)]">
                      {incognitoMode ? (
                        <>
                          Draft SQL against{" "}
                          <span className="font-medium text-[var(--qm-text)]">
                            {activeConnection.label}
                          </span>{" "}
                          without saving history. Running queries to fetch data
                          is disabled in Incognito mode.
                        </>
                      ) : (
                        <>
                          Querying{" "}
                          <span className="font-medium text-[var(--qm-text)]">
                            {activeConnection.label}
                          </span>{" "}
                          ({activeConnection.engine}). Every generated statement
                          is validated by AST governance and requires your
                          explicit approval before execution.
                        </>
                      )}
                    </p>

                    {suggestedPrompts.length > 0 ? (
                      <div className="mx-auto mt-6 grid max-w-2xl gap-2.5 sm:grid-cols-3">
                        {suggestedPrompts.map((suggestion) => (
                          <button
                            key={suggestion}
                            type="button"
                            onClick={() => setPromptInput(suggestion)}
                            className="rounded-lg border border-[var(--qm-border)] bg-[var(--qm-surface)] p-3 text-left text-xs leading-relaxed text-[var(--qm-text)] shadow-[var(--qm-shadow-sm)] transition-colors hover:border-[var(--qm-accent)] hover:bg-[var(--qm-surface-elevated)] cursor-pointer"
                          >
                            {suggestion}
                          </button>
                        ))}
                      </div>
                    ) : null}
                  </motion.div>
                ) : (
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      key={
                        incognitoMode
                          ? "incognito-thread"
                          : (activeSession?.id ?? "draft-thread")
                      }
                      initial={
                        prefersReducedMotion ? false : { opacity: 0, y: 8 }
                      }
                      animate={{ opacity: 1, y: 0 }}
                      exit={
                        prefersReducedMotion ? undefined : { opacity: 0, y: -6 }
                      }
                      transition={{ duration: 0.18, ease: "easeOut" }}
                      className="space-y-7 pb-6"
                    >
                      {displayedTurns.map((turn) => {
                        const gov =
                          governanceOverrides[turn.id] ?? turn.governance;
                        const displaySql =
                          sqlOverrides[turn.id] ?? turn.candidateSql ?? "";
                        const isEditing = editingTurnId === turn.id;
                        const exec = executions[turn.id];
                        const page = resultPages[turn.id];
                        const filterVal = resultFilters[turn.id] ?? "";
                        const sortState = resultSorts[turn.id];
                        const isPageLoading = Boolean(resultLoading[turn.id]);
                        const isResultsCollapsed = Boolean(
                          collapsedResults[turn.id],
                        );

                        return (
                          <div key={turn.id} className="space-y-3.5">
                            {/* User message */}
                            <div className="flex justify-end">
                              <div className="max-w-[85%] rounded-lg border border-[var(--qm-border)] bg-[var(--qm-surface-elevated)] px-4 py-2.5 text-sm leading-relaxed text-[var(--qm-text)] shadow-[var(--qm-shadow-sm)]">
                                {turn.promptText}
                              </div>
                            </div>

                            {/* Assistant turn */}
                            <div className="flex items-start gap-3">
                              <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[var(--qm-border)] bg-[var(--qm-bg-secondary)]">
                                <Sparkles className="h-3.5 w-3.5 text-[var(--qm-accent)]" />
                              </div>

                              <div className="min-w-0 flex-1 space-y-3">
                                {turnTimelines[turn.id]?.length ? (
                                  <AiActivityTimeline
                                    events={turnTimelines[turn.id]}
                                    defaultExpanded={false}
                                  />
                                ) : null}

                                {turn.needsClarification ? (
                                  <div className="rounded-xl border border-[var(--qm-warning)]/40 bg-[var(--qm-warning-soft)] p-4 text-sm text-[var(--qm-text)]">
                                    <div className="mb-1 flex items-center gap-2 font-semibold text-[var(--qm-warning)]">
                                      <HelpCircle className="h-4 w-4 shrink-0" />
                                      Clarification Needed
                                    </div>
                                    <p className="mb-3 text-xs text-[var(--qm-text-secondary)]">
                                      Click any question below to copy it into
                                      your reply and customize your answer.
                                    </p>
                                    <div className="flex flex-col gap-2">
                                      {turn.clarificationQuestions.map((q) => (
                                        <button
                                          key={q}
                                          type="button"
                                          onClick={() => {
                                            setPromptInput(q);
                                            window.requestAnimationFrame(() => {
                                              promptInputRef.current?.focus();
                                            });
                                          }}
                                          className="group flex items-start justify-between gap-3 rounded-lg border border-[var(--qm-warning)]/30 bg-[var(--qm-surface-elevated)] px-3.5 py-2.5 text-left text-sm leading-snug text-[var(--qm-text)] transition-colors hover:border-[var(--qm-warning)] hover:bg-[var(--qm-surface)] cursor-pointer"
                                        >
                                          <span>{q}</span>
                                          <CornerDownLeft className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--qm-text-muted)] transition-colors group-hover:text-[var(--qm-warning)]" />
                                        </button>
                                      ))}
                                    </div>
                                  </div>
                                ) : (
                                  <>
                                    {turn.explanation ? (
                                      <StreamingMarkdown
                                        content={turn.explanation}
                                      />
                                    ) : null}

                                    {!displaySql ? null : isEditing ? (
                                      <div className="space-y-2.5 rounded-lg border border-[var(--qm-border)] bg-[var(--qm-surface)] p-3.5">
                                        <label
                                          htmlFor={`edit-sql-${turn.id}`}
                                          className="block text-xs font-medium text-[var(--qm-text-secondary)]"
                                        >
                                          Edit SQL Candidate (triggers fresh AST
                                          validation)
                                        </label>
                                        <textarea
                                          id={`edit-sql-${turn.id}`}
                                          rows={4}
                                          value={editedSqlDraft}
                                          onChange={(e) =>
                                            setEditedSqlDraft(e.target.value)
                                          }
                                          className="qm-input p-3 font-mono text-xs"
                                        />
                                        <div className="flex justify-end gap-2">
                                          <Button
                                            type="button"
                                            variant="secondary"
                                            size="sm"
                                            onClick={() =>
                                              setEditingTurnId(null)
                                            }
                                          >
                                            Cancel
                                          </Button>
                                          <Button
                                            type="button"
                                            variant="primary"
                                            size="sm"
                                            disabled={revalidating}
                                            onClick={() =>
                                              void handleRevalidateSql(turn)
                                            }
                                          >
                                            {revalidating
                                              ? "Validating..."
                                              : "Re-Validate AST Policy"}
                                          </Button>
                                        </div>
                                      </div>
                                    ) : (
                                      <div className="space-y-1.5">
                                        <SqlEditor
                                          sql={displaySql}
                                          dialectLabel={activeConnection.engine}
                                        />
                                        <div className="flex flex-wrap items-center justify-end gap-3">
                                          <button
                                            type="button"
                                            onClick={() =>
                                              sqlWs.openSqlInWorkspace(
                                                displaySql,
                                                "new_tab",
                                                {
                                                  title: turn.promptText.slice(
                                                    0,
                                                    32,
                                                  ),
                                                  connectionId:
                                                    activeConnection.id,
                                                },
                                              )
                                            }
                                            className="inline-flex items-center gap-1 text-xs font-medium text-[var(--qm-text-secondary)] hover:text-[var(--qm-accent)] cursor-pointer"
                                          >
                                            <Code2 className="h-3 w-3" />
                                            Open in New SQL Tab
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              const isDirty =
                                                sqlWs.activeTab.sql !==
                                                  sqlWs.activeTab.savedSql &&
                                                sqlWs.activeTab.sql.trim() !==
                                                  "";
                                              if (isDirty) {
                                                setSqlReplaceConfirm({
                                                  sql: displaySql,
                                                  connectionId:
                                                    activeConnection.id,
                                                });
                                              } else {
                                                sqlWs.openSqlInWorkspace(
                                                  displaySql,
                                                  "replace",
                                                  {
                                                    connectionId:
                                                      activeConnection.id,
                                                  },
                                                );
                                              }
                                            }}
                                            className="inline-flex items-center gap-1 text-xs font-medium text-[var(--qm-text-secondary)] hover:text-[var(--qm-accent)] cursor-pointer"
                                          >
                                            <Columns2 className="h-3 w-3" />
                                            Send to Active Tab
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setEditingTurnId(turn.id);
                                              setEditedSqlDraft(displaySql);
                                            }}
                                            className="inline-flex items-center gap-1 text-xs font-medium text-[var(--qm-accent)] hover:underline cursor-pointer"
                                          >
                                            <Pencil className="h-3 w-3" />
                                            Edit &amp; Re-Validate SQL
                                          </button>
                                        </div>
                                      </div>
                                    )}

                                    {gov ? (
                                      <div
                                        className={`rounded-xl border px-4 py-3 text-sm ${
                                          gov.decision === "ALLOW"
                                            ? "border-[var(--qm-success)]/40 bg-[var(--qm-success-soft)] text-[var(--qm-text)]"
                                            : gov.decision ===
                                                "ALLOW_WITH_WARNING"
                                              ? "border-[var(--qm-warning)]/40 bg-[var(--qm-warning-soft)] text-[var(--qm-text)]"
                                              : "border-[var(--qm-error)]/40 bg-[var(--qm-error-soft)] text-[var(--qm-error)]"
                                        }`}
                                      >
                                        <div className="flex flex-wrap items-center justify-between gap-3">
                                          <div className="min-w-0 space-y-1.5">
                                            <div className="flex flex-wrap items-center gap-2 font-semibold">
                                              {gov.valid ? (
                                                <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--qm-success)]" />
                                              ) : (
                                                <ShieldAlert className="h-4 w-4 shrink-0 text-[var(--qm-error)]" />
                                              )}
                                              <span>
                                                Policy: {gov.decision} ·{" "}
                                                {gov.operationType}
                                              </span>
                                              {gov.astHash ? (
                                                <span
                                                  title={`Full AST hash: ${gov.astHash}`}
                                                  className="rounded border border-[var(--qm-border)] bg-[var(--qm-surface-elevated)] px-2 py-0.5 font-mono text-xs font-normal text-[var(--qm-text-secondary)]"
                                                >
                                                  AST {gov.astHash.slice(0, 10)}
                                                </span>
                                              ) : null}
                                              {gov.operationType === "SELECT" &&
                                              gov.appliedSelectRowCap > 0 ? (
                                                <span className="rounded border border-[var(--qm-border)] bg-[var(--qm-surface-elevated)] px-2 py-0.5 font-mono text-xs font-normal text-[var(--qm-text-secondary)]">
                                                  Cap: {gov.appliedSelectRowCap}{" "}
                                                  rows
                                                </span>
                                              ) : null}
                                            </div>
                                            {gov.summary ? (
                                              <p className="text-xs leading-relaxed text-[var(--qm-text-secondary)]">
                                                {gov.summary}
                                              </p>
                                            ) : null}
                                            {gov.warnings.length > 0 ? (
                                              <ul className="list-disc space-y-0.5 pl-5 text-xs text-[var(--qm-text-secondary)]">
                                                {gov.warnings.map((w) => (
                                                  <li key={w}>{w}</li>
                                                ))}
                                              </ul>
                                            ) : null}
                                          </div>

                                          {gov.valid ? (
                                            incognitoMode ? (
                                              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-[var(--qm-border)] bg-[var(--qm-surface-elevated)] px-3 py-2 text-xs font-medium text-[var(--qm-text-secondary)]">
                                                <Lock className="h-3.5 w-3.5" />
                                                Execution disabled in Incognito
                                              </span>
                                            ) : (
                                              <Button
                                                type="button"
                                                variant="primary"
                                                size="md"
                                                disabled={
                                                  executingTurnId === turn.id ||
                                                  isEditing
                                                }
                                                onClick={() => {
                                                  if (
                                                    gov.operationType ===
                                                    "SELECT"
                                                  ) {
                                                    void runApprovedQuery(
                                                      turn,
                                                      displaySql,
                                                    );
                                                  } else {
                                                    setConfirmWriteTurn({
                                                      turn,
                                                      sql: displaySql,
                                                      gov,
                                                    });
                                                  }
                                                }}
                                                className="shrink-0"
                                              >
                                                {executingTurnId === turn.id ? (
                                                  <>
                                                    <Loader2 className="h-4 w-4 animate-spin" />
                                                    Executing...
                                                  </>
                                                ) : (
                                                  <>
                                                    <Play className="h-4 w-4" />
                                                    Approve &amp; Run
                                                  </>
                                                )}
                                              </Button>
                                            )
                                          ) : null}
                                        </div>
                                      </div>
                                    ) : null}

                                    {executionTimelines[turn.id]?.length ? (
                                      <AiActivityTimeline
                                        events={executionTimelines[turn.id]}
                                        isActive={executingTurnId === turn.id}
                                        defaultExpanded={
                                          executingTurnId === turn.id
                                            ? true
                                            : false
                                        }
                                      />
                                    ) : null}

                                    {executingTurnId === turn.id ? (
                                      <div
                                        role="status"
                                        aria-busy="true"
                                        className="space-y-2 rounded-lg border border-[var(--qm-border)] bg-[var(--qm-surface)] p-4"
                                      >
                                        <span className="sr-only">
                                          Executing approved SQL...
                                        </span>
                                        <Skeleton className="h-4 w-44" />
                                        <Skeleton className="h-8 w-full" />
                                      </div>
                                    ) : null}

                                    {exec ? (
                                      <div className="overflow-hidden rounded-lg border border-[var(--qm-border)] bg-[var(--qm-surface)] shadow-[var(--qm-shadow-sm)]">
                                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--qm-border)] bg-[var(--qm-bg-secondary)] px-3.5 py-2 text-xs">
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setCollapsedResults((prev) => ({
                                                ...prev,
                                                [turn.id]: !isResultsCollapsed,
                                              }))
                                            }
                                            className="inline-flex items-center gap-1.5 font-semibold cursor-pointer"
                                          >
                                            {isResultsCollapsed ? (
                                              <ChevronRight className="h-3.5 w-3.5 text-[var(--qm-text-muted)]" />
                                            ) : (
                                              <ChevronDown className="h-3.5 w-3.5 text-[var(--qm-text-muted)]" />
                                            )}
                                            <span
                                              className={
                                                exec.outcome === "SUCCEEDED"
                                                  ? "text-[var(--qm-success)]"
                                                  : "text-[var(--qm-error)]"
                                              }
                                            >
                                              {exec.outcome}
                                            </span>
                                            <span className="font-normal text-[var(--qm-text-secondary)]">
                                              · {exec.rowCount} row
                                              {exec.rowCount === 1
                                                ? ""
                                                : "s"} · {exec.durationMs}ms
                                              {exec.truncated
                                                ? " (capped)"
                                                : ""}
                                            </span>
                                          </button>

                                          {exec.outcome === "SUCCEEDED" &&
                                          page ? (
                                            <div className="flex items-center gap-1.5">
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  void handleExportResults(
                                                    exec.executionId,
                                                    "csv",
                                                  )
                                                }
                                                className="inline-flex items-center gap-1 rounded border border-[var(--qm-border)] bg-[var(--qm-surface-elevated)] px-2 py-0.5 text-xs text-[var(--qm-text)] hover:border-[var(--qm-border-strong)] cursor-pointer"
                                              >
                                                <Download className="h-3 w-3" />
                                                CSV
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  void handleExportResults(
                                                    exec.executionId,
                                                    "json",
                                                  )
                                                }
                                                className="inline-flex items-center gap-1 rounded border border-[var(--qm-border)] bg-[var(--qm-surface-elevated)] px-2 py-0.5 text-xs text-[var(--qm-text)] hover:border-[var(--qm-border-strong)] cursor-pointer"
                                              >
                                                <Download className="h-3 w-3" />
                                                JSON
                                              </button>
                                            </div>
                                          ) : null}
                                        </div>

                                        {!isResultsCollapsed ? (
                                          <div className="space-y-3 p-3.5">
                                            {exec.sanitizedError ? (
                                              <p className="rounded-lg border border-[var(--qm-error)]/30 bg-[var(--qm-error-soft)] p-2.5 text-xs text-[var(--qm-error)]">
                                                {exec.sanitizedError}
                                              </p>
                                            ) : null}

                                            {page ? (
                                              <>
                                                <div className="flex gap-2">
                                                  <div className="relative flex-1">
                                                    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--qm-text-muted)]" />
                                                    <input
                                                      type="text"
                                                      placeholder="Filter buffered rows..."
                                                      value={filterVal}
                                                      onChange={(e) =>
                                                        setResultFilters(
                                                          (prev) => ({
                                                            ...prev,
                                                            [turn.id]:
                                                              e.target.value,
                                                          }),
                                                        )
                                                      }
                                                      className="qm-input py-1 pl-8 pr-2.5 text-xs"
                                                    />
                                                  </div>
                                                  <Button
                                                    type="button"
                                                    variant="secondary"
                                                    size="sm"
                                                    disabled={isPageLoading}
                                                    onClick={() =>
                                                      void handleFetchResultPage(
                                                        turn.id,
                                                        exec.executionId,
                                                        {
                                                          page: 0,
                                                          filter: filterVal,
                                                        },
                                                      )
                                                    }
                                                  >
                                                    Filter
                                                  </Button>
                                                </div>

                                                <div className="max-h-72 overflow-auto rounded-md border border-[var(--qm-border)]">
                                                  <table className="w-full text-left text-xs">
                                                    <thead className="sticky top-0 bg-[var(--qm-bg-secondary)] text-[var(--qm-text-secondary)]">
                                                      <tr>
                                                        {page.columns.map(
                                                          (col) => (
                                                            <th
                                                              key={col.name}
                                                              className="whitespace-nowrap border-b border-[var(--qm-border)] px-3 py-2 font-mono text-xs font-semibold"
                                                            >
                                                              <button
                                                                type="button"
                                                                onClick={() => {
                                                                  const nextDir =
                                                                    sortState?.col ===
                                                                      col.name &&
                                                                    sortState.dir ===
                                                                      "asc"
                                                                      ? "desc"
                                                                      : "asc";
                                                                  setResultSorts(
                                                                    (prev) => ({
                                                                      ...prev,
                                                                      [turn.id]:
                                                                        {
                                                                          col: col.name,
                                                                          dir: nextDir,
                                                                        },
                                                                    }),
                                                                  );
                                                                  void handleFetchResultPage(
                                                                    turn.id,
                                                                    exec.executionId,
                                                                    {
                                                                      page: 0,
                                                                      sortBy:
                                                                        col.name,
                                                                      sortDir:
                                                                        nextDir,
                                                                      filter:
                                                                        filterVal,
                                                                    },
                                                                  );
                                                                }}
                                                                className="inline-flex items-center gap-1 hover:text-[var(--qm-text)] cursor-pointer"
                                                              >
                                                                {col.name}
                                                                <ArrowUpDown className="h-3 w-3 opacity-60" />
                                                              </button>
                                                            </th>
                                                          ),
                                                        )}
                                                      </tr>
                                                    </thead>
                                                    <tbody className="divide-y divide-[var(--qm-border)] bg-[var(--qm-surface-elevated)] font-mono text-xs">
                                                      {page.rows.length ===
                                                      0 ? (
                                                        <tr>
                                                          <td
                                                            colSpan={Math.max(
                                                              1,
                                                              page.columns
                                                                .length,
                                                            )}
                                                            className="px-3 py-5 text-center text-[var(--qm-text-secondary)]"
                                                          >
                                                            No matching rows in
                                                            buffered result.
                                                          </td>
                                                        </tr>
                                                      ) : (
                                                        page.rows.map(
                                                          (row, rIdx) => (
                                                            <tr
                                                              key={rIdx}
                                                              className="hover:bg-[var(--qm-accent-soft)]/50"
                                                            >
                                                              {row.map(
                                                                (
                                                                  cell,
                                                                  cIdx,
                                                                ) => (
                                                                  <td
                                                                    key={cIdx}
                                                                    className="whitespace-nowrap px-3 py-1.5 text-[var(--qm-text)]"
                                                                  >
                                                                    {cell ===
                                                                    null ? (
                                                                      <span className="italic text-[var(--qm-text-muted)]">
                                                                        NULL
                                                                      </span>
                                                                    ) : (
                                                                      String(
                                                                        cell,
                                                                      )
                                                                    )}
                                                                  </td>
                                                                ),
                                                              )}
                                                            </tr>
                                                          ),
                                                        )
                                                      )}
                                                    </tbody>
                                                  </table>
                                                </div>

                                                <div className="flex items-center justify-between text-xs text-[var(--qm-text-secondary)]">
                                                  <span>
                                                    Page {page.page + 1} ·
                                                    Showing {page.rows.length}{" "}
                                                    of {page.filteredRows}{" "}
                                                    buffered rows
                                                  </span>
                                                  <div className="flex gap-1.5">
                                                    <Button
                                                      type="button"
                                                      variant="ghost"
                                                      size="sm"
                                                      disabled={
                                                        page.page === 0 ||
                                                        isPageLoading
                                                      }
                                                      onClick={() =>
                                                        void handleFetchResultPage(
                                                          turn.id,
                                                          exec.executionId,
                                                          {
                                                            page: page.page - 1,
                                                            filter: filterVal,
                                                            sortBy:
                                                              sortState?.col,
                                                            sortDir:
                                                              sortState?.dir,
                                                          },
                                                        )
                                                      }
                                                    >
                                                      Prev
                                                    </Button>
                                                    <Button
                                                      type="button"
                                                      variant="ghost"
                                                      size="sm"
                                                      disabled={
                                                        (page.page + 1) *
                                                          page.pageSize >=
                                                          page.filteredRows ||
                                                        isPageLoading
                                                      }
                                                      onClick={() =>
                                                        void handleFetchResultPage(
                                                          turn.id,
                                                          exec.executionId,
                                                          {
                                                            page: page.page + 1,
                                                            filter: filterVal,
                                                            sortBy:
                                                              sortState?.col,
                                                            sortDir:
                                                              sortState?.dir,
                                                          },
                                                        )
                                                      }
                                                    >
                                                      Next
                                                    </Button>
                                                  </div>
                                                </div>
                                              </>
                                            ) : null}
                                          </div>
                                        ) : null}
                                      </div>
                                    ) : null}
                                  </>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}

                      {streamingDraft ? (
                        <div className="space-y-4">
                          <div className="flex justify-end">
                            <div className="max-w-[82%] rounded-2xl border border-[var(--qm-border)] bg-[var(--qm-surface-elevated)] px-4 py-2.5 text-sm leading-relaxed text-[var(--qm-text)] shadow-[var(--qm-shadow-sm)]">
                              {streamingDraft.prompt}
                            </div>
                          </div>

                          <div className="flex items-start gap-3">
                            <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[var(--qm-border)] bg-[var(--qm-bg-secondary)]">
                              <Sparkles className="h-3.5 w-3.5 text-[var(--qm-accent)]" />
                            </div>
                            <div
                              role="status"
                              aria-busy={streamingDraft.status === "streaming"}
                              className="min-w-0 flex-1 space-y-3"
                            >
                              <AiActivityTimeline
                                events={streamingDraft.events}
                                isActive={streamingDraft.status === "streaming"}
                                defaultExpanded={true}
                              />

                              {streamingDraft.explanation ||
                              streamingDraft.clarification ? (
                                <div className="rounded-lg border border-[var(--qm-border)] bg-[var(--qm-surface)] p-3.5">
                                  <StreamingMarkdown
                                    content={
                                      streamingDraft.explanation ||
                                      streamingDraft.clarification
                                    }
                                    isStreaming={
                                      streamingDraft.status === "streaming"
                                    }
                                  />
                                </div>
                              ) : null}

                              {streamingDraft.sql ? (
                                <SqlEditor
                                  sql={streamingDraft.sql}
                                  dialectLabel={activeConnection.engine}
                                />
                              ) : null}

                              {streamingDraft.status === "streaming" &&
                              !streamingDraft.sql &&
                              !streamingDraft.explanation &&
                              !streamingDraft.clarification ? (
                                <div className="flex items-center gap-2 rounded-lg border border-[var(--qm-border)] bg-[var(--qm-surface)] px-3.5 py-2.5 text-xs text-[var(--qm-text-secondary)]">
                                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--qm-accent)]" />
                                  <span>Waiting for first response token…</span>
                                </div>
                              ) : null}

                              {streamingDraft.status === "failed" ||
                              streamingDraft.status === "cancelled" ? (
                                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--qm-border)] bg-[var(--qm-surface)] px-3.5 py-2.5 text-xs">
                                  <span
                                    className={
                                      streamingDraft.status === "failed"
                                        ? "text-[var(--qm-error)]"
                                        : "text-[var(--qm-text-secondary)]"
                                    }
                                  >
                                    {streamingDraft.error ||
                                      (streamingDraft.status === "cancelled"
                                        ? "Generation cancelled."
                                        : "Generation failed.")}
                                  </span>
                                  <div className="flex items-center gap-2">
                                    <Button
                                      type="button"
                                      variant="secondary"
                                      size="sm"
                                      onClick={() => setStreamingDraft(null)}
                                    >
                                      Dismiss
                                    </Button>
                                    <Button
                                      type="button"
                                      variant="primary"
                                      size="sm"
                                      onClick={() =>
                                        void submitPrompt(streamingDraft.prompt)
                                      }
                                    >
                                      <RotateCcw className="h-3.5 w-3.5" />
                                      Retry
                                    </Button>
                                  </div>
                                </div>
                              ) : null}
                            </div>
                          </div>
                        </div>
                      ) : null}

                      <div ref={messagesEndRef} />
                    </motion.div>
                  </AnimatePresence>
                )}
              </div>
            </main>

            {/* Floating ChatGPT-style pill composer + circular scroll-to-bottom button */}
            {activeConnection ? (
              <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 px-4 pb-4 pt-10 sm:px-6 bg-gradient-to-t from-[var(--qm-bg)] via-[var(--qm-bg)]/85 to-transparent">
                <div className="mx-auto flex w-full max-w-3xl flex-col items-center">
                  <AnimatePresence>
                    {showScrollDown ? (
                      <motion.button
                        type="button"
                        initial={
                          prefersReducedMotion
                            ? { opacity: 1 }
                            : { opacity: 0, y: 6 }
                        }
                        animate={{ opacity: 1, y: 0 }}
                        exit={
                          prefersReducedMotion
                            ? { opacity: 0 }
                            : { opacity: 0, y: 6 }
                        }
                        transition={{ duration: 0.15 }}
                        onClick={() => scrollToBottom()}
                        aria-label="Scroll to latest message"
                        title="Scroll to bottom"
                        className="pointer-events-auto mb-2.5 flex h-9 w-9 items-center justify-center rounded-full border border-[var(--qm-border-strong)] bg-[var(--qm-surface-elevated)] text-[var(--qm-text)] shadow-[var(--qm-shadow-md)] transition-colors hover:border-[var(--qm-accent)] hover:text-[var(--qm-accent)] cursor-pointer"
                      >
                        <ArrowDown className="h-4 w-4" />
                      </motion.button>
                    ) : null}
                  </AnimatePresence>
                  <form
                    onSubmit={handleAskQuestion}
                    className="pointer-events-auto w-full"
                  >
                    <div className="flex items-end gap-2 rounded-3xl border border-[var(--qm-border-strong)] bg-[var(--qm-surface-elevated)]/95 p-2 shadow-[var(--qm-shadow-lg)] backdrop-blur-md transition-colors focus-within:border-[var(--qm-accent)]">
                      <textarea
                        ref={promptInputRef}
                        rows={1}
                        aria-label="Natural language database question"
                        value={promptInput}
                        onChange={(e) => setPromptInput(e.target.value)}
                        onKeyDown={handleComposerKeyDown}
                        placeholder={`Ask ${activeConnection.label} in plain English...`}
                        disabled={generatingTurn}
                        className="max-h-36 min-h-[40px] flex-1 resize-none bg-transparent px-3 py-2 text-sm text-[var(--qm-text)] placeholder:text-[var(--qm-text-muted)] focus:outline-none"
                      />
                      {generatingTurn ? (
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={cancelActiveGeneration}
                          aria-label="Cancel generation"
                          className="h-9 shrink-0 rounded-full px-4"
                        >
                          <Square className="h-3.5 w-3.5 fill-current" />
                          Stop
                        </Button>
                      ) : (
                        <Button
                          type="submit"
                          variant="primary"
                          size="sm"
                          disabled={!promptInput.trim()}
                          className="h-9 shrink-0 rounded-full px-4"
                        >
                          <Send className="h-3.5 w-3.5" />
                          Generate
                        </Button>
                      )}
                    </div>
                    <p className="mt-1.5 text-center text-xs text-[var(--qm-text-muted)]">
                      Only relevant schema metadata is sent to the AI provider —
                      never credentials or table rows.
                    </p>
                  </form>
                </div>
              </div>
            ) : null}
          </div>

          {/* Draggable Split Resizer */}
          {sqlWs.layoutMode === "split" ? (
            <ResizableSplitter
              orientation={
                sqlWs.dockPosition === "bottom" ? "horizontal" : "vertical"
              }
              ariaLabel="Resize AI Chat and SQL Workspace panels"
              onDelta={(deltaPx) => {
                const el = splitContainerRef.current;
                if (!el) return;
                const size =
                  sqlWs.dockPosition === "bottom"
                    ? el.clientHeight
                    : el.clientWidth;
                if (size <= 0) return;
                const next = Math.min(
                  80,
                  Math.max(20, sqlWs.splitRatio + (deltaPx / size) * 100),
                );
                sqlWs.setSplitRatio(next);
              }}
              onReset={sqlWs.resetSplitRatio}
              onDragStateChange={setIsDraggingSplit}
            />
          ) : null}

          {/* Independent Dockable SQL Workspace Pane — smoothly collapsed via flex/opacity to preserve tabs, edits & results */}
          <div
            aria-hidden={sqlWs.layoutMode === "chat" || undefined}
            className={`flex min-h-0 min-w-0 flex-col overflow-hidden border-[var(--qm-border)] motion-reduce:transition-none ${
              isDraggingSplit
                ? ""
                : "transition-[flex-basis,flex-grow,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
            } ${sqlWs.layoutMode === "chat" ? "pointer-events-none opacity-0" : "opacity-100"}`}
            style={{
              flex:
                sqlWs.layoutMode === "chat"
                  ? "0 0 0%"
                  : sqlWs.layoutMode === "split"
                    ? `1 1 ${100 - sqlWs.splitRatio}%`
                    : "1 1 100%",
            }}
          >
            <Suspense
              fallback={
                <div className="flex h-full flex-col gap-3 p-4">
                  <Skeleton className="h-8 w-full" />
                  <Skeleton className="h-48 w-full" />
                  <Skeleton className="flex-1 w-full" />
                </div>
              }
            >
              <SqlWorkspacePanel
                workspaceId={workspaceId}
                connections={connections}
                defaultConnection={activeConnection}
                schema={schema}
                getIdToken={getIdToken}
                tabs={sqlWs.tabs}
                activeTab={sqlWs.activeTab}
                activeTabId={sqlWs.activeTabId}
                history={sqlWs.history}
                dockPosition={sqlWs.dockPosition}
                isMaximized={sqlWs.layoutMode === "sql"}
                editorResultsRatio={sqlWs.editorResultsRatio}
                drawerCollapsed={sqlWs.drawerCollapsed}
                onSelectTab={sqlWs.setActiveTabId}
                onCreateTab={sqlWs.createTab}
                onCloseTab={sqlWs.closeTab}
                onRenameTab={sqlWs.renameTab}
                onUpdateTabSql={sqlWs.updateTabSql}
                onUpdateTabConnection={sqlWs.updateTabConnection}
                onSetDrawerTab={sqlWs.setTabDrawerTab}
                onSetGovernance={sqlWs.setTabGovernance}
                onSetExecution={sqlWs.setTabExecution}
                onSetResultPage={sqlWs.setTabResultPage}
                onPushMessage={sqlWs.pushTabMessage}
                onRecordHistory={sqlWs.recordHistory}
                onToggleDockPosition={() =>
                  sqlWs.setDockPosition((prev) =>
                    prev === "right" ? "bottom" : "right",
                  )
                }
                onToggleMaximize={sqlWs.toggleMaximizeSql}
                onHidePanel={() => sqlWs.setLayoutMode("chat")}
                onChangeEditorResultsRatio={sqlWs.setEditorResultsRatio}
                onResetEditorResultsRatio={sqlWs.resetEditorResultsRatio}
                onToggleDrawerCollapsed={() =>
                  sqlWs.setDrawerCollapsed((prev) => !prev)
                }
                onSaveQueryToLibrary={(tab) => {
                  const conn = connections.find((c) => c.id === tab.connectionId) ?? activeConnection;
                  void (async () => {
                    try {
                      const token = await getIdToken();
                      await createSavedQueryApi(token, {
                        name: tab.title,
                        sql: tab.sql,
                        workspaceId,
                        engine: conn?.engine ?? "POSTGRESQL",
                      });
                      setBannerSuccess(`Saved "${tab.title}" to Saved Queries.`);
                    } catch (err) {
                      setBannerError(
                        err instanceof Error ? err.message : "Failed to save query.",
                      );
                    }
                  })();
                }}
                onAskAiAboutSql={(prompt) => {
                  if (sqlWs.layoutMode === "sql") {
                    sqlWs.setLayoutMode("split");
                  }
                  setPromptInput(prompt);
                  window.requestAnimationFrame(() =>
                    promptInputRef.current?.focus(),
                  );
                }}
              />
            </Suspense>
          </div>
        </div>
      </div>

      {/* Confirm Replacing Unsaved SQL in Active Tab */}
      <Dialog
        open={sqlReplaceConfirm !== null}
        onOpenChange={(open) => {
          if (!open) setSqlReplaceConfirm(null);
        }}
      >
        <DialogContent
          title="Unsaved SQL in Active Tab"
          description={`"${sqlWs.activeTab.title}" has unsaved edits. Would you like to open the AI SQL in a new tab, append it, or replace your current edits?`}
        >
          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setSqlReplaceConfirm(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                if (sqlReplaceConfirm) {
                  sqlWs.openSqlInWorkspace(sqlReplaceConfirm.sql, "append", {
                    connectionId: sqlReplaceConfirm.connectionId,
                  });
                }
                setSqlReplaceConfirm(null);
              }}
            >
              Append
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => {
                if (sqlReplaceConfirm) {
                  sqlWs.openSqlInWorkspace(sqlReplaceConfirm.sql, "new_tab", {
                    connectionId: sqlReplaceConfirm.connectionId,
                  });
                }
                setSqlReplaceConfirm(null);
              }}
            >
              New Tab (Safe)
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              onClick={() => {
                if (sqlReplaceConfirm) {
                  sqlWs.openSqlInWorkspace(sqlReplaceConfirm.sql, "replace", {
                    connectionId: sqlReplaceConfirm.connectionId,
                  });
                }
                setSqlReplaceConfirm(null);
              }}
            >
              Replace
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Global Command Palette (Ctrl+K / Cmd+K) */}
      <CommandPalette
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        connections={connections}
        onSelectConnection={selectConnection}
        onNewChat={activeConnection ? handleNewChat : undefined}
        onToggleSidebar={() => toggleDesktopSidebar(!desktopSidebarOpen)}
        onFocusPrompt={activeConnection ? handleFocusPrompt : undefined}
        onRunMacro={handleRunMacro}
      />

      {/* Create / Edit Connection Dialog */}
      <Dialog
        open={connDialogOpen}
        onOpenChange={(open) => {
          setConnDialogOpen(open);
          if (!open) setEditingConn(null);
        }}
      >
        <DialogContent
          title={
            editingConn
              ? `Edit Connection: ${editingConn.label}`
              : "Add Database Connection"
          }
          description={
            editingConn
              ? "Update discrete connection settings. Leave password blank to keep the existing encrypted secret."
              : "Structured discrete connection fields only. Passwords are encrypted with workspace-bound AES-256-GCM AAD."
          }
        >
          <form onSubmit={handleSaveConnection} className="flex min-h-[540px] flex-col justify-between gap-3.5">
            <div className="space-y-3.5">
            {connFormError ? (
              <div
                role="alert"
                className="rounded-lg border border-[var(--qm-error)]/30 bg-[var(--qm-error-soft)] p-2.5 text-xs text-[var(--qm-error)]"
              >
                {connFormError}
              </div>
            ) : null}

            {probeMessage ? (
              <div className="rounded-lg border border-[var(--qm-success)]/35 bg-[var(--qm-success-soft)] p-2.5 text-xs text-[var(--qm-success)]">
                {probeMessage.message} ({probeMessage.latencyMs}ms)
              </div>
            ) : null}

            <div className="space-y-3">
              <div>
                <span className="mb-1.5 block text-xs font-medium text-[var(--qm-text-secondary)]">
                  Database engine
                </span>
                <div
                  role="radiogroup"
                  aria-label="Database engine"
                  className="grid grid-cols-2 gap-1.5 rounded-full border border-[var(--qm-border)] bg-[var(--qm-bg-secondary)] p-1"
                >
                  {(
                    [
                      { value: "POSTGRESQL", label: "PostgreSQL" },
                      { value: "ORACLE", label: "Oracle" },
                    ] as const
                  ).map((opt) => {
                    const selected = connEngine === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        disabled={Boolean(editingConn)}
                        onClick={() => {
                          setConnEngine(opt.value);
                          setConnPort(opt.value === "ORACLE" ? "1521" : "5432");
                          setConnectionVerified(false);
                          setProbeMessage(null);
                        }}
                        className={`flex items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 ${
                          selected
                            ? "bg-[var(--qm-surface-elevated)] text-[var(--qm-text)] shadow-sm ring-1 ring-[var(--qm-border)]"
                            : "text-[var(--qm-text-secondary)] hover:text-[var(--qm-text)]"
                        }`}
                      >
                        <span
                          className={`h-2 w-2 rounded-full border ${
                            selected
                              ? "border-[var(--qm-accent)] bg-[var(--qm-accent)]"
                              : "border-[var(--qm-text-muted)]/60"
                          }`}
                        />
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label
                  htmlFor="conn-label"
                  className="mb-1 block text-xs font-medium text-[var(--qm-text-secondary)]"
                >
                  Connection label
                </label>
                <input
                  id="conn-label"
                  type="text"
                  value={connLabel}
                  onChange={(e) => setConnLabel(e.target.value)}
                  placeholder="Analytics DB"
                  className="qm-input px-3 py-1.5"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <label
                  htmlFor="conn-host"
                  className="mb-1 block text-xs font-medium text-[var(--qm-text-secondary)]"
                >
                  Host
                </label>
                <input
                  id="conn-host"
                  type="text"
                  value={connHost}
                  onChange={(e) => {
                    setConnHost(e.target.value);
                    setConnectionVerified(false);
                    setProbeMessage(null);
                  }}
                  placeholder={hostedWeb ? "db.company.com (remote host)" : "db.company.com or 10.x.x.x"}
                  className="qm-input px-3 py-1.5"
                />
              </div>
              <div>
                <label
                  htmlFor="conn-port"
                  className="mb-1 block text-xs font-medium text-[var(--qm-text-secondary)]"
                >
                  Port
                </label>
                <input
                  id="conn-port"
                  type="number"
                  value={connPort}
                  onChange={(e) => {
                    setConnPort(e.target.value);
                    setConnectionVerified(false);
                    setProbeMessage(null);
                  }}
                  className="qm-input px-3 py-1.5"
                />
              </div>
            </div>

            {hostedWeb && (isLoopbackHost(connHost) || isPrivateLanHost(connHost)) ? (
              <div
                role="note"
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--qm-warning)]/40 bg-[var(--qm-warning-soft)] px-3 py-2 text-xs text-[var(--qm-text)]"
              >
                <span>
                  The cloud web app connects to remote/cloud databases (Neon, Supabase, RDS, Oracle Cloud).
                  For <span className="font-mono">{connHost.trim()}</span>, use the QueryMind AI Desktop App.
                </span>
                <Link
                  to="/downloads"
                  className="inline-flex shrink-0 items-center gap-1 font-medium text-[var(--qm-accent)] underline underline-offset-2"
                >
                  <Download className="h-3 w-3" />
                  Download Desktop App
                </Link>
              </div>
            ) : null}

            {connEngine === "ORACLE" ? (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="mb-1.5 block text-xs font-medium text-[var(--qm-text-secondary)]">
                    Oracle Target Type
                  </span>
                  <div
                    role="radiogroup"
                    aria-label="Oracle Target Type"
                    className="grid grid-cols-2 gap-1.5 rounded-full border border-[var(--qm-border)] bg-[var(--qm-bg-secondary)] p-1"
                  >
                    {(
                      [
                        { value: "SERVICE_NAME", label: "Service" },
                        { value: "SID", label: "SID" },
                      ] as const
                    ).map((opt) => {
                      const selected = connOracleMode === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          onClick={() => {
                            setConnOracleMode(opt.value);
                            setConnectionVerified(false);
                            setProbeMessage(null);
                          }}
                          className={`flex items-center justify-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                            selected
                              ? "bg-[var(--qm-surface-elevated)] text-[var(--qm-text)] shadow-sm ring-1 ring-[var(--qm-border)]"
                              : "text-[var(--qm-text-secondary)] hover:text-[var(--qm-text)]"
                          }`}
                        >
                          <span
                            className={`h-2 w-2 rounded-full border ${
                              selected
                                ? "border-[var(--qm-accent)] bg-[var(--qm-accent)]"
                                : "border-[var(--qm-text-muted)]/60"
                            }`}
                          />
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div>
                  <label htmlFor="conn-db" className="mb-1 block text-xs font-medium text-[var(--qm-text-secondary)]">
                    {connOracleMode === "SID" ? "SID" : "Service Name"}
                  </label>
                  <input
                    id="conn-db"
                    type="text"
                    value={connDbOrService}
                    onChange={(e) => {
                      setConnDbOrService(e.target.value);
                      setConnectionVerified(false);
                      setProbeMessage(null);
                    }}
                    placeholder={connOracleMode === "SID" ? "orcl" : "FREEPDB1"}
                    className="qm-input px-3 py-1.5"
                  />
                </div>
              </div>
            ) : (
              <div>
                <label htmlFor="conn-db" className="mb-1 block text-xs font-medium text-[var(--qm-text-secondary)]">
                  Database Name
                </label>
                <input
                  id="conn-db"
                  type="text"
                  value={connDbOrService}
                  onChange={(e) => {
                    setConnDbOrService(e.target.value);
                    setConnectionVerified(false);
                    setProbeMessage(null);
                  }}
                  placeholder="analytics"
                  className="qm-input px-3 py-1.5"
                />
              </div>
            )}

            <div>
              <span className="mb-1.5 block text-xs font-medium text-[var(--qm-text-secondary)]">
                TLS / SSL Mode
              </span>
              <div
                role="radiogroup"
                aria-label="TLS / SSL Mode"
                className="grid grid-cols-3 gap-1.5 rounded-full border border-[var(--qm-border)] bg-[var(--qm-bg-secondary)] p-1"
              >
                {(
                  [
                    { value: "DISABLE", label: "Disable" },
                    { value: "REQUIRE", label: "Require" },
                    { value: "VERIFY_FULL", label: "Verify Full" },
                  ] as const
                ).map((opt) => {
                  const selected = connSslMode === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => {
                        setConnSslMode(opt.value);
                        setConnectionVerified(false);
                        setProbeMessage(null);
                      }}
                      className={`flex items-center justify-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                        selected
                          ? "bg-[var(--qm-surface-elevated)] text-[var(--qm-text)] shadow-sm ring-1 ring-[var(--qm-border)]"
                          : "text-[var(--qm-text-secondary)] hover:text-[var(--qm-text)]"
                      }`}
                    >
                      <span
                        className={`h-2 w-2 rounded-full border ${
                          selected
                            ? "border-[var(--qm-accent)] bg-[var(--qm-accent)]"
                            : "border-[var(--qm-text-muted)]/60"
                        }`}
                      />
                      {opt.label}
                    </button>
                  );
                })}
              </div>
              <p className="mt-1 min-h-4 text-xs text-[var(--qm-text-muted)]">
                {connSslMode === "DISABLE"
                  ? "Plain TCP — for local or private-LAN databases."
                  : connSslMode === "REQUIRE"
                    ? connEngine === "ORACLE"
                      ? "Encrypted TLS — typically port 2484 for Oracle TCPS."
                      : "Encrypted TLS for managed or remote PostgreSQL."
                    : "Encrypted TLS with strict certificate verification."}
              </p>

              {(() => {
                const h = connHost.trim().toLowerCase();
                const isPrivateOrLocal =
                  h === "localhost" ||
                  h === "127.0.0.1" ||
                  h.startsWith("10.") ||
                  h.startsWith("192.168.") ||
                  /^172\.(1[6-9]|2\d|3[0-1])\./.test(h);
                const isOraclePlainPortWithTls =
                  connEngine === "ORACLE" && connPort.trim() === "1521" && connSslMode !== "DISABLE";
                if (!isOraclePlainPortWithTls && !(isPrivateOrLocal && connSslMode !== "DISABLE")) {
                  return null;
                }
                return (
                  <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-[var(--qm-warning)]/40 bg-[var(--qm-warning-soft)] px-3 py-2 text-xs text-[var(--qm-text)]">
                    <span>
                      {isOraclePlainPortWithTls
                        ? "Oracle port 1521 is usually plain TCP. For local/LAN DBs, use TLS: Disable (or port 2484 for TCPS)."
                        : "Local or private-LAN databases often use plain TCP. Switch TLS to Disable if connection fails."}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setConnSslMode("DISABLE");
                        setConnectionVerified(false);
                        setProbeMessage(null);
                      }}
                      className="shrink-0 rounded-full border border-[var(--qm-warning)]/50 bg-[var(--qm-surface-elevated)] px-2.5 py-1 text-[11px] font-medium text-[var(--qm-warning)] hover:bg-[var(--qm-surface)] cursor-pointer"
                    >
                      Use Disable
                    </button>
                  </div>
                );
              })()}
            </div>

            <div>
              <label htmlFor="conn-schema" className="mb-1 block text-xs font-medium text-[var(--qm-text-secondary)]">
                Default Schema (optional)
              </label>
              <input
                id="conn-schema"
                type="text"
                value={connSchema}
                onChange={(e) => setConnSchema(e.target.value)}
                placeholder={connEngine === "ORACLE" ? "PROJECT2_USER" : "public"}
                className="qm-input px-3 py-1.5"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="conn-user"
                  className="mb-1 block text-xs font-medium text-[var(--qm-text-secondary)]"
                >
                  Username
                </label>
                <input
                  id="conn-user"
                  type="text"
                  value={connUsername}
                  onChange={(e) => {
                    setConnUsername(e.target.value);
                    setConnectionVerified(false);
                  }}
                  className="qm-input px-3 py-1.5"
                />
              </div>
              <div>
                <label
                  htmlFor="conn-pass"
                  className="mb-1 block text-xs font-medium text-[var(--qm-text-secondary)]"
                >
                  {editingConn ? "New Password (optional)" : "Password"}
                </label>
                <input
                  id="conn-pass"
                  type="password"
                  value={connPassword}
                  onChange={(e) => {
                    setConnPassword(e.target.value);
                    setConnectionVerified(false);
                  }}
                  placeholder={editingConn ? "Leave blank to keep saved" : ""}
                  className="qm-input px-3 py-1.5"
                />
              </div>
            </div>

            </div>

            <div className="space-y-2 pt-2">
            <div className="flex items-center justify-between">
              {!editingConn ? (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={connTesting || connSaving}
                  onClick={() => void handleTestAdHoc()}
                >
                  {connTesting ? "Testing..." : "Test Connection"}
                </Button>
              ) : (
                <span className="text-xs text-[var(--qm-text-muted)]">
                  Saving rotates config version &amp; evicts pool
                </span>
              )}
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setConnDialogOpen(false);
                    setEditingConn(null);
                  }}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  disabled={connSaving || (!editingConn && !connectionVerified)}
                  title={
                    !editingConn && !connectionVerified
                      ? "Test connection successfully before saving"
                      : undefined
                  }
                >
                  {connSaving
                    ? "Saving..."
                    : editingConn
                      ? "Save Changes"
                      : "Save Connection"}
                </Button>
              </div>
            </div>
            {!editingConn && !connectionVerified ? (
              <p className="min-h-4 text-right text-xs text-[var(--qm-text-muted)]">
                Run{" "}
                <span className="font-medium text-[var(--qm-text)]">
                  Test Connection
                </span>{" "}
                successfully to enable saving.
              </p>
            ) : (
              <div className="min-h-4" aria-hidden="true" />
            )}
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Read-Only Connection Preview Dialog */}
      <Dialog
        open={previewConn !== null}
        onOpenChange={(open) => {
          if (!open) setPreviewConn(null);
        }}
      >
        <DialogContent
          title={
            previewConn
              ? `Connection Details: ${previewConn.label}`
              : "Connection Details"
          }
          description="Saved connection configuration (passwords and ciphertexts are never exposed)."
        >
          {previewConn ? (
            <div className="space-y-4">
              <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 rounded-lg border border-[var(--qm-border)] bg-[var(--qm-surface)] p-4 text-xs">
                <div>
                  <dt className="text-[var(--qm-text-secondary)]">Engine</dt>
                  <dd className="mt-0.5 font-mono font-medium text-[var(--qm-accent)]">
                    {previewConn.engine}
                  </dd>
                </div>
                <div>
                  <dt className="text-[var(--qm-text-secondary)]">
                    Host : Port
                  </dt>
                  <dd className="mt-0.5 font-mono text-[var(--qm-text)] break-all">
                    {previewConn.host}:{previewConn.port}
                  </dd>
                </div>
                <div>
                  <dt className="text-[var(--qm-text-secondary)]">
                    {previewConn.engine === "ORACLE"
                      ? "Service Name / SID"
                      : "Database Name"}
                  </dt>
                  <dd className="mt-0.5 font-mono text-[var(--qm-text)]">
                    {previewConn.databaseOrService}
                    {previewConn.oracleServiceMode
                      ? ` (${previewConn.oracleServiceMode})`
                      : ""}
                  </dd>
                </div>
                <div>
                  <dt className="text-[var(--qm-text-secondary)]">
                    TLS / SSL Mode
                  </dt>
                  <dd className="mt-0.5 font-mono text-[var(--qm-text)]">
                    {previewConn.sslMode}
                  </dd>
                </div>
                <div>
                  <dt className="text-[var(--qm-text-secondary)]">Username</dt>
                  <dd className="mt-0.5 font-mono text-[var(--qm-text)]">
                    {previewConn.username}
                  </dd>
                </div>
                <div>
                  <dt className="text-[var(--qm-text-secondary)]">
                    Default Schema
                  </dt>
                  <dd className="mt-0.5 font-mono text-[var(--qm-text)]">
                    {previewConn.defaultSchema || "Default (user schema)"}
                  </dd>
                </div>
                <div>
                  <dt className="text-[var(--qm-text-secondary)]">
                    Config Version
                  </dt>
                  <dd className="mt-0.5 font-mono text-[var(--qm-success)]">
                    v{previewConn.configVersion}
                  </dd>
                </div>
                <div>
                  <dt className="text-[var(--qm-text-secondary)]">Updated</dt>
                  <dd className="mt-0.5 text-[var(--qm-text)]">
                    {new Date(previewConn.updatedAt).toLocaleString()}
                  </dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-[var(--qm-text-secondary)]">
                    Target Fingerprint (SHA-256)
                  </dt>
                  <dd className="mt-0.5 font-mono text-xs text-[var(--qm-text-secondary)] break-all">
                    {previewConn.targetFingerprint}
                  </dd>
                </div>
              </dl>

              <div className="flex items-center justify-between pt-1">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    const id = previewConn.id;
                    setPreviewConn(null);
                    void handleTestSaved(id);
                  }}
                >
                  <PlugZap className="h-3.5 w-3.5 text-[var(--qm-success)]" />
                  Test Connection
                </Button>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setPreviewConn(null)}
                  >
                    Close
                  </Button>
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={() => openEditConnectionModal(previewConn)}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit Connection
                  </Button>
                </div>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Explicit Confirmation Dialog for Write Operations */}
      <Dialog
        open={confirmWriteTurn !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmWriteTurn(null);
        }}
      >
        <DialogContent
          title={
            confirmWriteTurn
              ? `Confirm ${confirmWriteTurn.gov.operationType} Execution`
              : "Confirm Write Execution"
          }
          description="This query modifies database rows. It runs with autocommit disabled and rolls back automatically if affected rows exceed the safety limit."
        >
          {confirmWriteTurn ? (
            <div className="space-y-4">
              <pre className="max-h-48 overflow-auto rounded-lg border border-[var(--qm-warning)]/35 bg-[var(--qm-code-bg)] p-3 font-mono text-xs text-[var(--qm-text)]">
                {confirmWriteTurn.sql}
              </pre>
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setConfirmWriteTurn(null)}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() =>
                    void runApprovedQuery(
                      confirmWriteTurn.turn,
                      confirmWriteTurn.sql,
                    )
                  }
                >
                  <Play className="h-3.5 w-3.5" />
                  Approve &amp; Execute Write
                </Button>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Rename Chat Dialog */}
      <Dialog
        open={renamingSession !== null}
        onOpenChange={(open) => {
          if (!open) setRenamingSession(null);
        }}
      >
        <DialogContent
          title="Rename Chat"
          description="Give this conversation a clear, memorable title."
        >
          <form onSubmit={handleConfirmRenameSession} className="space-y-4">
            <div>
              <label
                htmlFor="rename-chat-input"
                className="mb-1.5 block text-xs font-medium text-[var(--qm-text-secondary)]"
              >
                Chat name
              </label>
              <input
                id="rename-chat-input"
                type="text"
                maxLength={160}
                autoFocus
                value={renameDraft}
                onChange={(e) => setRenameDraft(e.target.value)}
                placeholder="e.g. Active users report"
                className="qm-input px-3 py-2"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setRenamingSession(null)}
                disabled={renameSaving}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                disabled={renameSaving || !renameDraft.trim()}
              >
                {renameSaving ? "Saving..." : "Save Name"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Chat Confirmation Dialog */}
      <Dialog
        open={deletingSession !== null}
        onOpenChange={(open) => {
          if (!open) setDeletingSession(null);
        }}
      >
        <DialogContent
          title="Delete Chat"
          description={
            deletingSession
              ? `Permanently delete "${deletingSession.title}" and its conversation turns? Audit logs remain retained.`
              : ""
          }
        >
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setDeletingSession(null)}
              disabled={deleteSessionBusy}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              disabled={deleteSessionBusy}
              onClick={() => void handleConfirmDeleteSession()}
            >
              {deleteSessionBusy ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Deleting...
                </>
              ) : (
                "Delete Chat"
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* AI Provider Not Configured Dialog */}
      <Dialog
        open={aiUnconfiguredMessage !== null}
        onOpenChange={(open) => {
          if (!open) setAiUnconfiguredMessage(null);
        }}
      >
        <DialogContent
          title="No AI Provider Configured"
          description="Set up QueryMind API, Bring Your Own Key (BYOK), or a local AI endpoint before generating SQL."
        >
          <div className="space-y-4">
            <p className="rounded-lg border border-[var(--qm-warning)]/35 bg-[var(--qm-warning)]/10 px-3 py-2 text-xs text-[var(--qm-text-secondary)]">
              {aiUnconfiguredMessage}
            </p>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setAiUnconfiguredMessage(null)}
              >
                Close
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => {
                  setAiUnconfiguredMessage(null);
                  setByokOpen(true);
                }}
              >
                Configure AI Provider
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Persistent Workspace API Key Vault (Phase 9) */}
      <ByokVaultDialog
        open={byokOpen}
        onOpenChange={setByokOpen}
        workspaceId={workspaceId}
        getIdToken={getIdToken}
        onKeysChanged={setByokKeys}
      />
    </div>
  );
}
