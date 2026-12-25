import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { AlertCircle, KeyRound } from "lucide-react";
import { EnterpriseShell } from "../components/layout/EnterpriseShell";
import { ByokVaultDialog } from "../components/studio/ByokVaultDialog";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import { Card } from "../components/ui/card";
import { Select } from "../components/ui/select";
import { Skeleton } from "../components/ui/skeleton";
import { useAuth } from "../features/auth/AuthContext";
import { getLastWorkspaceId, setLastWorkspaceId } from "../lib/workspacePrefs";
import { listByokKeys } from "../services/studioApi";
import { listWorkspaces } from "../services/workspaceApi";
import type { ByokCredentialDto, WorkspaceDto } from "../types/api";

export function ApiKeyVaultPage() {
  const { getIdToken } = useAuth();
  const [searchParams] = useSearchParams();
  const [workspaces, setWorkspaces] = useState<WorkspaceDto[]>([]);
  const [workspaceId, setWorkspaceId] = useState(
    () => searchParams.get("workspace") || getLastWorkspaceId(),
  );
  const [keys, setKeys] = useState<ByokCredentialDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [vaultOpen, setVaultOpen] = useState(false);

  const loadKeys = useCallback(
    async (wsId: string) => {
      if (!wsId) {
        setKeys([]);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const token = await getIdToken();
        setKeys(await listByokKeys(token, wsId));
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load vault credentials.");
      } finally {
        setLoading(false);
      }
    },
    [getIdToken],
  );

  useEffect(() => {
    void (async () => {
      try {
        const token = await getIdToken();
        const wsList = await listWorkspaces(token);
        setWorkspaces(wsList);
        const preferred =
          wsList.find((w) => w.id === workspaceId)?.id ?? wsList[0]?.id ?? "";
        if (preferred) {
          setWorkspaceId(preferred);
          await loadKeys(preferred);
        } else {
          setLoading(false);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Unable to load workspaces.");
        setLoading(false);
      }
    })();
  }, [getIdToken, loadKeys]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <EnterpriseShell
      breadcrumb="API Key Vault"
      workspaces={workspaces}
      headerAction={
        <Button
          variant="primary"
          size="sm"
          disabled={!workspaceId}
          onClick={() => setVaultOpen(true)}
        >
          <KeyRound className="h-3.5 w-3.5" />
          Manage Keys
        </Button>
      }
    >
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--qm-text)]">
            API Key Vault
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[var(--qm-text-secondary)]">
            AES-256-GCM encrypted BYOK and Local AI provider credentials scoped per workspace.
          </p>
        </div>
        <div className="w-full sm:w-64">
          <label
            htmlFor="vault-workspace"
            className="mb-1 block text-xs font-medium text-[var(--qm-text-secondary)]"
          >
            Workspace
          </label>
          <Select<string>
            id="vault-workspace"
            value={workspaceId}
            onValueChange={(nextId) => {
              setWorkspaceId(nextId);
              setLastWorkspaceId(nextId);
              void loadKeys(nextId);
            }}
            options={
              workspaces.length > 0
                ? workspaces.map((w) => ({ value: w.id, label: w.name }))
                : [{ value: "", label: "No workspaces available" }]
            }
            disabled={workspaces.length === 0}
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
        <Skeleton className="h-36 w-full" />
      ) : keys.length === 0 ? (
        <Card className="py-14 text-center">
          <KeyRound className="mx-auto mb-3 h-6 w-6 text-[var(--qm-text-muted)]" />
          <h2 className="text-base font-semibold text-[var(--qm-text)]">
            No API keys stored for this workspace
          </h2>
          <p className="mt-1 text-xs text-[var(--qm-text-secondary)]">
            Add a Gemini, OpenAI-compatible, or Local AI endpoint to enable BYOK inference.
          </p>
          {workspaceId ? (
            <Button
              variant="primary"
              size="sm"
              className="mt-4"
              onClick={() => setVaultOpen(true)}
            >
              Add API Key
            </Button>
          ) : null}
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--qm-border)] bg-[var(--qm-bg-secondary)]/70 text-[var(--qm-text-secondary)]">
                  <th className="px-4 py-3 font-semibold">Label</th>
                  <th className="px-3 py-3 font-semibold">Provider</th>
                  <th className="px-3 py-3 font-semibold">Model</th>
                  <th className="px-3 py-3 font-semibold">Masked Key</th>
                  <th className="px-3 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 text-right font-semibold">Calls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--qm-border)]">
                {keys.map((k) => (
                  <tr key={k.id}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2 font-medium text-[var(--qm-text)]">
                        {k.label}
                        {k.active ? <Badge variant="accent">Default</Badge> : null}
                      </div>
                      <div
                        title={k.keyFingerprint}
                        className="max-w-[140px] truncate font-mono text-[10px] text-[var(--qm-text-muted)] sm:max-w-[240px]"
                      >
                        {k.keyFingerprint}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-[var(--qm-text-secondary)]">{k.providerType}</td>
                    <td className="px-3 py-3 font-mono text-[var(--qm-text-secondary)]">{k.modelName}</td>
                    <td className="px-3 py-3 font-mono text-[var(--qm-text-muted)]">{k.maskedHint}</td>
                    <td className="px-3 py-3">
                      <Badge variant={k.status === "ACTIVE" ? "teal" : "default"}>
                        {k.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-[var(--qm-text)]">
                      {k.usageCount}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {workspaceId ? (
        <ByokVaultDialog
          open={vaultOpen}
          onOpenChange={setVaultOpen}
          workspaceId={workspaceId}
          getIdToken={getIdToken}
          onKeysChanged={setKeys}
        />
      ) : null}
    </EnterpriseShell>
  );
}
