import { useEffect, useMemo, useState } from "react";
import { AlertCircle, FileClock } from "lucide-react";
import { EnterpriseShell } from "../components/layout/EnterpriseShell";
import { Badge } from "../components/ui/badge";
import { Card } from "../components/ui/card";
import { Select } from "../components/ui/select";
import { Skeleton } from "../components/ui/skeleton";
import { useAuth } from "../features/auth/AuthContext";
import {
  fetchByokKeyHistory,
  listByokKeys,
  listConnections,
} from "../services/studioApi";
import { listWorkspaces } from "../services/workspaceApi";
import type { WorkspaceDto } from "../types/api";

interface AuditRow {
  id: string;
  workspaceId: string;
  workspaceName: string;
  eventType: string;
  outcome: "SUCCEEDED" | "FAILED" | "INFO";
  detail: string;
  createdAt: string;
}

export function AuditLogsPage() {
  const { getIdToken } = useAuth();
  const [workspaces, setWorkspaces] = useState<WorkspaceDto[]>([]);
  const [rows, setRows] = useState<AuditRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [wsFilter, setWsFilter] = useState("ALL");
  const [outcomeFilter, setOutcomeFilter] = useState<"ALL" | "SUCCEEDED" | "FAILED" | "INFO">("ALL");

  useEffect(() => {
    void (async () => {
      setLoading(true);
      setError(null);
      try {
        const token = await getIdToken();
        const wsList = await listWorkspaces(token);
        setWorkspaces(wsList);

        const collected: AuditRow[] = [];

        for (const ws of wsList) {
          collected.push({
            id: `ws-created-${ws.id}`,
            workspaceId: ws.id,
            workspaceName: ws.name,
            eventType: "WORKSPACE_CREATED",
            outcome: "INFO",
            detail: `Workspace "${ws.name}" created (${ws.aiModePreference}).`,
            createdAt: ws.createdAt,
          });
        }

        await Promise.allSettled(
          wsList.map(async (ws) => {
            const [conns, keys] = await Promise.all([
              listConnections(token, ws.id).catch(() => []),
              listByokKeys(token, ws.id).catch(() => []),
            ]);
            for (const c of conns) {
              collected.push({
                id: `conn-${c.id}`,
                workspaceId: ws.id,
                workspaceName: ws.name,
                eventType: "CONNECTION_ADDED",
                outcome: "INFO",
                detail: `${c.engine} connection "${c.label}" configured (${c.sslMode}).`,
                createdAt: c.createdAt,
              });
            }
            const histories = await Promise.allSettled(
              keys.map((k) => fetchByokKeyHistory(token, ws.id, k.id)),
            );
            for (const h of histories) {
              if (h.status !== "fulfilled") continue;
              const cred = h.value.credential;
              for (const ev of h.value.events) {
                collected.push({
                  id: ev.id,
                  workspaceId: ws.id,
                  workspaceName: ws.name,
                  eventType: ev.eventType,
                  outcome: ev.outcome,
                  detail: `${cred.label}${ev.modelName ? ` · ${ev.modelName}` : ""}${ev.latencyMs ? ` (${ev.latencyMs} ms)` : ""}${ev.errorCode ? ` [${ev.errorCode}]` : ""}`,
                  createdAt: ev.createdAt,
                });
              }
            }
          }),
        );

        collected.sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        );
        setRows(collected);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Unable to load audit logs.");
      } finally {
        setLoading(false);
      }
    })();
  }, [getIdToken]);

  const filtered = useMemo(
    () =>
      rows.filter((r) => {
        if (wsFilter !== "ALL" && r.workspaceId !== wsFilter) return false;
        if (outcomeFilter !== "ALL" && r.outcome !== outcomeFilter) return false;
        return true;
      }),
    [rows, wsFilter, outcomeFilter],
  );

  return (
    <EnterpriseShell breadcrumb="Audit Logs" workspaces={workspaces}>
      <div className="mb-5">
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--qm-text)]">
          Audit Logs
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-[var(--qm-text-secondary)]">
          Immutable API key usage events combined with real workspace and connection lifecycle timestamps.
        </p>
      </div>

      <div className="mb-5 flex flex-wrap gap-2.5">
        <div className="w-48">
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
        <div className="w-40">
          <Select<"ALL" | "SUCCEEDED" | "FAILED" | "INFO">
            ariaLabel="Filter by outcome"
            value={outcomeFilter}
            onValueChange={setOutcomeFilter}
            className="min-h-[34px] py-1 text-xs"
            options={[
              { value: "ALL", label: "All Outcomes" },
              { value: "SUCCEEDED", label: "Succeeded" },
              { value: "FAILED", label: "Failed" },
              { value: "INFO", label: "Lifecycle" },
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
        <Skeleton className="h-44 w-full" />
      ) : filtered.length === 0 ? (
        <Card className="py-12 text-center">
          <FileClock className="mx-auto mb-2.5 h-6 w-6 text-[var(--qm-text-muted)]" />
          <p className="text-sm font-medium text-[var(--qm-text)]">No matching events</p>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--qm-border)] bg-[var(--qm-bg-secondary)]/70 text-[var(--qm-text-secondary)]">
                  <th className="px-4 py-3 font-semibold">Timestamp</th>
                  <th className="px-3 py-3 font-semibold">Event</th>
                  <th className="px-3 py-3 font-semibold">Workspace</th>
                  <th className="px-3 py-3 font-semibold">Outcome</th>
                  <th className="px-4 py-3 font-semibold">Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--qm-border)]">
                {filtered.map((row) => (
                  <tr key={row.id}>
                    <td className="whitespace-nowrap px-4 py-2.5 tabular-nums text-[var(--qm-text-muted)]">
                      {new Date(row.createdAt).toLocaleString()}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[11px] text-[var(--qm-text)]">
                      {row.eventType}
                    </td>
                    <td className="px-3 py-2.5 text-[var(--qm-text-secondary)]">
                      {row.workspaceName}
                    </td>
                    <td className="px-3 py-2.5">
                      <Badge
                        variant={
                          row.outcome === "SUCCEEDED"
                            ? "teal"
                            : row.outcome === "FAILED"
                              ? "danger"
                              : "default"
                        }
                      >
                        {row.outcome}
                      </Badge>
                    </td>
                    <td className="px-4 py-2.5 text-[var(--qm-text-secondary)]">
                      {row.detail}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </EnterpriseShell>
  );
}
