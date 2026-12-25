import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Activity, AlertCircle, Info, KeyRound, Sparkles } from "lucide-react";
import { EnterpriseShell } from "../components/layout/EnterpriseShell";
import { Badge } from "../components/ui/badge";
import { Card } from "../components/ui/card";
import { Skeleton } from "../components/ui/skeleton";
import { useAuth } from "../features/auth/AuthContext";
import { listByokKeys } from "../services/studioApi";
import { listWorkspaces } from "../services/workspaceApi";
import type { ByokCredentialDto, WorkspaceDto } from "../types/api";

export function UsageCreditsPage() {
  const { getIdToken } = useAuth();
  const [workspaces, setWorkspaces] = useState<WorkspaceDto[]>([]);
  const [keysByWorkspace, setKeysByWorkspace] = useState<Record<string, ByokCredentialDto[]>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      setLoading(true);
      setError(null);
      try {
        const token = await getIdToken();
        const wsList = await listWorkspaces(token);
        setWorkspaces(wsList);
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

  const summary = useMemo(() => {
    const managedCount = workspaces.filter((w) => w.aiModePreference === "QUERYMIND_API").length;
    const byokCount = workspaces.filter((w) => w.aiModePreference === "BYOK").length;
    const allKeys = Object.values(keysByWorkspace).flat();
    const totalCalls = allKeys.reduce((sum, k) => sum + (k.usageCount || 0), 0);
    const activeKeys = allKeys.filter((k) => k.status === "ACTIVE").length;
    return { managedCount, byokCount, totalCalls, activeKeys, allKeys };
  }, [workspaces, keysByWorkspace]);

  return (
    <EnterpriseShell breadcrumb="Usage & Credits" workspaces={workspaces}>
      <div className="mb-5">
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--qm-text)]">
          Usage &amp; Credits
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-[var(--qm-text-secondary)]">
          Actual workspace AI mode allocations and recorded BYOK / Local AI inference counts.
        </p>
      </div>

      <div className="mb-5 flex items-start gap-2.5 rounded-lg border border-[var(--qm-border)] bg-[var(--qm-surface)] px-4 py-3 text-xs text-[var(--qm-text-secondary)]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--qm-accent)]" />
        <p>
          QueryMind Managed API trial credits and metering are enforced server-side. No separate client-side billing balance endpoint is exposed yet — only real BYOK/Local key usage counters from the vault API are shown below.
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
        <div className="grid gap-4 sm:grid-cols-3">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : (
        <>
          <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Card className="p-4">
              <div className="flex items-center justify-between text-xs text-[var(--qm-text-secondary)]">
                <span>Managed API Workspaces</span>
                <Sparkles className="h-4 w-4 text-[var(--qm-accent)]" />
              </div>
              <p className="mt-2 text-2xl font-semibold text-[var(--qm-text)] tabular-nums">
                {summary.managedCount}
              </p>
            </Card>
            <Card className="p-4">
              <div className="flex items-center justify-between text-xs text-[var(--qm-text-secondary)]">
                <span>BYOK Workspaces</span>
                <KeyRound className="h-4 w-4 text-[var(--qm-accent)]" />
              </div>
              <p className="mt-2 text-2xl font-semibold text-[var(--qm-text)] tabular-nums">
                {summary.byokCount}
              </p>
            </Card>
            <Card className="p-4">
              <div className="flex items-center justify-between text-xs text-[var(--qm-text-secondary)]">
                <span>Recorded Key Calls</span>
                <Activity className="h-4 w-4 text-[var(--qm-accent)]" />
              </div>
              <p className="mt-2 text-2xl font-semibold text-[var(--qm-text)] tabular-nums">
                {summary.totalCalls}
              </p>
              <p className="mt-0.5 text-xs text-[var(--qm-text-muted)]">
                Across {summary.activeKeys} active credentials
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
            {summary.allKeys.length === 0 ? (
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
                    {summary.allKeys.map((k) => (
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
