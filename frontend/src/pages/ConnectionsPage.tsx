import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  AlertCircle,
  ArrowRight,
  Check,
  Database,
  Loader2,
  Search,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { EnterpriseShell } from "../components/layout/EnterpriseShell";
import { Badge } from "../components/ui/badge";
import { Button, buttonVariants } from "../components/ui/button";
import { Card } from "../components/ui/card";
import { Dialog, DialogContent } from "../components/ui/dialog";
import { Select } from "../components/ui/select";
import { Skeleton } from "../components/ui/skeleton";
import { useAuth } from "../features/auth/AuthContext";
import {
  isEgressBlockedError,
  isHostedWebRuntime,
  isLoopbackHost,
} from "../lib/connectionTarget";
import { setLastWorkspaceId } from "../lib/workspacePrefs";
import {
  deleteConnection,
  listConnections,
  testSavedConnection,
} from "../services/studioApi";
import { listWorkspaces } from "../services/workspaceApi";
import type {
  ConnectionDto,
  ConnectionProbeResult,
  DatabaseEngine,
  WorkspaceDto,
} from "../types/api";

export function ConnectionsPage() {
  const { getIdToken } = useAuth();
  const [workspaces, setWorkspaces] = useState<WorkspaceDto[]>([]);
  const [connectionsByWorkspace, setConnectionsByWorkspace] = useState<
    Record<string, ConnectionDto[]>
  >({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [wsFilter, setWsFilter] = useState("ALL");
  const [engineFilter, setEngineFilter] = useState<"ALL" | DatabaseEngine>("ALL");
  const [tlsFilter, setTlsFilter] = useState<"ALL" | "SECURED" | "PLAIN">("ALL");

  const hostedWeb = isHostedWebRuntime();
  const [testingId, setTestingId] = useState<string | null>(null);
  const [probes, setProbes] = useState<
    Record<string, ConnectionProbeResult | { error: string } | { desktopRequired: true }>
  >({});
  const [deletingTarget, setDeletingTarget] = useState<ConnectionDto | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = await getIdToken();
      const wsList = await listWorkspaces(token);
      setWorkspaces(wsList);
      const results = await Promise.allSettled(
        wsList.map(async (ws) => [ws.id, await listConnections(token, ws.id)] as const),
      );
      const map: Record<string, ConnectionDto[]> = {};
      for (const r of results) {
        if (r.status === "fulfilled") {
          map[r.value[0]] = r.value[1];
        }
      }
      setConnectionsByWorkspace(map);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load connections.");
    } finally {
      setLoading(false);
    }
  }, [getIdToken]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const allConnections = useMemo(() => {
    const rows: { conn: ConnectionDto; workspaceName: string }[] = [];
    for (const ws of workspaces) {
      for (const conn of connectionsByWorkspace[ws.id] ?? []) {
        rows.push({ conn, workspaceName: ws.name });
      }
    }
    return rows;
  }, [workspaces, connectionsByWorkspace]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allConnections.filter(({ conn, workspaceName }) => {
      if (wsFilter !== "ALL" && conn.workspaceId !== wsFilter) return false;
      if (engineFilter !== "ALL" && conn.engine !== engineFilter) return false;
      const secured = conn.sslMode === "REQUIRE" || conn.sslMode === "VERIFY_FULL";
      if (tlsFilter === "SECURED" && !secured) return false;
      if (tlsFilter === "PLAIN" && secured) return false;
      if (!q) return true;
      return (
        conn.label.toLowerCase().includes(q) ||
        conn.host.toLowerCase().includes(q) ||
        conn.databaseOrService.toLowerCase().includes(q) ||
        workspaceName.toLowerCase().includes(q)
      );
    });
  }, [allConnections, search, wsFilter, engineFilter, tlsFilter]);

  const handleTest = async (conn: ConnectionDto) => {
    if (hostedWeb && isLoopbackHost(conn.host)) {
      setProbes((prev) => ({
        ...prev,
        [conn.id]: { desktopRequired: true },
      }));
      return;
    }
    setTestingId(conn.id);
    try {
      const token = await getIdToken();
      const result = await testSavedConnection(token, conn.workspaceId, conn.id);
      setProbes((prev) => ({ ...prev, [conn.id]: result }));
    } catch (err) {
      setProbes((prev) => ({
        ...prev,
        [conn.id]: isEgressBlockedError(err)
          ? { desktopRequired: true }
          : {
              error: err instanceof Error ? err.message : "Connection test failed.",
            },
      }));
    } finally {
      setTestingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingTarget) return;
    setDeleting(true);
    setError(null);
    try {
      const token = await getIdToken();
      await deleteConnection(token, deletingTarget.workspaceId, deletingTarget.id);
      setConnectionsByWorkspace((prev) => ({
        ...prev,
        [deletingTarget.workspaceId]: (prev[deletingTarget.workspaceId] ?? []).filter(
          (c) => c.id !== deletingTarget.id,
        ),
      }));
      setDeletingTarget(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete connection.");
      setDeletingTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <EnterpriseShell
      breadcrumb="Connections"
      workspaces={workspaces}
      connectionsByWorkspace={connectionsByWorkspace}
    >
      <div className="mb-5">
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--qm-text)]">
          Connections
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-[var(--qm-text-secondary)]">
          Inspect, test live reachability, and verify TLS transport across all Oracle and PostgreSQL connections.
        </p>
      </div>

      <div className="mb-5 flex flex-wrap items-center gap-2.5">
        <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--qm-text-muted)]" />
          <input
            type="search"
            aria-label="Search connections"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search host, label, workspace..."
            className="qm-input w-full py-1.5 pl-8 pr-3 text-xs"
          />
        </div>
        <div className="w-44">
          <Select<string>
            ariaLabel="Filter by workspace"
            value={wsFilter}
            onValueChange={setWsFilter}
            className="min-h-[34px] py-1 text-xs"
            options={[
              { value: "ALL", label: "All Workspaces" },
              ...workspaces.map((ws) => ({ value: ws.id, label: ws.name })),
            ]}
          />
        </div>
        <div className="w-36">
          <Select<"ALL" | DatabaseEngine>
            ariaLabel="Filter by engine"
            value={engineFilter}
            onValueChange={setEngineFilter}
            className="min-h-[34px] py-1 text-xs"
            options={[
              { value: "ALL", label: "All Engines" },
              { value: "POSTGRESQL", label: "PostgreSQL" },
              { value: "ORACLE", label: "Oracle" },
            ]}
          />
        </div>
        <div className="w-36">
          <Select<"ALL" | "SECURED" | "PLAIN">
            ariaLabel="Filter by TLS"
            value={tlsFilter}
            onValueChange={setTlsFilter}
            className="min-h-[34px] py-1 text-xs"
            options={[
              { value: "ALL", label: "All TLS" },
              { value: "SECURED", label: "TLS Enabled" },
              { value: "PLAIN", label: "Unencrypted" },
            ]}
          />
        </div>
      </div>

      {error ? (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2 rounded-lg border border-[var(--qm-error)]/30 bg-[var(--qm-error-soft)] p-3 text-xs text-[var(--qm-error)]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      {loading ? (
        <div className="space-y-2.5">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
      ) : allConnections.length === 0 ? (
        <Card className="py-14 text-center">
          <Database className="mx-auto mb-3 h-7 w-7 text-[var(--qm-text-muted)]" />
          <h2 className="text-base font-semibold text-[var(--qm-text)]">
            No database connections configured
          </h2>
          <p className="mx-auto mt-1 max-w-sm text-xs text-[var(--qm-text-secondary)]">
            Open any workspace in Query Studio to add an Oracle or PostgreSQL connection.
          </p>
          <Link
            to="/workspaces"
            className={`${buttonVariants({ variant: "primary", size: "sm" })} mt-4`}
          >
            Go to Workspaces
          </Link>
        </Card>
      ) : filtered.length === 0 ? (
        <Card className="py-12 text-center text-sm text-[var(--qm-text-secondary)]">
          No connections match the selected filters.
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--qm-border)] bg-[var(--qm-bg-secondary)]/70 text-[var(--qm-text-secondary)]">
                  <th className="px-4 py-3 font-semibold">Connection</th>
                  <th className="px-3 py-3 font-semibold">Workspace</th>
                  <th className="px-3 py-3 font-semibold">Engine</th>
                  <th className="px-3 py-3 font-semibold">TLS Mode</th>
                  <th className="px-3 py-3 font-semibold">Test Status</th>
                  <th className="px-4 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--qm-border)]">
                {filtered.map(({ conn, workspaceName }) => {
                  const secured =
                    conn.sslMode === "REQUIRE" || conn.sslMode === "VERIFY_FULL";
                  const isLocalOnWeb = hostedWeb && isLoopbackHost(conn.host);
                  const probe = probes[conn.id];
                  return (
                    <tr key={conn.id} className="hover:bg-[var(--qm-bg-secondary)]/35">
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1.5 font-semibold text-[var(--qm-text)]">
                          <span>{conn.label}</span>
                          {isLocalOnWeb ? (
                            <Badge variant="amber">Desktop only</Badge>
                          ) : null}
                        </div>
                        <div className="font-mono text-[11px] text-[var(--qm-text-muted)]">
                          {conn.host}:{conn.port}/{conn.databaseOrService}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-[var(--qm-text-secondary)]">
                        {workspaceName}
                      </td>
                      <td className="px-3 py-3">
                        <Badge variant="default">
                          {conn.engine === "POSTGRESQL" ? "PostgreSQL" : "Oracle"}
                        </Badge>
                      </td>
                      <td className="px-3 py-3">
                        <Badge variant={secured ? "teal" : "amber"}>
                          <ShieldCheck className="h-3 w-3" />
                          {conn.sslMode}
                        </Badge>
                      </td>
                      <td className="px-3 py-3">
                        {probe ? (
                          "desktopRequired" in probe ? (
                            <span className="inline-flex flex-wrap items-center gap-1.5 text-[var(--qm-warning)]">
                              <span>Local/private DB — use QueryMind Desktop App</span>
                              <Link
                                to="/downloads"
                                className="font-medium text-[var(--qm-accent)] underline underline-offset-2"
                              >
                                Get Desktop
                              </Link>
                            </span>
                          ) : "error" in probe ? (
                            <span className="text-[var(--qm-error)]">{probe.error}</span>
                          ) : probe.reachable ? (
                            <span className="inline-flex items-center gap-1 text-[var(--qm-success)]">
                              <Check className="h-3.5 w-3.5" />
                              {probe.latencyMs} ms · {probe.serverVersion}
                            </span>
                          ) : (
                            <span className="text-[var(--qm-error)]">{probe.message}</span>
                          )
                        ) : isLocalOnWeb ? (
                          <span className="inline-flex flex-wrap items-center gap-1.5 text-[var(--qm-text-muted)]">
                            <span>Localhost · Requires Desktop App</span>
                            <Link
                              to="/downloads"
                              className="font-medium text-[var(--qm-accent)] underline underline-offset-2"
                            >
                              Get Desktop
                            </Link>
                          </span>
                        ) : (
                          <span className="text-[var(--qm-text-muted)]">Not tested</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={testingId === conn.id}
                            onClick={() => void handleTest(conn)}
                          >
                            {testingId === conn.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Activity className="h-3.5 w-3.5" />
                            )}
                            Test
                          </Button>
                          <Link
                            to={`/workspaces/${conn.workspaceId}`}
                            onClick={() => setLastWorkspaceId(conn.workspaceId)}
                            className={buttonVariants({ variant: "ghost", size: "sm" })}
                          >
                            Studio
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label={`Delete ${conn.label}`}
                            onClick={() => setDeletingTarget(conn)}
                            className="text-[var(--qm-error)] hover:bg-[var(--qm-error-soft)]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Dialog
        open={deletingTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeletingTarget(null);
        }}
      >
        <DialogContent
          title="Delete Connection"
          description={
            deletingTarget
              ? `Remove "${deletingTarget.label}" (${deletingTarget.host}:${deletingTarget.port})?`
              : ""
          }
        >
          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setDeletingTarget(null)}
              disabled={deleting}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              disabled={deleting}
              onClick={() => void handleConfirmDelete()}
            >
              {deleting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
              Delete Connection
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </EnterpriseShell>
  );
}
