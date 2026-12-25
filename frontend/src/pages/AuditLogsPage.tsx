import { useEffect, useMemo, useState } from "react";
import { AlertCircle, FileClock } from "lucide-react";
import { EnterpriseShell } from "../components/layout/EnterpriseShell";
import { Badge } from "../components/ui/badge";
import { Card } from "../components/ui/card";
import { Select } from "../components/ui/select";
import { Skeleton } from "../components/ui/skeleton";
import { useAuth } from "../features/auth/AuthContext";
import { listAuditEvents } from "../services/studioApi";
import { listWorkspaces } from "../services/workspaceApi";
import type { AuditEventDto, WorkspaceDto } from "../types/api";

function formatEventDetail(ev: AuditEventDto): string {
  const parts: string[] = [];
  if (ev.connectionEngine) parts.push(ev.connectionEngine);
  if (ev.connectionLabel) parts.push(ev.connectionLabel);
  if (ev.detailsJson) {
    try {
      const parsed = JSON.parse(ev.detailsJson) as Record<string, unknown>;
      for (const [k, v] of Object.entries(parsed)) {
        if (v !== null && v !== undefined && String(v).trim() !== "") {
          parts.push(`${k}: ${String(v)}`);
        }
      }
    } catch {
      parts.push(ev.detailsJson);
    }
  }
  return parts.length > 0 ? parts.join(" · ") : `trace ${ev.traceId ?? "n/a"}`;
}

export function AuditLogsPage() {
  const { getIdToken } = useAuth();
  const [workspaces, setWorkspaces] = useState<WorkspaceDto[]>([]);
  const [events, setEvents] = useState<AuditEventDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [wsFilter, setWsFilter] = useState("ALL");
  const [outcomeFilter, setOutcomeFilter] = useState("ALL");

  useEffect(() => {
    void (async () => {
      setLoading(true);
      setError(null);
      try {
        const token = await getIdToken();
        const [wsList, auditList] = await Promise.all([
          listWorkspaces(token),
          listAuditEvents(token, { workspaceId: wsFilter, outcome: outcomeFilter }),
        ]);
        setWorkspaces(wsList);
        setEvents(auditList);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Unable to load audit logs.");
      } finally {
        setLoading(false);
      }
    })();
  }, [getIdToken, wsFilter, outcomeFilter]);

  const workspaceNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const ws of workspaces) {
      map.set(ws.id, ws.name);
    }
    return map;
  }, [workspaces]);

  return (
    <EnterpriseShell breadcrumb="Audit Logs" workspaces={workspaces}>
      <div className="mb-5">
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--qm-text)]">
          Audit Logs
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-[var(--qm-text-secondary)]">
          Unified server-backed audit trail across SQL approvals, executions, saved queries, API keys, and workspace lifecycle events.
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
        <div className="w-44">
          <Select<string>
            ariaLabel="Filter by outcome"
            value={outcomeFilter}
            onValueChange={setOutcomeFilter}
            className="min-h-[34px] py-1 text-xs"
            options={[
              { value: "ALL", label: "All Outcomes" },
              { value: "SUCCEEDED", label: "Succeeded" },
              { value: "FAILED", label: "Failed" },
              { value: "DENIED", label: "Denied" },
              { value: "BLOCKED", label: "Blocked" },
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
      ) : events.length === 0 ? (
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
                {events.map((ev) => {
                  const wsName = ev.workspaceId
                    ? (workspaceNameMap.get(ev.workspaceId) ?? ev.workspaceId.slice(0, 8))
                    : "Account";
                  const outcomeUpper = ev.outcome.toUpperCase();
                  return (
                    <tr key={ev.id}>
                      <td className="whitespace-nowrap px-4 py-2.5 tabular-nums text-[var(--qm-text-muted)]">
                        {new Date(ev.createdAt).toLocaleString()}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[11px] text-[var(--qm-text)]">
                        {ev.eventType}
                      </td>
                      <td className="px-3 py-2.5 text-[var(--qm-text-secondary)]">
                        {wsName}
                      </td>
                      <td className="px-3 py-2.5">
                        <Badge
                          variant={
                            outcomeUpper === "SUCCEEDED" || outcomeUpper === "ALLOWED"
                              ? "teal"
                              : outcomeUpper === "FAILED" || outcomeUpper === "DENIED" || outcomeUpper === "BLOCKED"
                                ? "danger"
                                : "default"
                          }
                        >
                          {ev.outcome}
                        </Badge>
                      </td>
                      <td className="px-4 py-2.5 text-[var(--qm-text-secondary)]">
                        {formatEventDetail(ev)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </EnterpriseShell>
  );
}
