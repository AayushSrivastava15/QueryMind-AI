import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Lock,
  ShieldCheck,
} from "lucide-react";
import { EnterpriseShell } from "../components/layout/EnterpriseShell";
import { Badge } from "../components/ui/badge";
import { buttonVariants } from "../components/ui/button";
import { Card } from "../components/ui/card";
import { Skeleton } from "../components/ui/skeleton";
import { useAuth } from "../features/auth/AuthContext";
import { setLastWorkspaceId } from "../lib/workspacePrefs";
import { listConnections } from "../services/studioApi";
import { listWorkspaces } from "../services/workspaceApi";
import type { ConnectionDto, WorkspaceDto } from "../types/api";

export function SecurityCenterPage() {
  const { getIdToken } = useAuth();
  const [workspaces, setWorkspaces] = useState<WorkspaceDto[]>([]);
  const [connectionsByWorkspace, setConnectionsByWorkspace] = useState<
    Record<string, ConnectionDto[]>
  >({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void (async () => {
      setLoading(true);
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
      } finally {
        setLoading(false);
      }
    })();
  }, [getIdToken]);

  const { total, secured, unencrypted } = useMemo(() => {
    const items: { conn: ConnectionDto; wsName: string }[] = [];
    for (const ws of workspaces) {
      for (const conn of connectionsByWorkspace[ws.id] ?? []) {
        items.push({ conn, wsName: ws.name });
      }
    }
    const sec = items.filter(
      ({ conn }) => conn.sslMode === "REQUIRE" || conn.sslMode === "VERIFY_FULL",
    );
    const plain = items.filter(
      ({ conn }) => conn.sslMode !== "REQUIRE" && conn.sslMode !== "VERIFY_FULL",
    );
    return { total: items.length, secured: sec.length, unencrypted: plain };
  }, [workspaces, connectionsByWorkspace]);

  return (
    <EnterpriseShell
      breadcrumb="Security Center"
      workspaces={workspaces}
      connectionsByWorkspace={connectionsByWorkspace}
    >
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--qm-text)]">
            Security Center
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[var(--qm-text-secondary)]">
            Transport encryption posture, deterministic AST SQL governance rules, and credential protection.
          </p>
        </div>
        <div className="flex gap-2">
          <Link to="/vault" className={buttonVariants({ variant: "secondary", size: "sm" })}>
            <KeyRound className="h-3.5 w-3.5" />
            API Key Vault
          </Link>
          <Link to="/audit" className={buttonVariants({ variant: "secondary", size: "sm" })}>
            Audit Logs
          </Link>
        </div>
      </div>

      {loading ? (
        <Skeleton className="h-40 w-full" />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Card className="p-4">
              <div className="flex items-center justify-between text-xs text-[var(--qm-text-secondary)]">
                <span>TLS Encrypted</span>
                <ShieldCheck className="h-4 w-4 text-[var(--qm-success)]" />
              </div>
              <p className="mt-2 text-2xl font-semibold text-[var(--qm-text)] tabular-nums">
                {secured} / {total}
              </p>
              <p className="mt-0.5 text-xs text-[var(--qm-text-muted)]">
                REQUIRE or VERIFY_FULL SSL
              </p>
            </Card>
            <Card className="p-4">
              <div className="flex items-center justify-between text-xs text-[var(--qm-text-secondary)]">
                <span>Needs TLS Attention</span>
                <AlertTriangle className="h-4 w-4 text-[var(--qm-warning)]" />
              </div>
              <p className="mt-2 text-2xl font-semibold text-[var(--qm-text)] tabular-nums">
                {unencrypted.length}
              </p>
              <p className="mt-0.5 text-xs text-[var(--qm-text-muted)]">
                Connections using plain TCP
              </p>
            </Card>
            <Card className="p-4">
              <div className="flex items-center justify-between text-xs text-[var(--qm-text-secondary)]">
                <span>Credential Vault</span>
                <Lock className="h-4 w-4 text-[var(--qm-accent)]" />
              </div>
              <p className="mt-2 text-base font-semibold text-[var(--qm-text)]">
                AES-256-GCM
              </p>
              <p className="mt-0.5 text-xs text-[var(--qm-text-muted)]">
                Encrypted at rest on server
              </p>
            </Card>
          </div>

          <Card className="p-5">
            <h2 className="mb-3 text-sm font-semibold text-[var(--qm-text)]">
              Actionable Connection Security
            </h2>
            {unencrypted.length === 0 ? (
              <div className="flex items-center gap-2 rounded-lg border border-[var(--qm-success)]/30 bg-[var(--qm-success-soft)] px-3.5 py-2.5 text-xs text-[var(--qm-success)]">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>
                  {total === 0
                    ? "No connections configured yet."
                    : "All configured connections enforce TLS encryption."}
                </span>
              </div>
            ) : (
              <div className="divide-y divide-[var(--qm-border)]">
                {unencrypted.map(({ conn, wsName }) => (
                  <div
                    key={conn.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-[var(--qm-text)]">
                          {conn.label}
                        </span>
                        <Badge variant="amber">SSL DISABLE</Badge>
                        <Badge variant="default">{wsName}</Badge>
                      </div>
                      <p className="mt-0.5 font-mono text-[11px] text-[var(--qm-text-muted)]">
                        {conn.host}:{conn.port}/{conn.databaseOrService}
                      </p>
                    </div>
                    <Link
                      to={`/workspaces/${conn.workspaceId}`}
                      onClick={() => setLastWorkspaceId(conn.workspaceId)}
                      className={buttonVariants({ variant: "secondary", size: "sm" })}
                    >
                      Configure TLS in Studio
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-5">
            <h2 className="mb-3 text-sm font-semibold text-[var(--qm-text)]">
              SQL AST Governance Policy
            </h2>
            <div className="grid gap-2.5 text-xs sm:grid-cols-2">
              {[
                { label: "SELECT queries", status: "Allowed (with approval)", variant: "teal" as const },
                { label: "INSERT / UPDATE / DELETE", status: "Approval + WHERE checks", variant: "accent" as const },
                { label: "DDL / Administrative SQL", status: "Blocked by AST policy", variant: "danger" as const },
                { label: "Schema-only AI context", status: "No table rows sent", variant: "teal" as const },
              ].map((rule) => (
                <div
                  key={rule.label}
                  className="flex items-center justify-between rounded-lg border border-[var(--qm-border)] bg-[var(--qm-surface-elevated)] px-3.5 py-2.5"
                >
                  <span className="font-medium text-[var(--qm-text)]">{rule.label}</span>
                  <Badge variant={rule.variant}>{rule.status}</Badge>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}
    </EnterpriseShell>
  );
}
