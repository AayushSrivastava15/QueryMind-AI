import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Activity, AlertCircle, Gauge, KeyRound, Sparkles } from "lucide-react";
import { EnterpriseShell } from "../components/layout/EnterpriseShell";
import { Badge } from "../components/ui/badge";
import { Card } from "../components/ui/card";
import { Skeleton } from "../components/ui/skeleton";
import { useAuth } from "../features/auth/AuthContext";
import { fetchUsageSummary, listByokKeys } from "../services/studioApi";
import { listWorkspaces } from "../services/workspaceApi";
import type { ByokCredentialDto, UsageSummaryDto, WorkspaceDto } from "../types/api";

export function UsageCreditsPage() {
  const { getIdToken } = useAuth();
  const [workspaces, setWorkspaces] = useState<WorkspaceDto[]>([]);
  const [keysByWorkspace, setKeysByWorkspace] = useState<Record<string, ByokCredentialDto[]>>({});
  const [usageSummary, setUsageSummary] = useState<UsageSummaryDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      setLoading(true);
      setError(null);
      try {
        const token = await getIdToken();
        const [wsList, summary] = await Promise.all([
          listWorkspaces(token),
          fetchUsageSummary(token),
        ]);
        setWorkspaces(wsList);
        setUsageSummary(summary);
        const results = await Promise.allSettled(
          wsList.map(async (ws) => [ws.id, await listByokKeys(token, ws.id)] as const),
        );
        const map: Record<string, ByokCredentialDto[]> = {};
        for (const r of results) {
          if (r.status === "fulfilled") {
            map[r.value[0]] = r.value[1];
          }
        }
        setKeysByWorkspace(map);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Unable to load usage data.");
      } finally {
        setLoading(false);
      }
    })();
  }, [getIdToken]);

  const allKeys = useMemo(() => Object.values(keysByWorkspace).flat(), [keysByWorkspace]);
  const usedPercent = useMemo(() => {
    if (!usageSummary || usageSummary.managedTrialLimit <= 0) return 0;
    return Math.min(100, Math.round((usageSummary.managedCreditsUsed / usageSummary.managedTrialLimit) * 100));
  }, [usageSummary]);

  return (
    <EnterpriseShell breadcrumb="Usage & Credits" workspaces={workspaces}>
      <div className="mb-5">
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--qm-text)]">
          Usage &amp; Credits
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-[var(--qm-text-secondary)]">
          Live server-side Managed API trial credits, workspace allocations, and recorded BYOK / Local AI inference counts.
        </p>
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
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
        </div>
      ) : (
        <>
          <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="p-4">
              <div className="flex items-center justify-between text-xs text-[var(--qm-text-secondary)]">
                <span>Managed Trial Credits</span>
                <Gauge className="h-4 w-4 text-[var(--qm-accent)]" />
              </div>
              <div className="mt-2 flex items-baseline justify-between gap-2">
                <p className="text-2xl font-semibold text-[var(--qm-text)] tabular-nums">
                  {usageSummary?.managedCreditsRemaining ?? 0}
                  <span className="ml-1 text-xs font-normal text-[var(--qm-text-muted)]">
                    / {usageSummary?.managedTrialLimit ?? 0}
                  </span>
                </p>
                <Badge variant={usageSummary?.managedApiConfigured ? "teal" : "default"}>
                  {usageSummary?.managedApiConfigured ? "Active" : "Unconfigured"}
                </Badge>
              </div>
              <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--qm-bg-secondary)]">
                <div
                  className="h-full rounded-full bg-[var(--qm-accent)] transition-all"
                  style={{ width: `${usedPercent}%` }}
                />
              </div>
              <p className="mt-1.5 text-[11px] text-[var(--qm-text-muted)]">
                {usageSummary?.managedCreditsUsed ?? 0} used
              </p>
            </Card>
            <Card className="p-4">
              <div className="flex items-center justify-between text-xs text-[var(--qm-text-secondary)]">
                <span>Managed API Workspaces</span>
                <Sparkles className="h-4 w-4 text-[var(--qm-accent)]" />
              </div>
              <p className="mt-2 text-2xl font-semibold text-[var(--qm-text)] tabular-nums">
                {usageSummary?.managedWorkspaces ?? 0}
              </p>
            </Card>
            <Card className="p-4">
              <div className="flex items-center justify-between text-xs text-[var(--qm-text-secondary)]">
                <span>BYOK Workspaces</span>
                <KeyRound className="h-4 w-4 text-[var(--qm-accent)]" />
              </div>
              <p className="mt-2 text-2xl font-semibold text-[var(--qm-text)] tabular-nums">
                {usageSummary?.byokWorkspaces ?? 0}
              </p>
            </Card>
            <Card className="p-4">
              <div className="flex items-center justify-between text-xs text-[var(--qm-text-secondary)]">
                <span>Recorded Key Calls</span>
                <Activity className="h-4 w-4 text-[var(--qm-accent)]" />
              </div>
              <p className="mt-2 text-2xl font-semibold text-[var(--qm-text)] tabular-nums">
                {usageSummary?.byokTotalCalls ?? 0}
              </p>
              <p className="mt-0.5 text-xs text-[var(--qm-text-muted)]">
                Across {usageSummary?.activeByokKeys ?? 0} active credentials
              </p>
            </Card>
          </div>

          <Card className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-[var(--qm-border)] px-5 py-3.5">
              <h2 className="text-sm font-semibold text-[var(--qm-text)]">
                Per-Key Inference Usage
              </h2>
              <Link to="/vault" className="text-xs font-medium text-[var(--qm-accent)] hover:underline">
                Open Key Vault →
              </Link>
            </div>
            {allKeys.length === 0 ? (
              <p className="py-10 text-center text-xs text-[var(--qm-text-muted)]">
                No BYOK or Local AI credentials have been registered yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--qm-border)] bg-[var(--qm-bg-secondary)]/60 text-[var(--qm-text-secondary)]">
                      <th className="px-4 py-2.5 font-semibold">Credential</th>
                      <th className="px-3 py-2.5 font-semibold">Provider</th>
                      <th className="px-3 py-2.5 font-semibold">Model</th>
                      <th className="px-3 py-2.5 font-semibold">Status</th>
                      <th className="px-3 py-2.5 text-right font-semibold">Calls</th>
                      <th className="px-4 py-2.5 font-semibold">Last Used</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--qm-border)]">
                    {allKeys.map((k) => (
                      <tr key={k.id}>
                        <td className="px-4 py-2.5 font-medium text-[var(--qm-text)]">{k.label}</td>
                        <td className="px-3 py-2.5 text-[var(--qm-text-secondary)]">{k.providerType}</td>
                        <td className="px-3 py-2.5 font-mono text-[var(--qm-text-secondary)]">{k.modelName}</td>
                        <td className="px-3 py-2.5">
                          <Badge variant={k.status === "ACTIVE" ? "teal" : "default"}>
                            {k.status}
                          </Badge>
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-[var(--qm-text)]">
                          {k.usageCount}
                        </td>
                        <td className="px-4 py-2.5 text-[var(--qm-text-muted)]">
                          {k.lastUsedAt ? new Date(k.lastUsedAt).toLocaleString() : "Never"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      )}
    </EnterpriseShell>
  );
}
