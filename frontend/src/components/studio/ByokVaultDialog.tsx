import { useCallback, useEffect, useState, type FormEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Clock,
  Cpu,
  Fingerprint,
  History,
  KeyRound,
  Loader2,
  Plus,
  RefreshCw,
  RotateCw,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Dialog, DialogContent } from "../ui/dialog";
import { Select } from "../ui/select";
import { Skeleton } from "../ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../ui/tabs";
import {
  activateByokKey,
  createByokKey,
  discoverLocalAiRuntimes,
  fetchByokKeyHistory,
  listByokKeys,
  revokeByokKey,
  rotateByokKey,
} from "../../services/studioApi";
import { evaluateLocalModelHealth } from "../../lib/localAiHealth";
import type {
  ByokCredentialDto,
  ByokHistoryResponse,
  ByokProviderType,
  LocalRuntimeStatus,
} from "../../types/api";

function formatUptime(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ${mins % 60}m`;
  const days = Math.floor(hours / 24);
  return `${days}d ${hours % 24}h`;
}

function formatRelative(iso: string | null): string {
  if (!iso) return "Never used";
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return "Just now";
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return new Date(iso).toLocaleString();
}

const EVENT_LABELS: Record<string, string> = {
  KEY_CREATED: "Key Created & Encrypted",
  KEY_ACTIVATED: "Set as Active Default",
  KEY_ROTATED: "Key Rotated (Re-encrypted)",
  KEY_REVOKED: "Key Revoked & Wiped",
  INFERENCE_USED: "SQL Generation Call",
  INFERENCE_FAILED: "Provider Call Failed",
};

interface ByokVaultDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workspaceId: string;
  getIdToken: () => Promise<string>;
  onKeysChanged: (keys: ByokCredentialDto[]) => void;
}

export function ByokVaultDialog({
  open,
  onOpenChange,
  workspaceId,
  getIdToken,
  onKeysChanged,
}: ByokVaultDialogProps) {
  const [tab, setTab] = useState<"keys" | "local" | "add" | "history">("keys");
  const prefersReducedMotion = useReducedMotion();
  const [keys, setKeys] = useState<ByokCredentialDto[]>([]);
  const [localRuntimes, setLocalRuntimes] = useState<LocalRuntimeStatus[] | null>(null);
  const [localScanning, setLocalScanning] = useState(false);
  const [localActivatingModel, setLocalActivatingModel] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [label, setLabel] = useState("");
  const [providerType, setProviderType] = useState<ByokProviderType>("GEMINI");
  const [modelName, setModelName] = useState("gemini-2.5-flash");
  const [baseUrl, setBaseUrl] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [setAsActive, setSetAsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const [rotatingId, setRotatingId] = useState<string | null>(null);
  const [rotateKeyInput, setRotateKeyInput] = useState("");
  const [rotateBusy, setRotateBusy] = useState(false);

  const [historyLoading, setHistoryLoading] = useState(false);
  const [history, setHistory] = useState<ByokHistoryResponse | null>(null);
  const [busyKeyId, setBusyKeyId] = useState<string | null>(null);

  const loadKeys = useCallback(async () => {
    if (!workspaceId) return;
    setLoading(true);
    setError(null);
    try {
      const token = await getIdToken();
      const loaded = await listByokKeys(token, workspaceId);
      setKeys(loaded);
      onKeysChanged(loaded);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load saved API keys.");
    } finally {
      setLoading(false);
    }
  }, [workspaceId, getIdToken, onKeysChanged]);

  const scanLocalModels = useCallback(async () => {
    setLocalScanning(true);
    setError(null);
    try {
      const token = await getIdToken();
      const found = await discoverLocalAiRuntimes(token);
      setLocalRuntimes(found);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to scan local AI servers.");
    } finally {
      setLocalScanning(false);
    }
  }, [getIdToken]);

  async function handleSelectLocalModel(runtime: LocalRuntimeStatus, model: string) {
    setLocalActivatingModel(`${runtime.id}:${model}`);
    setError(null);
    setNotice(null);
    try {
      const token = await getIdToken();
      const existing = keys.find(
        (k) =>
          k.status === "ACTIVE" &&
          k.providerType === "LOCAL_OPENAI" &&
          k.modelName === model &&
          k.baseUrl === runtime.baseUrl,
      );
      if (existing) {
        await activateByokKey(token, workspaceId, existing.id);
        setNotice(`Switched active model to local ${runtime.name}: ${model}.`);
      } else {
        await createByokKey(token, workspaceId, {
          label: `${runtime.name} · ${model}`,
          providerType: "LOCAL_OPENAI",
          baseUrl: runtime.baseUrl,
          modelName: model,
          apiKey: "local-no-key",
          setAsActive: true,
        });
        setNotice(`Connected local ${runtime.name} model "${model}" — 100% private on this PC.`);
      }
      await loadKeys();
      setTab("keys");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to connect local model.");
    } finally {
      setLocalActivatingModel(null);
    }
  }

  useEffect(() => {
    if (open) {
      setNotice(null);
      void loadKeys();
      void scanLocalModels();
    }
  }, [open, loadKeys, scanLocalModels]);

  useEffect(() => {
    if (open && tab === "local") {
      void scanLocalModels();
    }
  }, [open, tab, scanLocalModels]);

  async function handleAddKey(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!label.trim() || !modelName.trim() || !apiKey.trim()) {
      setError("Label, model identifier, and API key are required.");
      return;
    }
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const token = await getIdToken();
      const created = await createByokKey(token, workspaceId, {
        label: label.trim(),
        providerType,
        modelName: modelName.trim(),
        baseUrl: baseUrl.trim() || undefined,
        apiKey: apiKey.trim(),
        setAsActive,
      });
      setApiKey("");
      setLabel("");
      setBaseUrl("");
      setNotice(`Saved "${created.label}" encrypted with AES-256-GCM.`);
      await loadKeys();
      setTab("keys");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save API key.");
    } finally {
      setSaving(false);
    }
  }

  async function handleActivate(credentialId: string) {
    setBusyKeyId(credentialId);
    setError(null);
    setNotice(null);
    try {
      const token = await getIdToken();
      const updated = await activateByokKey(token, workspaceId, credentialId);
      setNotice(`"${updated.label}" is now the active API key for this workspace.`);
      await loadKeys();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to activate key.");
    } finally {
      setBusyKeyId(null);
    }
  }

  async function handleRotateSubmit(credentialId: string) {
    if (!rotateKeyInput.trim()) {
      setError("Enter the new API key before rotating.");
      return;
    }
    setRotateBusy(true);
    setError(null);
    setNotice(null);
    try {
      const token = await getIdToken();
      const updated = await rotateByokKey(token, workspaceId, credentialId, {
        apiKey: rotateKeyInput.trim(),
      });
      setRotateKeyInput("");
      setRotatingId(null);
      setNotice(`Rotated "${updated.label}" — new fingerprint recorded.`);
      await loadKeys();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to rotate key.");
    } finally {
      setRotateBusy(false);
    }
  }

  async function handleRevoke(cred: ByokCredentialDto) {
    setBusyKeyId(cred.id);
    setError(null);
    setNotice(null);
    try {
      const token = await getIdToken();
      await revokeByokKey(token, workspaceId, cred.id);
      setNotice(`Revoked "${cred.label}" and wiped encrypted secret.`);
      await loadKeys();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to revoke key.");
    } finally {
      setBusyKeyId(null);
    }
  }

  async function handleOpenHistory(cred: ByokCredentialDto) {
    setTab("history");
    setHistoryLoading(true);
    setHistory(null);
    setError(null);
    try {
      const token = await getIdToken();
      const data = await fetchByokKeyHistory(token, workspaceId, cred.id);
      setHistory(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load key usage history.");
    } finally {
      setHistoryLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title="Workspace API Key Vault (BYOK)"
        description="Keys are encrypted at rest using AES-256-GCM bound to this workspace. Plaintext keys are never logged or returned."
        className="max-w-2xl"
      >
        <div className="space-y-4">
          {error ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-[var(--qm-error)]/30 bg-[var(--qm-error-soft)] p-3 text-xs text-[var(--qm-error)]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          ) : null}

          {notice ? (
            <div className="flex items-center gap-2 rounded-lg border border-[var(--qm-success)]/30 bg-[var(--qm-success-soft)] p-3 text-xs text-[var(--qm-success)]">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{notice}</span>
            </div>
          ) : null}

          <Tabs value={tab} onValueChange={(v) => setTab(v as "keys" | "local" | "add" | "history")}>
            <TabsList className="grid w-full grid-cols-4">
              <TabsTrigger value="keys" className="justify-center">
                <KeyRound className="h-3.5 w-3.5" />
                Saved ({keys.filter((k) => k.status === "ACTIVE").length})
              </TabsTrigger>
              <TabsTrigger value="local" className="justify-center">
                <Cpu className="h-3.5 w-3.5" />
                Local AI
              </TabsTrigger>
              <TabsTrigger value="add" className="justify-center">
                <Plus className="h-3.5 w-3.5" />
                Add Key
              </TabsTrigger>
              <TabsTrigger value="history" className="justify-center" disabled={!history && !historyLoading}>
                <History className="h-3.5 w-3.5" />
                History
              </TabsTrigger>
            </TabsList>

            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={tab}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? undefined : { opacity: 0, y: -4 }}
                transition={{ duration: 0.16, ease: "easeOut" }}
              >
            <TabsContent value="keys" className="max-h-[420px] space-y-2.5 overflow-y-auto pr-1 pt-1">
              {loading ? (
                <div role="status" aria-busy="true" className="space-y-2.5">
                  <span className="sr-only">Loading saved API keys...</span>
                  <Skeleton className="h-24 w-full rounded-lg" />
                  <Skeleton className="h-24 w-full rounded-lg" />
                </div>
              ) : keys.length === 0 ? (
                <div className="rounded-lg border border-dashed border-[var(--qm-border-strong)] bg-[var(--qm-surface)] p-8 text-center">
                  <ShieldCheck className="mx-auto mb-2.5 h-7 w-7 text-[var(--qm-accent)]" />
                  <p className="text-sm font-medium text-[var(--qm-text)]">No saved API keys yet</p>
                  <p className="mx-auto mt-1 max-w-sm text-xs text-[var(--qm-text-secondary)]">
                    Save your Gemini or OpenAI-compatible key once. Every call is recorded in an immutable per-key audit history.
                  </p>
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    className="mt-4"
                    onClick={() => setTab("add")}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add First API Key
                  </Button>
                </div>
              ) : (
                keys.map((cred) => {
                  const isRevoked = cred.status === "REVOKED";
                  const isBusy = busyKeyId === cred.id;
                  const isLocalModel = cred.providerType === "LOCAL_OPENAI";
                  const localHealth = evaluateLocalModelHealth(cred, localRuntimes, localScanning);
                  const isLocalUnhealthy =
                    isLocalModel &&
                    !isRevoked &&
                    (localHealth.state === "offline" || localHealth.state === "model_missing");

                  return (
                    <div
                      key={cred.id}
                      className={`rounded-lg border p-3.5 transition-colors ${
                        isLocalUnhealthy && cred.active
                          ? "border-[var(--qm-warning)]/55 bg-[var(--qm-warning-soft)]"
                          : cred.active
                            ? "border-[var(--qm-success)]/45 bg-[var(--qm-success-soft)]"
                            : "border-[var(--qm-border)] bg-[var(--qm-surface)]"
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold text-[var(--qm-text)]">
                              {cred.label}
                            </span>
                            <Badge
                              variant={
                                isRevoked
                                  ? "default"
                                  : isLocalUnhealthy && cred.active
                                    ? "amber"
                                    : cred.active
                                      ? "teal"
                                      : "accent"
                              }
                            >
                              {isRevoked
                                ? "REVOKED"
                                : isLocalUnhealthy && cred.active
                                  ? "SELECTED (OFFLINE)"
                                  : cred.active
                                    ? "ACTIVE DEFAULT"
                                    : "STANDBY"}
                            </Badge>
                            {isLocalModel && !isRevoked ? (
                              <span
                                className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                                  localHealth.state === "online"
                                    ? "border-[var(--qm-success)]/40 bg-[var(--qm-surface-elevated)] text-[var(--qm-success)]"
                                    : localHealth.state === "checking"
                                      ? "border-[var(--qm-border)] bg-[var(--qm-surface-elevated)] text-[var(--qm-text-secondary)]"
                                      : "border-[var(--qm-error)]/40 bg-[var(--qm-error-soft)] text-[var(--qm-error)]"
                                }`}
                              >
                                <span
                                  className={`h-1.5 w-1.5 rounded-full ${
                                    localHealth.state === "online"
                                      ? "bg-[var(--qm-success)]"
                                      : localHealth.state === "checking"
                                        ? "animate-pulse bg-[var(--qm-accent)]"
                                        : "bg-[var(--qm-error)]"
                                  }`}
                                />
                                {localHealth.state === "online"
                                  ? "Runtime Online"
                                  : localHealth.state === "checking"
                                    ? "Checking…"
                                    : localHealth.state === "model_missing"
                                      ? "Model Missing"
                                      : "Server Offline"}
                              </span>
                            ) : null}
                          </div>
                          <p className="mt-1 font-mono text-xs text-[var(--qm-text-secondary)]">
                            {cred.providerType} · {cred.modelName} ·{" "}
                            <span className="text-[var(--qm-text)]">{cred.maskedHint}</span>
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => void handleOpenHistory(cred)}
                          >
                            <History className="h-3.5 w-3.5" />
                            History
                          </Button>
                          {!isRevoked && !cred.active ? (
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              disabled={isBusy}
                              onClick={() => void handleActivate(cred.id)}
                            >
                              Set Active
                            </Button>
                          ) : null}
                          {!isRevoked ? (
                            <>
                              {isLocalModel ? (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  disabled={localScanning}
                                  onClick={() => void scanLocalModels()}
                                  aria-label={`Re-check local model ${cred.label}`}
                                  title="Re-check local server status"
                                >
                                  <RefreshCw
                                    className={`h-3.5 w-3.5 ${localScanning ? "animate-spin" : ""}`}
                                  />
                                </Button>
                              ) : (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => {
                                    setRotatingId(rotatingId === cred.id ? null : cred.id);
                                    setRotateKeyInput("");
                                  }}
                                  aria-label={`Rotate key ${cred.label}`}
                                >
                                  <RotateCw className="h-3.5 w-3.5" />
                                </Button>
                              )}
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                disabled={isBusy}
                                onClick={() => void handleRevoke(cred)}
                                aria-label={`Revoke key ${cred.label}`}
                                className="text-[var(--qm-error)] hover:bg-[var(--qm-error-soft)]"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </>
                          ) : null}
                        </div>
                      </div>

                      {isLocalUnhealthy ? (
                        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-md border border-[var(--qm-warning)]/35 bg-[var(--qm-surface-elevated)] px-3 py-2 text-xs text-[var(--qm-text)]">
                          <span className="flex items-center gap-2">
                            <AlertCircle className="h-3.5 w-3.5 shrink-0 text-[var(--qm-warning)]" />
                            <span>
                              {localHealth.state === "model_missing"
                                ? `${localHealth.runtimeName} is running, but "${cred.modelName}" is not installed.`
                                : `${localHealth.runtimeName} is currently offline on this PC${
                                    cred.lastUsedAt ? ` (last active ${formatRelative(cred.lastUsedAt)})` : ""
                                  }. Start ${localHealth.runtimeName} or switch models.`}
                            </span>
                          </span>
                          <div className="flex items-center gap-1.5">
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              disabled={localScanning}
                              onClick={() => void scanLocalModels()}
                              className="h-7 px-2.5 text-[11px]"
                            >
                              Re-check
                            </Button>
                            <Button
                              type="button"
                              variant="primary"
                              size="sm"
                              onClick={() => setTab("local")}
                              className="h-7 px-2.5 text-[11px]"
                            >
                              Local AI Tab
                            </Button>
                          </div>
                        </div>
                      ) : null}

                      <div className="mt-3 grid grid-cols-2 gap-2 border-t border-[var(--qm-border)] pt-2.5 text-xs sm:grid-cols-4">
                        <div>
                          <span className="flex items-center gap-1 text-[var(--qm-text-secondary)]">
                            {isLocalModel ? (
                              <>
                                <Cpu className="h-3 w-3" /> Runtime
                              </>
                            ) : (
                              <>
                                <Clock className="h-3 w-3" /> Added
                              </>
                            )}
                          </span>
                          {isLocalModel ? (
                            <span
                              className={`font-medium ${
                                localHealth.state === "online"
                                  ? "text-[var(--qm-success)]"
                                  : localHealth.state === "checking"
                                    ? "text-[var(--qm-text-secondary)]"
                                    : "text-[var(--qm-error)]"
                              }`}
                            >
                              {localHealth.state === "online"
                                ? `${localHealth.runtimeName} Online`
                                : localHealth.state === "checking"
                                  ? "Probing…"
                                  : localHealth.state === "model_missing"
                                    ? "Model Missing"
                                    : "Offline"}
                            </span>
                          ) : (
                            <span className="font-mono text-[var(--qm-text)]">
                              {formatUptime(cred.uptimeSeconds)} ago
                            </span>
                          )}
                        </div>
                        <div>
                          <span className="flex items-center gap-1 text-[var(--qm-text-secondary)]">
                            <Activity className="h-3 w-3" /> Calls
                          </span>
                          <span className="font-mono text-[var(--qm-text)]">{cred.usageCount}</span>
                        </div>
                        <div>
                          <span className="text-[var(--qm-text-secondary)]">Last Used</span>
                          <span className="block truncate text-[var(--qm-text)]">
                            {formatRelative(cred.lastUsedAt)}
                          </span>
                        </div>
                        <div>
                          <span className="flex items-center gap-1 text-[var(--qm-text-secondary)]">
                            <Fingerprint className="h-3 w-3" /> SHA-256
                          </span>
                          <span
                            className="block truncate font-mono text-[var(--qm-text-secondary)]"
                            title={cred.keyFingerprint}
                          >
                            {cred.keyFingerprint.slice(0, 12)}…
                          </span>
                        </div>
                      </div>

                      {rotatingId === cred.id ? (
                        <div className="mt-3 flex gap-2 border-t border-[var(--qm-border)] pt-3">
                          <input
                            type="password"
                            value={rotateKeyInput}
                            onChange={(e) => setRotateKeyInput(e.target.value)}
                            placeholder="Paste new API key to rotate..."
                            className="qm-input flex-1 px-3 py-1.5 text-xs"
                          />
                          <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            disabled={rotateBusy}
                            onClick={() => void handleRotateSubmit(cred.id)}
                          >
                            {rotateBusy ? "Rotating..." : "Save Rotation"}
                          </Button>
                        </div>
                      ) : null}
                    </div>
                  );
                })
              )}
            </TabsContent>

            <TabsContent value="local" className="max-h-[420px] space-y-3 overflow-y-auto pr-1 pt-1">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs text-[var(--qm-text-secondary)]">
                  Auto-detects models running locally via Ollama or LM Studio. No API key needed — prompts never leave your PC.
                </p>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={localScanning}
                  onClick={() => void scanLocalModels()}
                  className="shrink-0"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${localScanning ? "animate-spin" : ""}`} />
                  Scan
                </Button>
              </div>

              {localScanning || localRuntimes === null ? (
                <div role="status" aria-busy="true" className="space-y-2.5">
                  <span className="sr-only">Scanning for local AI runtimes...</span>
                  <Skeleton className="h-20 w-full rounded-lg" />
                  <Skeleton className="h-20 w-full rounded-lg" />
                </div>
              ) : (
                localRuntimes.map((runtime) => (
                  <div
                    key={runtime.id}
                    className="rounded-lg border border-[var(--qm-border)] bg-[var(--qm-surface)] p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="text-sm font-semibold text-[var(--qm-text)]">
                          {runtime.name}
                        </span>
                        <p className="font-mono text-[11px] text-[var(--qm-text-muted)]">
                          {runtime.baseUrl}
                        </p>
                      </div>
                      <Badge variant={runtime.running ? "teal" : "default"}>
                        {runtime.running
                          ? `Running · ${runtime.models.length} model${runtime.models.length === 1 ? "" : "s"}`
                          : "Not detected"}
                      </Badge>
                    </div>

                    {runtime.running ? (
                      runtime.models.length === 0 ? (
                        <p className="mt-2.5 text-xs text-[var(--qm-text-secondary)]">
                          Server is running, but no models are installed yet. Pull a model (e.g.{" "}
                          <code className="font-mono">ollama pull qwen2.5-coder:7b</code>) and click Scan.
                        </p>
                      ) : (
                        <div className="mt-3 grid gap-2 sm:grid-cols-2">
                          {runtime.models.map((model) => {
                            const keyId = `${runtime.id}:${model}`;
                            const isActiveModel = keys.some(
                              (k) =>
                                k.status === "ACTIVE" &&
                                k.active &&
                                k.providerType === "LOCAL_OPENAI" &&
                                k.modelName === model &&
                                k.baseUrl === runtime.baseUrl,
                            );
                            return (
                              <div
                                key={model}
                                className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 ${
                                  isActiveModel
                                    ? "border-[var(--qm-success)]/45 bg-[var(--qm-success-soft)]"
                                    : "border-[var(--qm-border)] bg-[var(--qm-surface-elevated)]"
                                }`}
                              >
                                <span className="truncate font-mono text-xs text-[var(--qm-text)]" title={model}>
                                  {model}
                                </span>
                                <Button
                                  type="button"
                                  variant={isActiveModel ? "teal" : "primary"}
                                  size="sm"
                                  disabled={localActivatingModel === keyId}
                                  onClick={() => void handleSelectLocalModel(runtime, model)}
                                  className="h-7 shrink-0 px-2.5 text-[11px]"
                                >
                                  {isActiveModel
                                    ? "Active"
                                    : localActivatingModel === keyId
                                      ? "Connecting..."
                                      : "Use"}
                                </Button>
                              </div>
                            );
                          })}
                        </div>
                      )
                    ) : (
                      <p className="mt-2 text-xs text-[var(--qm-text-muted)]">
                        Start {runtime.name} on your PC and click <strong>Scan</strong> to select a model.
                      </p>
                    )}
                  </div>
                ))
              )}
            </TabsContent>

            <TabsContent value="add" className="pt-1">
              <form onSubmit={handleAddKey} className="space-y-3.5">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="vault-label" className="mb-1 block text-xs font-medium text-[var(--qm-text-secondary)]">
                      Key Label
                    </label>
                    <input
                      id="vault-label"
                      type="text"
                      value={label}
                      onChange={(e) => setLabel(e.target.value)}
                      placeholder="e.g. Gemini Flash Prod"
                      className="qm-input px-3 py-1.5"
                    />
                  </div>
                  <div>
                    <label htmlFor="vault-provider" className="mb-1 block text-xs font-medium text-[var(--qm-text-secondary)]">
                      Provider Type
                    </label>
                    <Select<ByokProviderType>
                      id="vault-provider"
                      value={providerType}
                      onValueChange={(next) => {
                        setProviderType(next);
                        setModelName(next === "GEMINI" ? "gemini-2.5-flash" : "gpt-4o-mini");
                      }}
                      options={[
                        {
                          value: "GEMINI",
                          label: "Google Gemini (:generateContent)",
                          description: "Native Gemini API endpoint",
                        },
                        {
                          value: "OPENAI_COMPATIBLE",
                          label: "OpenAI-Compatible (/chat/completions)",
                          description: "OpenAI, Azure, Groq, or custom compatible APIs",
                        },
                      ]}
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="vault-model" className="mb-1 block text-xs font-medium text-[var(--qm-text-secondary)]">
                      Model Identifier
                    </label>
                    <input
                      id="vault-model"
                      type="text"
                      value={modelName}
                      onChange={(e) => setModelName(e.target.value)}
                      placeholder="gemini-2.5-flash"
                      className="qm-input px-3 py-1.5"
                    />
                  </div>
                  <div>
                    <label htmlFor="vault-url" className="mb-1 block text-xs font-medium text-[var(--qm-text-secondary)]">
                      Custom Base URL (optional)
                    </label>
                    <input
                      id="vault-url"
                      type="text"
                      value={baseUrl}
                      onChange={(e) => setBaseUrl(e.target.value)}
                      placeholder={
                        providerType === "GEMINI"
                          ? "https://generativelanguage.googleapis.com/v1beta"
                          : "https://api.openai.com/v1"
                      }
                      className="qm-input px-3 py-1.5"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="vault-key" className="mb-1 block text-xs font-medium text-[var(--qm-text-secondary)]">
                    API Key
                  </label>
                  <input
                    id="vault-key"
                    type="password"
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    placeholder={providerType === "GEMINI" ? "AIza..." : "sk-..."}
                    className="qm-input px-3 py-1.5"
                  />
                  <p className="mt-1 text-xs text-[var(--qm-text-muted)]">
                    Encrypted immediately on the backend with AES-256-GCM bound to this workspace ID.
                  </p>
                </div>

                <label className="flex items-center gap-2 text-xs text-[var(--qm-text-secondary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={setAsActive}
                    onChange={(e) => setSetAsActive(e.target.checked)}
                    className="rounded border-[var(--qm-border-strong)] accent-[var(--qm-accent)]"
                  />
                  Set as active default key for this workspace
                </label>

                <div className="flex justify-end gap-2 pt-2">
                  <Button type="button" variant="ghost" size="sm" onClick={() => setTab("keys")}>
                    Cancel
                  </Button>
                  <Button type="submit" variant="primary" size="sm" disabled={saving}>
                    {saving ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Encrypting...
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="h-3.5 w-3.5" />
                        Save Encrypted Key
                      </>
                    )}
                  </Button>
                </div>
              </form>
            </TabsContent>

            <TabsContent value="history" className="max-h-[420px] space-y-3 overflow-y-auto pr-1 pt-1">
              {historyLoading ? (
                <div role="status" aria-busy="true" className="space-y-2.5">
                  <span className="sr-only">Loading usage history...</span>
                  <Skeleton className="h-16 w-full rounded-lg" />
                  <Skeleton className="h-12 w-full rounded-lg" />
                  <Skeleton className="h-12 w-full rounded-lg" />
                </div>
              ) : history ? (
                <>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    <div className="rounded-lg border border-[var(--qm-border)] bg-[var(--qm-surface)] p-2.5 text-xs">
                      <div className="text-[var(--qm-text-secondary)]">Uptime</div>
                      <div className="mt-0.5 font-mono font-semibold text-[var(--qm-text)]">
                        {formatUptime(history.credential.uptimeSeconds)}
                      </div>
                    </div>
                    <div className="rounded-lg border border-[var(--qm-border)] bg-[var(--qm-surface)] p-2.5 text-xs">
                      <div className="text-[var(--qm-text-secondary)]">Last Used</div>
                      <div className="mt-0.5 truncate font-medium text-[var(--qm-text)]">
                        {formatRelative(history.credential.lastUsedAt)}
                      </div>
                    </div>
                    <div className="rounded-lg border border-[var(--qm-border)] bg-[var(--qm-surface)] p-2.5 text-xs">
                      <div className="text-[var(--qm-text-secondary)]">Succeeded</div>
                      <div className="mt-0.5 font-mono font-semibold text-[var(--qm-success)]">
                        {history.successCount}
                      </div>
                    </div>
                    <div className="rounded-lg border border-[var(--qm-border)] bg-[var(--qm-surface)] p-2.5 text-xs">
                      <div className="text-[var(--qm-text-secondary)]">Failed</div>
                      <div className="mt-0.5 font-mono font-semibold text-[var(--qm-error)]">
                        {history.failedCount}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-lg border border-[var(--qm-border)] bg-[var(--qm-surface)] px-3 py-2 text-xs">
                    <span className="text-[var(--qm-text-secondary)]">SHA-256 Fingerprint: </span>
                    <span className="font-mono text-[var(--qm-text)] break-all">
                      {history.credential.keyFingerprint}
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    {history.events.length === 0 ? (
                      <p className="py-4 text-center text-xs text-[var(--qm-text-secondary)]">
                        No usage events recorded yet.
                      </p>
                    ) : (
                      history.events.map((ev) => (
                        <div
                          key={ev.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--qm-border)] bg-[var(--qm-surface)] px-3 py-2 text-xs"
                        >
                          <div className="min-w-0">
                            <span className="font-medium text-[var(--qm-text)]">
                              {EVENT_LABELS[ev.eventType] ?? ev.eventType}
                            </span>
                            <div className="mt-0.5 flex flex-wrap items-center gap-2 font-mono text-xs text-[var(--qm-text-secondary)]">
                              {ev.modelName ? <span>{ev.modelName}</span> : null}
                              {ev.latencyMs !== null ? <span>{ev.latencyMs}ms</span> : null}
                              {ev.errorCode ? (
                                <span className="text-[var(--qm-error)]">{ev.errorCode}</span>
                              ) : null}
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <Badge variant={ev.outcome === "SUCCEEDED" ? "teal" : "amber"}>
                              {ev.outcome}
                            </Badge>
                            <span className="text-xs text-[var(--qm-text-secondary)]">
                              {new Date(ev.createdAt).toLocaleString()}
                            </span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </>
              ) : null}
            </TabsContent>
              </motion.div>
            </AnimatePresence>
          </Tabs>
        </div>
      </DialogContent>
    </Dialog>
  );
}
