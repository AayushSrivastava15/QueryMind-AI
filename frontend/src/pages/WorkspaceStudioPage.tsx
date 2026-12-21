import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Database,
  HelpCircle,
  KeyRound,
  Loader2,
  MessageSquarePlus,
  PlugZap,
  Plus,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Table2,
  Trash2,
} from "lucide-react";
import { QueryMindLogo } from "../components/brand/QueryMindLogo";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import { Card } from "../components/ui/card";
import { Dialog, DialogContent } from "../components/ui/dialog";
import { Skeleton } from "../components/ui/skeleton";
import { SqlEditor } from "../components/visualizations/SqlEditor";
import { useAuth } from "../features/auth/AuthContext";
import {
  createConnection,
  createQuerySession,
  deleteConnection,
  fetchSchema,
  generateSqlTurn,
  getQuerySession,
  getWorkspace,
  listConnections,
  listQuerySessions,
  refreshSchema,
  testAdHocConnection,
  testSavedConnection,
  validateSql,
} from "../services/studioApi";
import type {
  ConnectionDto,
  ConnectionProbeResult,
  CreateConnectionPayload,
  DatabaseEngine,
  GeneratedQueryDto,
  OracleServiceMode,
  QuerySessionDto,
  SchemaGraph,
  SqlGovernanceResult,
  SslMode,
  WorkspaceDto,
} from "../types/api";

export function WorkspaceStudioPage() {
  const { workspaceId = "" } = useParams<{ workspaceId: string }>();
  const { getIdToken } = useAuth();

  const [workspace, setWorkspace] = useState<WorkspaceDto | null>(null);
  const [connections, setConnections] = useState<ConnectionDto[]>([]);
  const [activeConnectionId, setActiveConnectionId] = useState<string | null>(null);
  const [bootLoading, setBootLoading] = useState(true);
  const [bannerError, setBannerError] = useState<string | null>(null);

  // Schema state (Phase 4)
  const [schema, setSchema] = useState<SchemaGraph | null>(null);
  const [schemaLoading, setSchemaLoading] = useState(false);
  const [schemaError, setSchemaError] = useState<string | null>(null);
  const [expandedTables, setExpandedTables] = useState<Record<string, boolean>>({});

  // Sessions & turns state (Phase 5)
  const [sessions, setSessions] = useState<QuerySessionDto[]>([]);
  const [activeSession, setActiveSession] = useState<QuerySessionDto | null>(null);
  const [sessionsLoading, setSessionsLoading] = useState(false);
  const [promptInput, setPromptInput] = useState("");
  const [generatingTurn, setGeneratingTurn] = useState(false);

  // Inline SQL editor & deterministic re-validation state (Phase 6)
  const [editingTurnId, setEditingTurnId] = useState<string | null>(null);
  const [editedSqlDraft, setEditedSqlDraft] = useState("");
  const [revalidating, setRevalidating] = useState(false);
  const [governanceOverrides, setGovernanceOverrides] = useState<Record<string, SqlGovernanceResult>>({});
  const [sqlOverrides, setSqlOverrides] = useState<Record<string, string>>({});

  // Transient in-memory BYOK settings (never written to localStorage)
  const [byokOpen, setByokOpen] = useState(false);
  const [byokProvider, setByokProvider] = useState<"OPENAI_COMPATIBLE" | "GEMINI">("OPENAI_COMPATIBLE");
  const [byokBaseUrl, setByokBaseUrl] = useState("");
  const [byokModel, setByokModel] = useState("");
  const [byokApiKey, setByokApiKey] = useState("");

  // New connection modal state (Phase 3)
  const [connDialogOpen, setConnDialogOpen] = useState(false);
  const [connLabel, setConnLabel] = useState("");
  const [connEngine, setConnEngine] = useState<DatabaseEngine>("POSTGRESQL");
  const [connHost, setConnHost] = useState("");
  const [connPort, setConnPort] = useState("5432");
  const [connDbOrService, setConnDbOrService] = useState("");
  const [connOracleMode, setConnOracleMode] = useState<OracleServiceMode>("SERVICE_NAME");
  const [connSslMode, setConnSslMode] = useState<SslMode>("REQUIRE");
  const [connSchema, setConnSchema] = useState("");
  const [connUsername, setConnUsername] = useState("");
  const [connPassword, setConnPassword] = useState("");
  const [connFormError, setConnFormError] = useState<string | null>(null);
  const [connSaving, setConnSaving] = useState(false);
  const [connTesting, setConnTesting] = useState(false);
  const [probeMessage, setProbeMessage] = useState<ConnectionProbeResult | null>(null);

  const activeConnection = connections.find((c) => c.id === activeConnectionId) ?? null;

  useEffect(() => {
    if (!workspaceId) return;
    const controller = new AbortController();
    setBootLoading(true);
    setBannerError(null);

    void (async () => {
      try {
        const token = await getIdToken();
        const [ws, conns] = await Promise.all([
          getWorkspace(token, workspaceId, controller.signal),
          listConnections(token, workspaceId, controller.signal),
        ]);
        setWorkspace(ws);
        setConnections(conns);
        setActiveConnectionId(conns[0]?.id ?? null);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setBannerError(err instanceof Error ? err.message : "Failed to load workspace studio.");
      } finally {
        setBootLoading(false);
      }
    })();

    return () => controller.abort();
  }, [workspaceId, getIdToken]);

  const loadConnectionContext = useCallback(
    async (connectionId: string, signal?: AbortSignal) => {
      setSchema(null);
      setSchemaError(null);
      setSessions([]);
      setActiveSession(null);
      setSchemaLoading(true);
      setSessionsLoading(true);

      try {
        const token = await getIdToken();
        const loadedSessions = await listQuerySessions(token, workspaceId, connectionId, signal);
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
          setBannerError(err instanceof Error ? err.message : "Failed to load query sessions.");
        }
      } finally {
        setSessionsLoading(false);
      }

      try {
        const token = await getIdToken();
        const graph = await fetchSchema(token, workspaceId, connectionId, signal);
        setSchema(graph);
      } catch (err) {
        if (!(err instanceof DOMException && err.name === "AbortError")) {
          setSchemaError(
            err instanceof Error ? err.message : "Unable to introspect target database schema.",
          );
        }
      } finally {
        setSchemaLoading(false);
      }
    },
    [workspaceId, getIdToken],
  );

  useEffect(() => {
    if (!activeConnectionId) {
      setSchema(null);
      setSessions([]);
      setActiveSession(null);
      return;
    }
    const controller = new AbortController();
    void loadConnectionContext(activeConnectionId, controller.signal);
    return () => controller.abort();
  }, [activeConnectionId, loadConnectionContext]);

  function openNewConnectionModal() {
    setConnLabel("");
    setConnEngine("POSTGRESQL");
    setConnHost("");
    setConnPort("5432");
    setConnDbOrService("");
    setConnOracleMode("SERVICE_NAME");
    setConnSslMode("REQUIRE");
    setConnSchema("");
    setConnUsername("");
    setConnPassword("");
    setConnFormError(null);
    setProbeMessage(null);
    setConnDialogOpen(true);
  }

  function buildConnectionPayload(): CreateConnectionPayload | null {
    const portNum = Number(connPort);
    if (!connLabel.trim() || !connHost.trim() || !connDbOrService.trim() || !connUsername.trim() || !connPassword) {
      setConnFormError("Label, host, database/service, username, and password are all required.");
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
    const payload = buildConnectionPayload();
    if (!payload) return;

    setConnTesting(true);
    try {
      const token = await getIdToken();
      const result = await testAdHocConnection(token, workspaceId, payload);
      setProbeMessage(result);
    } catch (err) {
      setConnFormError(err instanceof Error ? err.message : "Connectivity test failed.");
    } finally {
      setConnTesting(false);
    }
  }

  async function handleSaveConnection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setConnFormError(null);
    const payload = buildConnectionPayload();
    if (!payload) return;

    setConnSaving(true);
    try {
      const token = await getIdToken();
      const created = await createConnection(token, workspaceId, payload);
      setConnections((prev) => [...prev, created]);
      setActiveConnectionId(created.id);
      setConnDialogOpen(false);
    } catch (err) {
      setConnFormError(err instanceof Error ? err.message : "Failed to save connection.");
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
      setBannerError(err instanceof Error ? err.message : "Connection test failed.");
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
      setBannerError(err instanceof Error ? err.message : "Failed to delete connection.");
    }
  }

  async function handleRefreshSchema() {
    if (!activeConnectionId) return;
    setSchemaLoading(true);
    setSchemaError(null);
    try {
      const token = await getIdToken();
      const refreshed = await refreshSchema(token, workspaceId, activeConnectionId);
      setSchema(refreshed);
    } catch (err) {
      setSchemaError(err instanceof Error ? err.message : "Schema refresh failed.");
    } finally {
      setSchemaLoading(false);
    }
  }

  async function handleSelectSession(sessionId: string) {
    if (!activeConnectionId) return;
    setSessionsLoading(true);
    try {
      const token = await getIdToken();
      const detail = await getQuerySession(token, workspaceId, activeConnectionId, sessionId);
      setActiveSession(detail);
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : "Unable to load session history.");
    } finally {
      setSessionsLoading(false);
    }
  }

  async function handleCreateSession() {
    if (!activeConnectionId) return;
    setBannerError(null);
    try {
      const token = await getIdToken();
      const created = await createQuerySession(token, workspaceId, activeConnectionId);
      setSessions((prev) => [created, ...prev]);
      setActiveSession(created);
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : "Unable to start new query session.");
    }
  }

  async function handleAskQuestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeConnectionId || !promptInput.trim()) return;
    setBannerError(null);
    setGeneratingTurn(true);

    try {
      const token = await getIdToken();
      let targetSession = activeSession;
      if (!targetSession) {
        targetSession = await createQuerySession(
          token,
          workspaceId,
          activeConnectionId,
          promptInput.trim().slice(0, 60),
        );
        setSessions((prev) => [targetSession!, ...prev]);
      }

      const generated = await generateSqlTurn(
        token,
        workspaceId,
        activeConnectionId,
        targetSession.id,
        {
          prompt: promptInput.trim(),
          byokApiKey: byokApiKey.trim() || undefined,
          byokProviderType: byokApiKey.trim() ? byokProvider : undefined,
          byokBaseUrl: byokApiKey.trim() && byokBaseUrl.trim() ? byokBaseUrl.trim() : undefined,
          byokModel: byokApiKey.trim() && byokModel.trim() ? byokModel.trim() : undefined,
        },
      );

      setActiveSession((prev) => {
        const base = prev ?? targetSession!;
        return {
          ...base,
          queries: [...base.queries, generated],
        };
      });
      setPromptInput("");
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : "SQL generation failed.");
    } finally {
      setGeneratingTurn(false);
    }
  }

  async function handleRevalidateSql(turn: GeneratedQueryDto) {
    if (!activeConnectionId || !editedSqlDraft.trim()) return;
    setRevalidating(true);
    setBannerError(null);
    try {
      const token = await getIdToken();
      const verdict = await validateSql(token, workspaceId, activeConnectionId, editedSqlDraft);
      setGovernanceOverrides((prev) => ({ ...prev, [turn.id]: verdict }));
      setSqlOverrides((prev) => ({
        ...prev,
        [turn.id]: verdict.canonicalSql ?? editedSqlDraft.trim(),
      }));
      setEditingTurnId(null);
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : "SQL AST validation failed.");
    } finally {
      setRevalidating(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#080B12] text-[#F5F7FF]">
      <header className="border-b border-white/10 bg-[#080B12]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Link
              to="/workspaces"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#0D1220] px-2.5 py-1.5 text-xs font-medium text-[#929CB2] transition-colors hover:text-[#F5F7FF]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Workspaces
            </Link>
            <div className="hidden sm:block">
              <QueryMindLogo />
            </div>
            {workspace ? (
              <Badge variant="default" className="text-xs">
                {workspace.name} · {byokApiKey ? "BYOK Active" : workspace.aiModePreference}
              </Badge>
            ) : (
              <Skeleton className="h-5 w-40 rounded-full" />
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <Button variant="secondary" size="sm" onClick={() => setByokOpen(true)}>
              <KeyRound className="h-3.5 w-3.5 text-[#39D5C8]" />
              {byokApiKey ? "BYOK Configured" : "AI / BYOK"}
            </Button>
            <Button variant="primary" size="sm" onClick={openNewConnectionModal}>
              <Plus className="h-3.5 w-3.5" />
              Add Connection
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {bannerError ? (
          <div
            role="alert"
            className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 p-3.5 text-xs text-red-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
            <span>{bannerError}</span>
          </div>
        ) : null}

        {probeMessage && !connDialogOpen ? (
          <div className="mb-5 flex items-center justify-between rounded-xl border border-[#39D5C8]/30 bg-[#39D5C8]/10 px-4 py-2.5 text-xs text-[#39D5C8]">
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4" />
              {probeMessage.message} ({probeMessage.latencyMs}ms · {probeMessage.serverVersion})
            </span>
            <button
              type="button"
              onClick={() => setProbeMessage(null)}
              className="text-xs underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        ) : null}

        {bootLoading ? (
          <div role="status" aria-busy="true" className="grid gap-6 lg:grid-cols-12">
            <span className="sr-only">Loading workspace studio...</span>
            <div className="space-y-4 lg:col-span-3">
              <Skeleton className="h-44 w-full rounded-xl" />
              <Skeleton className="h-48 w-full rounded-xl" />
            </div>
            <div className="lg:col-span-3">
              <Skeleton className="h-96 w-full rounded-xl" />
            </div>
            <div className="lg:col-span-6">
              <Skeleton className="h-96 w-full rounded-xl" />
            </div>
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Column 1: Connections & Connection-Isolated Sessions */}
            <div className="space-y-5 lg:col-span-3">
              <Card className="border-white/10 bg-[#0D1220] p-4">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-[#929CB2]">
                    Connections ({connections.length})
                  </h2>
                  <button
                    type="button"
                    onClick={openNewConnectionModal}
                    className="text-xs font-medium text-[#8B7CFF] hover:text-[#B8A8FF] cursor-pointer"
                  >
                    + New
                  </button>
                </div>

                {connections.length === 0 ? (
                  <p className="py-4 text-xs text-[#64748B]">
                    No database connections configured yet. Add an Oracle or PostgreSQL target to begin.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {connections.map((conn) => {
                      const selected = conn.id === activeConnectionId;
                      return (
                        <div
                          key={conn.id}
                          className={`rounded-xl border p-3 transition-colors ${
                            selected
                              ? "border-[#8B7CFF]/60 bg-[#8B7CFF]/10"
                              : "border-white/8 bg-[#080B12] hover:border-white/15"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => setActiveConnectionId(conn.id)}
                            className="w-full text-left cursor-pointer"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="truncate text-sm font-medium text-[#F5F7FF]">
                                {conn.label}
                              </span>
                              <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-[#B8A8FF]">
                                {conn.engine}
                              </span>
                            </div>
                            <p className="mt-1 truncate font-mono text-[11px] text-[#64748B]">
                              {conn.host}:{conn.port}/{conn.databaseOrService}
                            </p>
                          </button>

                          <div className="mt-2.5 flex items-center justify-end gap-2 border-t border-white/8 pt-2">
                            <button
                              type="button"
                              onClick={() => void handleTestSaved(conn.id)}
                              className="inline-flex items-center gap-1 text-[11px] text-[#39D5C8] hover:underline cursor-pointer"
                            >
                              <PlugZap className="h-3 w-3" />
                              Test
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteConnection(conn.id)}
                              aria-label={`Delete connection ${conn.label}`}
                              className="inline-flex items-center gap-1 text-[11px] text-red-300 hover:underline cursor-pointer"
                            >
                              <Trash2 className="h-3 w-3" />
                              Delete
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </Card>

              {activeConnection ? (
                <Card className="border-white/10 bg-[#0D1220] p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <h2 className="text-xs font-semibold uppercase tracking-wider text-[#929CB2]">
                      Query Sessions
                    </h2>
                    <button
                      type="button"
                      onClick={() => void handleCreateSession()}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#8B7CFF] hover:text-[#B8A8FF] cursor-pointer"
                    >
                      <MessageSquarePlus className="h-3.5 w-3.5" />
                      New
                    </button>
                  </div>

                  {sessionsLoading ? (
                    <div role="status" aria-busy="true" className="space-y-2">
                      <span className="sr-only">Loading query sessions...</span>
                      <Skeleton className="h-10 w-full rounded-lg" />
                      <Skeleton className="h-10 w-full rounded-lg" />
                    </div>
                  ) : sessions.length === 0 ? (
                    <p className="py-3 text-xs text-[#64748B]">
                      Ask a question on the right to start an isolated session for {activeConnection.label}.
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {sessions.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => void handleSelectSession(s.id)}
                          className={`w-full rounded-lg px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                            activeSession?.id === s.id
                              ? "bg-[#8B7CFF]/20 font-medium text-[#F5F7FF]"
                              : "text-[#929CB2] hover:bg-white/5 hover:text-[#F5F7FF]"
                          }`}
                        >
                          <div className="truncate">{s.title}</div>
                        </button>
                      ))}
                    </div>
                  )}
                </Card>
              ) : null}
            </div>

            {/* Column 2: Schema Intelligence Explorer (Phase 4) */}
            <div className="lg:col-span-3">
              <Card className="border-white/10 bg-[#0D1220] p-4">
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Database className="h-3.5 w-3.5 text-[#39D5C8]" />
                    <h2 className="text-xs font-semibold uppercase tracking-wider text-[#929CB2]">
                      Schema Explorer
                    </h2>
                  </div>
                  {activeConnection ? (
                    <button
                      type="button"
                      onClick={() => void handleRefreshSchema()}
                      disabled={schemaLoading}
                      aria-label="Refresh schema"
                      className="inline-flex items-center gap-1 text-xs text-[#929CB2] hover:text-[#F5F7FF] cursor-pointer"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${schemaLoading ? "animate-spin" : ""}`} />
                    </button>
                  ) : null}
                </div>

                {!activeConnection ? (
                  <p className="py-8 text-center text-xs text-[#64748B]">
                    Select a connection to inspect tables, columns, and foreign keys.
                  </p>
                ) : schemaLoading ? (
                  <div role="status" aria-busy="true" className="space-y-2.5">
                    <span className="sr-only">Introspecting database schema...</span>
                    <Skeleton className="h-8 w-full rounded-lg" />
                    <Skeleton className="h-8 w-full rounded-lg" />
                    <Skeleton className="h-8 w-full rounded-lg" />
                    <Skeleton className="h-8 w-5/6 rounded-lg" />
                  </div>
                ) : schemaError ? (
                  <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
                    {schemaError}
                  </p>
                ) : !schema || schema.tables.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[#64748B]">
                    No user tables or views discovered in this schema.
                  </p>
                ) : (
                  <div className="max-h-[540px] space-y-1.5 overflow-y-auto pr-1">
                    {schema.tables.map((tbl) => {
                      const key = `${tbl.schemaName || ""}.${tbl.tableName}`;
                      const open = Boolean(expandedTables[key]);
                      return (
                        <div key={key} className="rounded-lg border border-white/8 bg-[#080B12]">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedTables((prev) => ({ ...prev, [key]: !open }))
                            }
                            className="flex w-full items-center justify-between px-2.5 py-2 text-left text-xs font-medium text-[#F5F7FF] cursor-pointer"
                          >
                            <span className="inline-flex items-center gap-1.5 truncate">
                              {open ? (
                                <ChevronDown className="h-3.5 w-3.5 text-[#64748B]" />
                              ) : (
                                <ChevronRight className="h-3.5 w-3.5 text-[#64748B]" />
                              )}
                              <Table2 className="h-3.5 w-3.5 text-[#8B7CFF]" />
                              <span className="truncate">{tbl.tableName}</span>
                            </span>
                            <span className="font-mono text-[10px] text-[#64748B]">
                              {tbl.columns.length}c
                            </span>
                          </button>

                          {open ? (
                            <div className="border-t border-white/8 px-3 py-2 space-y-1">
                              {tbl.columns.map((col) => (
                                <div
                                  key={col.name}
                                  className="flex items-center justify-between gap-2 font-mono text-[11px]"
                                >
                                  <span className="truncate text-[#CBD5E1]">
                                    {col.name}
                                    {col.primaryKey ? (
                                      <span className="ml-1 text-[10px] text-[#39D5C8]">PK</span>
                                    ) : null}
                                  </span>
                                  <span className="shrink-0 text-[10px] text-[#64748B]">
                                    {col.dataType}
                                  </span>
                                </div>
                              ))}
                            </div>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                )}
              </Card>
            </div>

            {/* Column 3: NL-to-SQL & Deterministic AST Governance Studio (Phase 5 & 6) */}
            <div className="lg:col-span-6">
              <Card className="flex min-h-[560px] flex-col justify-between border-white/10 bg-[#0D1220] p-5">
                {!activeConnection ? (
                  <div className="my-auto py-16 text-center">
                    <Sparkles className="mx-auto mb-3 h-8 w-8 text-[#8B7CFF]" />
                    <h2 className="text-base font-semibold text-[#F5F7FF]">
                      Connect an Oracle or PostgreSQL Database
                    </h2>
                    <p className="mx-auto mt-1.5 max-w-md text-xs text-[#929CB2]">
                      Add a connection to introspect schema metadata, generate dialect-accurate SQL,
                      and verify every query through deterministic AST governance.
                    </p>
                    <Button
                      variant="primary"
                      size="sm"
                      className="mt-5"
                      onClick={openNewConnectionModal}
                    >
                      <Plus className="h-4 w-4" />
                      Add Database Connection
                    </Button>
                  </div>
                ) : (
                  <>
                    <div>
                      <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
                        <div>
                          <h2 className="text-sm font-semibold text-[#F5F7FF]">
                            {activeSession?.title || `${activeConnection.label} Query Studio`}
                          </h2>
                          <p className="text-[11px] text-[#929CB2]">
                            Privacy notice: Only relevant schema metadata (never DB credentials or table rows) is sent to the AI provider.
                          </p>
                        </div>
                        <Badge variant="default" className="font-mono text-[10px]">
                          {activeConnection.engine}
                        </Badge>
                      </div>

                      <div className="max-h-[420px] space-y-5 overflow-y-auto pr-1">
                        {(!activeSession || activeSession.queries.length === 0) && !generatingTurn ? (
                          <div className="rounded-xl border border-dashed border-white/10 bg-[#080B12] p-8 text-center text-xs text-[#929CB2]">
                            Ask a natural-language question below (for example:{" "}
                            <span className="text-[#F5F7FF]">
                              &ldquo;Show top 10 customers by total order amount&rdquo;
                            </span>
                            ). Every generated candidate is parsed and policy-checked before review.
                          </div>
                        ) : null}

                        {activeSession?.queries.map((turn) => {
                          const gov = governanceOverrides[turn.id] ?? turn.governance;
                          const displaySql = sqlOverrides[turn.id] ?? turn.candidateSql ?? "";
                          const isEditing = editingTurnId === turn.id;

                          return (
                            <div
                              key={turn.id}
                              className="space-y-3 rounded-xl border border-white/10 bg-[#080B12] p-4"
                            >
                              <p className="text-xs font-medium text-[#B8A8FF]">
                                Q: {turn.promptText}
                              </p>

                              {turn.needsClarification ? (
                                <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-100">
                                  <div className="mb-1.5 flex items-center gap-1.5 font-semibold text-amber-300">
                                    <HelpCircle className="h-3.5 w-3.5" />
                                    Clarification Needed
                                  </div>
                                  <ul className="list-disc space-y-1 pl-4">
                                    {turn.clarificationQuestions.map((q) => (
                                      <li key={q}>{q}</li>
                                    ))}
                                  </ul>
                                </div>
                              ) : (
                                <>
                                  {turn.explanation ? (
                                    <p className="text-xs leading-relaxed text-[#929CB2]">
                                      {turn.explanation}
                                    </p>
                                  ) : null}

                                  {isEditing ? (
                                    <div className="space-y-2">
                                      <label
                                        htmlFor={`edit-sql-${turn.id}`}
                                        className="block text-[11px] font-medium text-[#CBD5E1]"
                                      >
                                        Edit SQL Candidate (triggers fresh C11/C12 AST validation)
                                      </label>
                                      <textarea
                                        id={`edit-sql-${turn.id}`}
                                        rows={4}
                                        value={editedSqlDraft}
                                        onChange={(e) => setEditedSqlDraft(e.target.value)}
                                        className="w-full rounded-lg border border-white/15 bg-[#0D1220] p-2.5 font-mono text-xs text-[#F5F7FF] focus:border-[#8B7CFF] focus:outline-none"
                                      />
                                      <div className="flex justify-end gap-2">
                                        <Button
                                          type="button"
                                          variant="secondary"
                                          size="sm"
                                          onClick={() => setEditingTurnId(null)}
                                        >
                                          Cancel
                                        </Button>
                                        <Button
                                          type="button"
                                          variant="primary"
                                          size="sm"
                                          disabled={revalidating}
                                          onClick={() => void handleRevalidateSql(turn)}
                                        >
                                          {revalidating ? "Validating..." : "Re-Validate AST Policy"}
                                        </Button>
                                      </div>
                                    </div>
                                  ) : (
                                    <div>
                                      <SqlEditor
                                        sql={displaySql}
                                        dialectLabel={activeConnection.engine}
                                      />
                                      <div className="mt-1.5 flex justify-end">
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setEditingTurnId(turn.id);
                                            setEditedSqlDraft(displaySql);
                                          }}
                                          className="text-[11px] font-medium text-[#8B7CFF] hover:underline cursor-pointer"
                                        >
                                          Edit &amp; Re-Validate SQL
                                        </button>
                                      </div>
                                    </div>
                                  )}

                                  {gov ? (
                                    <div
                                      className={`rounded-lg border p-3 text-xs ${
                                        gov.decision === "ALLOW"
                                          ? "border-[#39D5C8]/30 bg-[#39D5C8]/10 text-[#CBD5E1]"
                                          : gov.decision === "ALLOW_WITH_WARNING"
                                            ? "border-amber-500/30 bg-amber-500/10 text-amber-100"
                                            : "border-red-500/30 bg-red-500/10 text-red-200"
                                      }`}
                                    >
                                      <div className="flex flex-wrap items-center justify-between gap-2">
                                        <span className="inline-flex items-center gap-1.5 font-semibold">
                                          {gov.valid ? (
                                            <ShieldCheck className="h-4 w-4 text-[#39D5C8]" />
                                          ) : (
                                            <ShieldAlert className="h-4 w-4 text-red-400" />
                                          )}
                                          Policy: {gov.decision} · {gov.operationType}
                                        </span>
                                        {gov.astHash ? (
                                          <span className="font-mono text-[10px] opacity-75">
                                            AST: {gov.astHash.slice(0, 12)}...
                                          </span>
                                        ) : null}
                                      </div>
                                      {gov.warnings.length > 0 ? (
                                        <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-[11px]">
                                          {gov.warnings.map((w) => (
                                            <li key={w}>{w}</li>
                                          ))}
                                        </ul>
                                      ) : null}
                                    </div>
                                  ) : null}
                                </>
                              )}
                            </div>
                          );
                        })}

                        {generatingTurn ? (
                          <div
                            role="status"
                            aria-busy="true"
                            className="space-y-3 rounded-xl border border-white/10 bg-[#080B12] p-4"
                          >
                            <span className="sr-only">Generating and validating SQL...</span>
                            <Skeleton className="h-4 w-1/2" />
                            <Skeleton className="h-24 w-full rounded-lg" />
                            <Skeleton className="h-10 w-full rounded-lg" />
                          </div>
                        ) : null}
                      </div>
                    </div>

                    <form onSubmit={handleAskQuestion} className="mt-4 border-t border-white/10 pt-4">
                      <div className="flex gap-2">
                        <input
                          type="text"
                          aria-label="Natural language database question"
                          value={promptInput}
                          onChange={(e) => setPromptInput(e.target.value)}
                          placeholder={`Ask ${activeConnection.label} in plain English...`}
                          disabled={generatingTurn}
                          className="flex-1 rounded-xl border border-white/10 bg-[#080B12] px-3.5 py-2.5 text-sm text-[#F5F7FF] placeholder:text-[#475569] focus:border-[#8B7CFF] focus:outline-none"
                        />
                        <Button
                          type="submit"
                          variant="primary"
                          size="md"
                          disabled={generatingTurn || !promptInput.trim()}
                        >
                          {generatingTurn ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <>
                              <Send className="h-4 w-4" />
                              Generate
                            </>
                          )}
                        </Button>
                      </div>
                    </form>
                  </>
                )}
              </Card>
            </div>
          </div>
        )}
      </main>

      {/* Create Connection Dialog (Phase 3 discrete fields) */}
      <Dialog open={connDialogOpen} onOpenChange={setConnDialogOpen}>
        <DialogContent
          title="Add Database Connection"
          description="Structured discrete connection fields only. Passwords are encrypted with workspace-bound AES-256-GCM AAD."
        >
          <form onSubmit={handleSaveConnection} className="space-y-3.5">
            {connFormError ? (
              <div
                role="alert"
                className="rounded-lg border border-red-500/30 bg-red-500/10 p-2.5 text-xs text-red-200"
              >
                {connFormError}
              </div>
            ) : null}

            {probeMessage ? (
              <div className="rounded-lg border border-[#39D5C8]/30 bg-[#39D5C8]/10 p-2.5 text-xs text-[#39D5C8]">
                {probeMessage.message} ({probeMessage.latencyMs}ms)
              </div>
            ) : null}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="conn-label" className="mb-1 block text-xs text-[#CBD5E1]">
                  Connection label
                </label>
                <input
                  id="conn-label"
                  type="text"
                  value={connLabel}
                  onChange={(e) => setConnLabel(e.target.value)}
                  placeholder="Analytics DB"
                  className="w-full rounded-lg border border-white/10 bg-[#080B12] px-3 py-1.5 text-sm text-[#F5F7FF]"
                />
              </div>
              <div>
                <label htmlFor="conn-engine" className="mb-1 block text-xs text-[#CBD5E1]">
                  Database engine
                </label>
                <select
                  id="conn-engine"
                  value={connEngine}
                  onChange={(e) => {
                    const eng = e.target.value as DatabaseEngine;
                    setConnEngine(eng);
                    setConnPort(eng === "ORACLE" ? "1521" : "5432");
                  }}
                  className="w-full rounded-lg border border-white/10 bg-[#080B12] px-3 py-1.5 text-sm text-[#F5F7FF]"
                >
                  <option value="POSTGRESQL">PostgreSQL</option>
                  <option value="ORACLE">Oracle</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <label htmlFor="conn-host" className="mb-1 block text-xs text-[#CBD5E1]">
                  Host
                </label>
                <input
                  id="conn-host"
                  type="text"
                  value={connHost}
                  onChange={(e) => setConnHost(e.target.value)}
                  placeholder="db.company.com"
                  className="w-full rounded-lg border border-white/10 bg-[#080B12] px-3 py-1.5 text-sm text-[#F5F7FF]"
                />
              </div>
              <div>
                <label htmlFor="conn-port" className="mb-1 block text-xs text-[#CBD5E1]">
                  Port
                </label>
                <input
                  id="conn-port"
                  type="number"
                  value={connPort}
                  onChange={(e) => setConnPort(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-[#080B12] px-3 py-1.5 text-sm text-[#F5F7FF]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="conn-db" className="mb-1 block text-xs text-[#CBD5E1]">
                  {connEngine === "ORACLE" ? "Service Name / SID" : "Database Name"}
                </label>
                <input
                  id="conn-db"
                  type="text"
                  value={connDbOrService}
                  onChange={(e) => setConnDbOrService(e.target.value)}
                  placeholder={connEngine === "ORACLE" ? "FREEPDB1" : "analytics"}
                  className="w-full rounded-lg border border-white/10 bg-[#080B12] px-3 py-1.5 text-sm text-[#F5F7FF]"
                />
              </div>
              <div>
                <label htmlFor="conn-ssl" className="mb-1 block text-xs text-[#CBD5E1]">
                  TLS / SSL Mode
                </label>
                <select
                  id="conn-ssl"
                  value={connSslMode}
                  onChange={(e) => setConnSslMode(e.target.value as SslMode)}
                  className="w-full rounded-lg border border-white/10 bg-[#080B12] px-3 py-1.5 text-sm text-[#F5F7FF]"
                >
                  <option value="VERIFY_FULL">VERIFY_FULL</option>
                  <option value="REQUIRE">REQUIRE</option>
                  <option value="DISABLE">DISABLE (Local Dev)</option>
                </select>
              </div>
            </div>

            {connEngine === "ORACLE" ? (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="conn-ora-mode" className="mb-1 block text-xs text-[#CBD5E1]">
                    Oracle Target Type
                  </label>
                  <select
                    id="conn-ora-mode"
                    value={connOracleMode}
                    onChange={(e) => setConnOracleMode(e.target.value as OracleServiceMode)}
                    className="w-full rounded-lg border border-white/10 bg-[#080B12] px-3 py-1.5 text-sm text-[#F5F7FF]"
                  >
                    <option value="SERVICE_NAME">SERVICE_NAME</option>
                    <option value="SID">SID</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="conn-schema" className="mb-1 block text-xs text-[#CBD5E1]">
                    Default Schema (optional)
                  </label>
                  <input
                    id="conn-schema"
                    type="text"
                    value={connSchema}
                    onChange={(e) => setConnSchema(e.target.value)}
                    placeholder="PROJECT2_USER"
                    className="w-full rounded-lg border border-white/10 bg-[#080B12] px-3 py-1.5 text-sm text-[#F5F7FF]"
                  />
                </div>
              </div>
            ) : (
              <div>
                <label htmlFor="conn-schema" className="mb-1 block text-xs text-[#CBD5E1]">
                  Default Schema (optional)
                </label>
                <input
                  id="conn-schema"
                  type="text"
                  value={connSchema}
                  onChange={(e) => setConnSchema(e.target.value)}
                  placeholder="public"
                  className="w-full rounded-lg border border-white/10 bg-[#080B12] px-3 py-1.5 text-sm text-[#F5F7FF]"
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="conn-user" className="mb-1 block text-xs text-[#CBD5E1]">
                  Username
                </label>
                <input
                  id="conn-user"
                  type="text"
                  value={connUsername}
                  onChange={(e) => setConnUsername(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-[#080B12] px-3 py-1.5 text-sm text-[#F5F7FF]"
                />
              </div>
              <div>
                <label htmlFor="conn-pass" className="mb-1 block text-xs text-[#CBD5E1]">
                  Password
                </label>
                <input
                  id="conn-pass"
                  type="password"
                  value={connPassword}
                  onChange={(e) => setConnPassword(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-[#080B12] px-3 py-1.5 text-sm text-[#F5F7FF]"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={connTesting || connSaving}
                onClick={() => void handleTestAdHoc()}
              >
                {connTesting ? "Testing..." : "Test Connection"}
              </Button>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setConnDialogOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="sm" disabled={connSaving}>
                  {connSaving ? "Saving..." : "Save Connection"}
                </Button>
              </div>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Transient Session BYOK Modal */}
      <Dialog open={byokOpen} onOpenChange={setByokOpen}>
        <DialogContent
          title="Session AI Provider / BYOK Override"
          description="Optional BYOK credentials are held only in memory for this browser tab and never stored in localStorage."
        >
          <div className="space-y-3.5">
            <div>
              <label htmlFor="byok-provider" className="mb-1 block text-xs text-[#CBD5E1]">
                Provider Type
              </label>
              <select
                id="byok-provider"
                value={byokProvider}
                onChange={(e) => setByokProvider(e.target.value as "OPENAI_COMPATIBLE" | "GEMINI")}
                className="w-full rounded-lg border border-white/10 bg-[#080B12] px-3 py-1.5 text-sm text-[#F5F7FF]"
              >
                <option value="OPENAI_COMPATIBLE">OpenAI-Compatible (/chat/completions)</option>
                <option value="GEMINI">Google Gemini (:generateContent)</option>
              </select>
            </div>
            <div>
              <label htmlFor="byok-model" className="mb-1 block text-xs text-[#CBD5E1]">
                Model Identifier
              </label>
              <input
                id="byok-model"
                type="text"
                value={byokModel}
                onChange={(e) => setByokModel(e.target.value)}
                placeholder={byokProvider === "GEMINI" ? "gemini-2.5-flash" : "gpt-4o-mini"}
                className="w-full rounded-lg border border-white/10 bg-[#080B12] px-3 py-1.5 text-sm text-[#F5F7FF]"
              />
            </div>
            <div>
              <label htmlFor="byok-url" className="mb-1 block text-xs text-[#CBD5E1]">
                Custom Base URL (optional)
              </label>
              <input
                id="byok-url"
                type="text"
                value={byokBaseUrl}
                onChange={(e) => setByokBaseUrl(e.target.value)}
                placeholder={
                  byokProvider === "GEMINI"
                    ? "https://generativelanguage.googleapis.com/v1beta"
                    : "https://api.openai.com/v1"
                }
                className="w-full rounded-lg border border-white/10 bg-[#080B12] px-3 py-1.5 text-sm text-[#F5F7FF]"
              />
            </div>
            <div>
              <label htmlFor="byok-key" className="mb-1 block text-xs text-[#CBD5E1]">
                API Key (leave blank to use server QueryMind API)
              </label>
              <input
                id="byok-key"
                type="password"
                value={byokApiKey}
                onChange={(e) => setByokApiKey(e.target.value)}
                placeholder="sk-..."
                className="w-full rounded-lg border border-white/10 bg-[#080B12] px-3 py-1.5 text-sm text-[#F5F7FF]"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              {byokApiKey ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setByokApiKey("");
                    setByokOpen(false);
                  }}
                >
                  Clear BYOK
                </Button>
              ) : null}
              <Button type="button" variant="primary" size="sm" onClick={() => setByokOpen(false)}>
                Apply
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
