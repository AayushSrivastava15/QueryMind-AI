import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  Check,
  Cpu,
  ExternalLink,
  Layers,
  Loader2,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { EnterpriseShell } from "../components/layout/EnterpriseShell";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import { Card } from "../components/ui/card";
import { Select } from "../components/ui/select";
import { LOCAL_RUNTIMES_INFO } from "../data/modelCatalogue";
import { useAuth } from "../features/auth/AuthContext";
import { evaluateLocalModelHealth } from "../lib/localAiHealth";
import { getLastWorkspaceId, setLastWorkspaceId } from "../lib/workspacePrefs";
import {
  activateByokKey,
  createByokKey,
  discoverLocalAiRuntimes,
  listByokKeys,
  revokeByokKey,
} from "../services/studioApi";
import { listWorkspaces } from "../services/workspaceApi";
import type {
  ByokCredentialDto,
  LocalRuntimeStatus,
  WorkspaceDto,
} from "../types/api";

export function LocalAiPage() {
  const { getIdToken } = useAuth();
  const [workspaces, setWorkspaces] = useState<WorkspaceDto[]>([]);
  const [workspaceId, setWorkspaceId] = useState(() => getLastWorkspaceId());
  const [runtimes, setRuntimes] = useState<LocalRuntimeStatus[] | null>(null);
  const [credentials, setCredentials] = useState<ByokCredentialDto[]>([]);
  const [scanning, setScanning] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadKeysForWorkspace = useCallback(
    async (wsId: string) => {
      if (!wsId) {
        setCredentials([]);
        return;
      }
      try {
        const token = await getIdToken();
        const items = await listByokKeys(token, wsId);
        setCredentials(items);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load local model connections.");
      }
    },
    [getIdToken],
  );

  const testRuntimes = useCallback(async () => {
    setScanning(true);
    setError(null);
    setNotice(null);
    try {
      const token = await getIdToken();
      const result = await discoverLocalAiRuntimes(token);
      setRuntimes(result);
    } catch (err) {
      setRuntimes([]);
      setError(
        err instanceof Error
          ? err.message
          : "Unable to probe local AI runtimes on localhost.",
      );
    } finally {
      setScanning(false);
    }
  }, [getIdToken]);

  useEffect(() => {
    void (async () => {
      try {
        const token = await getIdToken();
        const items = await listWorkspaces(token);
        setWorkspaces(items);
        const preferred =
          items.find((w) => w.id === workspaceId)?.id ?? items[0]?.id ?? "";
        if (preferred) {
          setWorkspaceId(preferred);
          await loadKeysForWorkspace(preferred);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Unable to load workspaces.");
      }
    })();
    void testRuntimes();
  }, [getIdToken, loadKeysForWorkspace, testRuntimes]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleUseModel = async (rt: LocalRuntimeStatus, modelName: string) => {
    if (!workspaceId) {
      setError("Select a workspace before setting a default local model.");
      return;
    }
    const key = `${rt.id}:${modelName}`;
    setBusyId(key);
    setError(null);
    setNotice(null);
    try {
      const token = await getIdToken();
      const existing = credentials.find(
        (c) =>
          c.status === "ACTIVE" &&
          c.providerType === "LOCAL_OPENAI" &&
          c.modelName.toLowerCase() === modelName.toLowerCase() &&
          (c.baseUrl ?? "").replace(/\/+$/, "").toLowerCase() ===
            rt.baseUrl.replace(/\/+$/, "").toLowerCase(),
      );
      if (existing) {
        await activateByokKey(token, workspaceId, existing.id);
      } else {
        await createByokKey(token, workspaceId, {
          label: `${rt.name} · ${modelName}`,
          providerType: "LOCAL_OPENAI",
          baseUrl: rt.baseUrl,
          modelName,
          apiKey: "local-no-key",
          setAsActive: true,
        });
      }
      await loadKeysForWorkspace(workspaceId);
      setNotice(`${modelName} (${rt.name}) is now the default local model for this workspace.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to connect model.");
    } finally {
      setBusyId(null);
    }
  };

  const handleActivate = async (cred: ByokCredentialDto) => {
    if (!workspaceId) return;
    setBusyId(`activate:${cred.id}`);
    setError(null);
    try {
      const token = await getIdToken();
      await activateByokKey(token, workspaceId, cred.id);
      await loadKeysForWorkspace(workspaceId);
      setNotice(`${cred.modelName} set as active default.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to activate model.");
    } finally {
      setBusyId(null);
    }
  };

  const handleRevoke = async (cred: ByokCredentialDto) => {
    if (!workspaceId) return;
    setBusyId(`revoke:${cred.id}`);
    setError(null);
    try {
      const token = await getIdToken();
      await revokeByokKey(token, workspaceId, cred.id);
      await loadKeysForWorkspace(workspaceId);
      setNotice(`Removed connection to ${cred.modelName}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to remove connection.");
    } finally {
      setBusyId(null);
    }
  };

  const localCredentials = credentials.filter(
    (c) => c.providerType === "LOCAL_OPENAI" && c.status === "ACTIVE",
  );

  return (
    <EnterpriseShell
      breadcrumb="Local AI"
      headerAction={
        <Link
          to="/models"
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--qm-border)] bg-[var(--qm-surface-elevated)] px-3 text-xs font-medium text-[var(--qm-text)] hover:border-[var(--qm-accent)]"
        >
          <Layers className="h-3.5 w-3.5" />
          Browse Model Catalogue
        </Link>
      }
    >
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--qm-text)]">
            Local AI
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[var(--qm-text-secondary)]">
            Manage local inference runtimes, verify connectivity, and choose the default local model for each workspace.
          </p>
        </div>

        <Button
          variant="secondary"
          size="sm"
          onClick={() => void testRuntimes()}
          disabled={scanning}
        >
          {scanning ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <RefreshCw className="h-3.5 w-3.5" />
          )}
          Test &amp; Refresh Runtimes
        </Button>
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

      {notice ? (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-[var(--qm-success)]/30 bg-[var(--qm-success-soft)] p-3 text-xs text-[var(--qm-success)]">
          <Check className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      ) : null}

      {/* Runtime Connection Status Cards */}
      <div className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        {LOCAL_RUNTIMES_INFO.map((guide) => {
          const live = runtimes?.find((r) => r.id === guide.id) ?? null;
          const isOnline = Boolean(live?.running);
          return (
            <Card key={guide.id} className="p-5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--qm-border)] bg-[var(--qm-bg-secondary)] text-[var(--qm-accent)]">
                    <Cpu className="h-4 w-4" />
                  </div>
                  <div>
                    <h2 className="text-sm font-semibold text-[var(--qm-text)]">
                      {guide.name}
                    </h2>
                    <p className="font-mono text-[11px] text-[var(--qm-text-muted)]">
                      {guide.baseUrl}
                    </p>
                  </div>
                </div>
                <Badge variant={scanning && !runtimes ? "default" : isOnline ? "teal" : "amber"}>
                  {scanning && !runtimes ? "Checking..." : isOnline ? "Connected" : "Offline"}
                </Badge>
              </div>

              <p className="mt-3 text-xs text-[var(--qm-text-secondary)]">
                {guide.description}
              </p>

              {isOnline && live ? (
                <div className="mt-3.5 space-y-2 border-t border-[var(--qm-border)] pt-3">
                  <p className="text-xs font-medium text-[var(--qm-text)]">
                    Detected models ({live.models.length})
                  </p>
                  {live.models.length === 0 ? (
                    <p className="text-xs text-[var(--qm-text-muted)]">
                      No models loaded yet. Visit Model Catalogue for recommended tags.
                    </p>
                  ) : (
                    <ul className="space-y-1.5">
                      {live.models.map((m) => {
                        const busy = busyId === `${live.id}:${m}`;
                        return (
                          <li
                            key={m}
                            className="flex items-center justify-between gap-2 rounded-md border border-[var(--qm-border)] bg-[var(--qm-surface-elevated)] px-3 py-1.5 text-xs"
                          >
                            <span className="truncate font-mono text-[var(--qm-text)]">{m}</span>
                            <Button
                              variant="secondary"
                              size="sm"
                              disabled={busy || !workspaceId}
                              onClick={() => void handleUseModel(live, m)}
                            >
                              {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
                              Set Default
                            </Button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              ) : (
                <div className="mt-3.5 border-t border-[var(--qm-border)] pt-3">
                  <ol className="list-decimal space-y-1 pl-4 text-xs text-[var(--qm-text-muted)]">
                    {guide.steps.slice(0, 3).map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                  </ol>
                  <div className="mt-3 flex gap-3 text-xs">
                    <a
                      href={guide.downloadUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-[var(--qm-accent)] hover:underline"
                    >
                      Download {guide.name}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                    <a
                      href={guide.docsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[var(--qm-text-secondary)] hover:text-[var(--qm-text)]"
                    >
                      Docs
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>
              )}
            </Card>
          );
        })}
      </div>

      {/* Connected Workspace Local Models */}
      <Card className="p-5">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-[var(--qm-text)]">
              Connected Local Models
            </h2>
            <p className="text-xs text-[var(--qm-text-secondary)]">
              Workspace-scoped local endpoints saved in your encrypted vault.
            </p>
          </div>
          <div className="w-full sm:w-64">
            <label
              htmlFor="local-ai-workspace"
              className="mb-1 block text-xs font-medium text-[var(--qm-text-secondary)]"
            >
              Workspace
            </label>
            <Select<string>
              id="local-ai-workspace"
              value={workspaceId}
              onValueChange={(nextId) => {
                setWorkspaceId(nextId);
                setLastWorkspaceId(nextId);
                void loadKeysForWorkspace(nextId);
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

        {localCredentials.length === 0 ? (
          <div className="rounded-lg border border-dashed border-[var(--qm-border)] py-8 text-center">
            <p className="text-sm font-medium text-[var(--qm-text)]">
              No local models connected to this workspace
            </p>
            <p className="mt-1 text-xs text-[var(--qm-text-secondary)]">
              Start Ollama or LM Studio, refresh above, and click Set Default on any detected model.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[var(--qm-border)]">
            {localCredentials.map((cred) => {
              const health = evaluateLocalModelHealth(cred, runtimes, scanning);
              return (
                <div
                  key={cred.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium text-[var(--qm-text)]">
                        {cred.modelName}
                      </span>
                      {cred.active ? <Badge variant="accent">Default</Badge> : null}
                      <Badge
                        variant={
                          health.state === "online"
                            ? "teal"
                            : health.state === "model_missing"
                              ? "amber"
                              : "default"
                        }
                      >
                        {health.state === "online"
                          ? `${health.runtimeName} Online`
                          : health.state === "model_missing"
                            ? "Model missing"
                            : health.state === "checking"
                              ? "Checking"
                              : "Runtime Offline"}
                      </Badge>
                    </div>
                    <p className="mt-0.5 font-mono text-[11px] text-[var(--qm-text-muted)]">
                      {cred.baseUrl}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {!cred.active ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={busyId === `activate:${cred.id}`}
                        onClick={() => void handleActivate(cred)}
                      >
                        Set Default
                      </Button>
                    ) : null}
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={busyId === `revoke:${cred.id}`}
                      onClick={() => void handleRevoke(cred)}
                      className="text-[var(--qm-error)] hover:bg-[var(--qm-error-soft)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </EnterpriseShell>
  );
}
