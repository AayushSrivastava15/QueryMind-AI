import { useCallback, useEffect, useState, type FormEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Clock,
  Fingerprint,
  History,
  KeyRound,
  Loader2,
  Plus,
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
  fetchByokKeyHistory,
  listByokKeys,
  revokeByokKey,
  rotateByokKey,
} from "../../services/studioApi";
import type {
  ByokCredentialDto,
  ByokHistoryResponse,
  ByokProviderType,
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
  const [tab, setTab] = useState<"keys" | "add" | "history">("keys");
  const prefersReducedMotion = useReducedMotion();
  const [keys, setKeys] = useState<ByokCredentialDto[]>([]);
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

  useEffect(() => {
    if (open) {
      setNotice(null);
      void loadKeys();
    }
  }, [open, loadKeys]);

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

          <Tabs value={tab} onValueChange={(v) => setTab(v as "keys" | "add" | "history")}>
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="keys" className="justify-center">
                <KeyRound className="h-3.5 w-3.5" />
                Saved Keys ({keys.filter((k) => k.status === "ACTIVE").length})
              </TabsTrigger>
              <TabsTrigger value="add" className="justify-center">
                <Plus className="h-3.5 w-3.5" />
                Add Key
              </TabsTrigger>
              <TabsTrigger value="history" className="justify-center" disabled={!history && !historyLoading}>
                <History className="h-3.5 w-3.5" />
                Usage History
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
                  return (
                    <div
                      key={cred.id}
                      className={`rounded-lg border p-3.5 ${
                        cred.active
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
                            <Badge variant={isRevoked ? "default" : cred.active ? "teal" : "accent"}>
                              {isRevoked ? "REVOKED" : cred.active ? "ACTIVE DEFAULT" : "STANDBY"}
                            </Badge>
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

                      <div className="mt-3 grid grid-cols-2 gap-2 border-t border-[var(--qm-border)] pt-2.5 text-xs sm:grid-cols-4">
                        <div>
                          <span className="flex items-center gap-1 text-[var(--qm-text-secondary)]">
                            <Clock className="h-3 w-3" /> Uptime
                          </span>
                          <span className="font-mono text-[var(--qm-text)]">
                            {formatUptime(cred.uptimeSeconds)}
                          </span>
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
