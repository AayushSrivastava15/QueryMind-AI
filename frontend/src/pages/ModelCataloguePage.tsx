import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  Check,
  Copy,
  Cpu,
  ExternalLink,
  HardDrive,
  Info,
  Layers,
  Loader2,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import { EnterpriseShell } from "../components/layout/EnterpriseShell";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import { Card } from "../components/ui/card";
import { Dialog, DialogContent } from "../components/ui/dialog";
import { Select } from "../components/ui/select";
import {
  HARDWARE_TIERS,
  LOCAL_RUNTIMES_INFO,
  MODEL_CATALOGUE,
  parseOllamaModelTag,
  type CatalogueModel,
  type ModelLabel,
} from "../data/modelCatalogue";
import { useAuth } from "../features/auth/AuthContext";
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

type CatalogueTab = "recommended" | "all" | "installed" | "compare";

const LABEL_BADGE_VARIANT: Record<ModelLabel, "teal" | "accent" | "default" | "amber"> = {
  Lightweight: "teal",
  Balanced: "accent",
  Advanced: "default",
  "High-resource": "amber",
};

function isValidTab(raw: string | null): raw is CatalogueTab {
  return raw === "recommended" || raw === "all" || raw === "installed" || raw === "compare";
}

export function ModelCataloguePage() {
  const { getIdToken } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get("tab");
  const activeTab: CatalogueTab = isValidTab(rawTab) ? rawTab : "recommended";

  const [searchQuery, setSearchQuery] = useState("");
  const [labelFilter, setLabelFilter] = useState<"ALL" | ModelLabel>("ALL");
  const [familyFilter, setFamilyFilter] = useState("ALL");
  const [runtimeFilter, setRuntimeFilter] = useState<"ALL" | "Ollama" | "LM Studio">("ALL");
  const [selectedModel, setSelectedModel] = useState<CatalogueModel | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([
    "qwen2.5-coder-7b",
    "qwen3-8b",
    "qwen2.5-coder-14b",
  ]);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Installed models real runtime state
  const [workspaces, setWorkspaces] = useState<WorkspaceDto[]>([]);
  const [targetWorkspaceId, setTargetWorkspaceId] = useState(() => getLastWorkspaceId());
  const [runtimes, setRuntimes] = useState<LocalRuntimeStatus[] | null>(null);
  const [scanning, setScanning] = useState(false);
  const [runtimeError, setRuntimeError] = useState<string | null>(null);
  const [workspaceKeys, setWorkspaceKeys] = useState<ByokCredentialDto[]>([]);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const setTab = (tab: CatalogueTab) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set("tab", tab);
        return next;
      },
      { replace: true },
    );
  };

  const families = useMemo(
    () => Array.from(new Set(MODEL_CATALOGUE.map((m) => m.family))),
    [],
  );

  const filteredModels = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return MODEL_CATALOGUE.filter((m) => {
      if (labelFilter !== "ALL" && m.label !== labelFilter) return false;
      if (familyFilter !== "ALL" && m.family !== familyFilter) return false;
      if (runtimeFilter !== "ALL" && !m.runtimes.includes(runtimeFilter)) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.provider.toLowerCase().includes(q) ||
        m.family.toLowerCase().includes(q) ||
        m.ollamaTag.toLowerCase().includes(q) ||
        m.useCases.some((u) => u.toLowerCase().includes(q))
      );
    });
  }, [searchQuery, labelFilter, familyFilter, runtimeFilter]);

  const comparedModels = useMemo(
    () =>
      compareIds
        .map((id) => MODEL_CATALOGUE.find((m) => m.id === id))
        .filter((m): m is CatalogueModel => Boolean(m)),
    [compareIds],
  );

  const toggleCompare = (modelId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(modelId)) {
        return prev.filter((id) => id !== modelId);
      }
      if (prev.length >= 4) {
        return [...prev.slice(1), modelId];
      }
      return [...prev, modelId];
    });
  };

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(
        () => setCopiedKey((prev) => (prev === key ? null : prev)),
        1500,
      );
    } catch {
      setCopiedKey(null);
    }
  };

  const loadWorkspacesAndKeys = useCallback(async () => {
    try {
      const token = await getIdToken();
      const items = await listWorkspaces(token);
      setWorkspaces(items);
      const preferred =
        items.find((w) => w.id === getLastWorkspaceId())?.id ?? items[0]?.id ?? "";
      if (preferred) {
        setTargetWorkspaceId(preferred);
        const keys = await listByokKeys(token, preferred);
        setWorkspaceKeys(keys);
      }
    } catch {
      // Non-fatal in catalogue
    }
  }, [getIdToken]);

  const scanRuntimes = useCallback(async () => {
    setScanning(true);
    setRuntimeError(null);
    setNotice(null);
    try {
      const token = await getIdToken();
      const discovered = await discoverLocalAiRuntimes(token);
      setRuntimes(discovered);
    } catch (err) {
      setRuntimes([]);
      setRuntimeError(
        err instanceof Error
          ? err.message
          : "Unable to probe local AI runtimes (Ollama / LM Studio).",
      );
    } finally {
      setScanning(false);
    }
  }, [getIdToken]);

  useEffect(() => {
    if (activeTab === "installed") {
      void loadWorkspacesAndKeys();
      void scanRuntimes();
    }
  }, [activeTab, loadWorkspacesAndKeys, scanRuntimes]);

  const handleConnectModel = async (runtime: LocalRuntimeStatus, modelId: string) => {
    if (!targetWorkspaceId) {
      setRuntimeError("Create or select a workspace first to connect a local model.");
      return;
    }
    const actionKey = `${runtime.id}:${modelId}`;
    setBusyAction(actionKey);
    setRuntimeError(null);
    setNotice(null);
    try {
      const token = await getIdToken();
      const existing = workspaceKeys.find(
        (k) =>
          k.status === "ACTIVE" &&
          k.providerType === "LOCAL_OPENAI" &&
          k.modelName.toLowerCase() === modelId.toLowerCase() &&
          (k.baseUrl ?? "").replace(/\/+$/, "").toLowerCase() ===
            runtime.baseUrl.replace(/\/+$/, "").toLowerCase(),
      );
      if (existing) {
        await activateByokKey(token, targetWorkspaceId, existing.id);
      } else {
        await createByokKey(token, targetWorkspaceId, {
          label: `${runtime.name} · ${modelId}`,
          providerType: "LOCAL_OPENAI",
          baseUrl: runtime.baseUrl,
          modelName: modelId,
          apiKey: "local-no-key",
          setAsActive: true,
        });
      }
      const updated = await listByokKeys(token, targetWorkspaceId);
      setWorkspaceKeys(updated);
      setNotice(`Connected ${modelId} (${runtime.name}) as the active local model.`);
    } catch (err) {
      setRuntimeError(
        err instanceof Error ? err.message : "Failed to connect local model.",
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleDisconnectKey = async (cred: ByokCredentialDto) => {
    if (!targetWorkspaceId) return;
    setBusyAction(`revoke:${cred.id}`);
    setRuntimeError(null);
    setNotice(null);
    try {
      const token = await getIdToken();
      await revokeByokKey(token, targetWorkspaceId, cred.id);
      const updated = await listByokKeys(token, targetWorkspaceId);
      setWorkspaceKeys(updated);
      setNotice(`Disconnected ${cred.modelName} from workspace.`);
    } catch (err) {
      setRuntimeError(
        err instanceof Error ? err.message : "Failed to disconnect local model.",
      );
    } finally {
      setBusyAction(null);
    }
  };

  const renderModelCard = (model: CatalogueModel) => {
    const inCompare = compareIds.includes(model.id);
    const pullCmd = `ollama pull ${model.ollamaTag}`;

    return (
      <Card
        key={model.id}
        className="flex min-w-0 flex-col justify-between p-4 transition-colors hover:border-[var(--qm-border-strong)]"
      >
        <div>
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className="truncate text-sm font-semibold text-[var(--qm-text)]">
                {model.name}
              </h3>
              <p className="text-xs text-[var(--qm-text-muted)]">
                {model.provider} · {model.parameterSize} · {model.recommendedQuant}
              </p>
            </div>
            <Badge variant={LABEL_BADGE_VARIANT[model.label]} className="shrink-0">
              {model.label}
            </Badge>
          </div>

          <p className="mt-2.5 text-xs leading-relaxed text-[var(--qm-text-secondary)]">
            {model.recommendationNote}
          </p>

          <dl className="mt-3 grid grid-cols-2 gap-2 rounded-lg border border-[var(--qm-border)] bg-[var(--qm-bg-secondary)]/55 p-2.5 text-[11px]">
            <div>
              <dt className="text-[var(--qm-text-muted)]">Est. RAM</dt>
              <dd className="font-medium text-[var(--qm-text)]">{model.estimatedRam}</dd>
            </div>
            <div>
              <dt className="text-[var(--qm-text-muted)]">Est. VRAM</dt>
              <dd className="font-medium text-[var(--qm-text)]">{model.estimatedVram}</dd>
            </div>
            <div>
              <dt className="text-[var(--qm-text-muted)]">Context Window</dt>
              <dd className="font-medium text-[var(--qm-text)]">{model.contextWindow}</dd>
            </div>
            <div>
              <dt className="text-[var(--qm-text-muted)]">SQL / Reasoning</dt>
              <dd className="font-medium text-[var(--qm-text)]">
                {model.sqlGeneration} / {model.reasoning}
              </dd>
            </div>
          </dl>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {model.runtimes.map((rt) => (
              <Badge key={rt} variant="default">
                {rt}
              </Badge>
            ))}
          </div>

          <div className="mt-3 flex items-center justify-between gap-2 rounded-md border border-[var(--qm-border)] bg-[var(--qm-surface-elevated)] px-2.5 py-1.5">
            <code className="truncate font-mono text-[11px] text-[var(--qm-text-secondary)]">
              {pullCmd}
            </code>
            <button
              type="button"
              onClick={() => void handleCopy(model.id, pullCmd)}
              aria-label={`Copy pull command for ${model.name}`}
              className="shrink-0 cursor-pointer rounded p-0.5 text-[var(--qm-text-muted)] hover:text-[var(--qm-text)]"
            >
              {copiedKey === model.id ? (
                <Check className="h-3.5 w-3.5 text-[var(--qm-success)]" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--qm-border)] pt-3">
          <div className="flex items-center gap-1.5">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setSelectedModel(model)}
            >
              Details
            </Button>
            <Button
              variant={inCompare ? "outline" : "ghost"}
              size="sm"
              onClick={() => toggleCompare(model.id)}
            >
              {inCompare ? "In Compare" : "Compare"}
            </Button>
          </div>
          <a
            href={model.officialUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-medium text-[var(--qm-accent)] hover:underline"
          >
            Official page
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </Card>
    );
  };

  return (
    <EnterpriseShell
      breadcrumb="Model Catalogue"
      headerAction={
        <Link
          to="/local-ai"
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--qm-border)] bg-[var(--qm-surface-elevated)] px-3 text-xs font-medium text-[var(--qm-text)] transition-colors hover:border-[var(--qm-accent)]"
        >
          <Cpu className="h-3.5 w-3.5" />
          Manage Local AI
        </Link>
      }
    >
      {/* Header */}
      <div className="mb-5">
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--qm-text)]">
          Model Catalogue
        </h1>
        <p className="mt-1 max-w-3xl text-sm text-[var(--qm-text-secondary)]">
          Explore local AI models and find the right balance between performance, quality and hardware requirements for QueryMind AI.
        </p>
      </div>

      {/* Educational Reference Notice (No hardware detection) */}
      <div className="mb-5 flex items-start gap-2.5 rounded-lg border border-[var(--qm-border)] bg-[var(--qm-surface)] px-4 py-3 text-xs text-[var(--qm-text-secondary)]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--qm-accent)]" />
        <p className="leading-relaxed">
          QueryMind AI does <strong>not</strong> detect your hardware or collect system specifications.
          The hardware tiers below are educational reference profiles — actual model performance depends on quantization, available memory, context length, GPU VRAM, and runtime. Models are never downloaded automatically.
        </p>
      </div>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Model catalogue views"
        className="mb-6 flex flex-wrap gap-1 border-b border-[var(--qm-border)]"
      >
        {(
          [
            { id: "recommended", label: "Recommended Models" },
            { id: "all", label: "All Models" },
            { id: "installed", label: "Installed Models" },
            { id: "compare", label: `Compare Models (${comparedModels.length})` },
          ] as const
        ).map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(tab.id)}
              className={`cursor-pointer border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
                active
                  ? "border-[var(--qm-accent)] text-[var(--qm-text)]"
                  : "border-transparent text-[var(--qm-text-secondary)] hover:text-[var(--qm-text)]"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: Recommended Models by Hardware Profile */}
      {activeTab === "recommended" ? (
        <div className="space-y-8">
          {HARDWARE_TIERS.map((tier) => {
            const tierModels = MODEL_CATALOGUE.filter((m) => m.tier === tier.id);
            return (
              <section key={tier.id} aria-label={tier.title}>
                <Card className="mb-4 flex flex-col justify-between gap-2 border-[var(--qm-border)] bg-[var(--qm-bg-secondary)]/55 p-4 sm:flex-row sm:items-center">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-semibold text-[var(--qm-text)]">
                        {tier.title}
                      </h2>
                      <Badge variant="accent">{tier.ramRange}</Badge>
                    </div>
                    <p className="mt-1 text-xs text-[var(--qm-text-secondary)]">
                      {tier.gpuNote} — {tier.focus}.
                    </p>
                  </div>
                  <p className="max-w-sm text-xs text-[var(--qm-text-muted)]">
                    {tier.quantGuidance}
                  </p>
                </Card>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {tierModels.map(renderModelCard)}
                </div>
              </section>
            );
          })}

          {/* Runtime Setup Guide */}
          <section aria-label="Supported local AI runtimes">
            <h2 className="mb-3 text-base font-semibold text-[var(--qm-text)]">
              Supported Local AI Runtimes
            </h2>
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {LOCAL_RUNTIMES_INFO.map((rt) => (
                <Card key={rt.id} className="p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-[var(--qm-text)]">
                        {rt.name}
                      </h3>
                      <p className="text-xs text-[var(--qm-text-muted)]">{rt.role}</p>
                    </div>
                    <Badge variant={rt.id === "ollama" ? "teal" : "default"}>
                      {rt.id === "ollama" ? "Primary Recommended" : "Supported"}
                    </Badge>
                  </div>
                  <p className="mt-2.5 text-xs leading-relaxed text-[var(--qm-text-secondary)]">
                    {rt.description}
                  </p>
                  <ol className="mt-3 list-decimal space-y-1 pl-4 text-xs text-[var(--qm-text-secondary)]">
                    {rt.steps.map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                  </ol>
                  <div className="mt-4 flex flex-wrap gap-3 text-xs">
                    <a
                      href={rt.downloadUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-[var(--qm-accent)] hover:underline"
                    >
                      Download {rt.name}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                    <a
                      href={rt.docsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-[var(--qm-text-secondary)] hover:text-[var(--qm-text)]"
                    >
                      Documentation
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </Card>
              ))}
            </div>
          </section>
        </div>
      ) : null}

      {/* TAB 2: All Models */}
      {activeTab === "all" ? (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--qm-text-muted)]" />
              <input
                type="search"
                aria-label="Search models"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search model name, family, use case..."
                className="qm-input w-full py-1.5 pl-8 pr-3 text-xs"
              />
            </div>

            <div className="w-40">
              <Select<"ALL" | ModelLabel>
                ariaLabel="Filter by recommendation label"
                value={labelFilter}
                onValueChange={setLabelFilter}
                className="min-h-[34px] py-1 text-xs"
                options={[
                  { value: "ALL", label: "All Labels" },
                  { value: "Lightweight", label: "Lightweight" },
                  { value: "Balanced", label: "Balanced" },
                  { value: "Advanced", label: "Advanced" },
                  { value: "High-resource", label: "High-resource" },
                ]}
              />
            </div>

            <div className="w-44">
              <Select<string>
                ariaLabel="Filter by model family"
                value={familyFilter}
                onValueChange={setFamilyFilter}
                className="min-h-[34px] py-1 text-xs"
                options={[
                  { value: "ALL", label: "All Families" },
                  ...families.map((f) => ({ value: f, label: f })),
                ]}
              />
            </div>

            <div className="w-36">
              <Select<"ALL" | "Ollama" | "LM Studio">
                ariaLabel="Filter by runtime"
                value={runtimeFilter}
                onValueChange={setRuntimeFilter}
                className="min-h-[34px] py-1 text-xs"
                options={[
                  { value: "ALL", label: "All Runtimes" },
                  { value: "Ollama", label: "Ollama" },
                  { value: "LM Studio", label: "LM Studio" },
                ]}
              />
            </div>
          </div>

          {filteredModels.length === 0 ? (
            <Card className="py-12 text-center">
              <p className="text-sm text-[var(--qm-text-secondary)]">
                No models match your current filters.
              </p>
              <Button
                variant="ghost"
                size="sm"
                className="mt-2"
                onClick={() => {
                  setSearchQuery("");
                  setLabelFilter("ALL");
                  setFamilyFilter("ALL");
                  setRuntimeFilter("ALL");
                }}
              >
                Reset filters
              </Button>
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {filteredModels.map(renderModelCard)}
            </div>
          )}
        </div>
      ) : null}

      {/* TAB 3: Installed Models (Real Runtime Discovery Only) */}
      {activeTab === "installed" ? (
        <div className="space-y-5">
          <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex-1 sm:max-w-xs">
              <label
                htmlFor="catalogue-workspace-select"
                className="mb-1 block text-xs font-medium text-[var(--qm-text-secondary)]"
              >
                Target Workspace
              </label>
              <Select<string>
                id="catalogue-workspace-select"
                value={targetWorkspaceId}
                onValueChange={(nextId) => {
                  setTargetWorkspaceId(nextId);
                  setLastWorkspaceId(nextId);
                  void getIdToken().then((token) =>
                    listByokKeys(token, nextId).then(setWorkspaceKeys).catch(() => undefined),
                  );
                }}
                options={
                  workspaces.length > 0
                    ? workspaces.map((w) => ({ value: w.id, label: w.name }))
                    : [{ value: "", label: "No workspaces available" }]
                }
                disabled={workspaces.length === 0}
              />
            </div>

            <Button
              variant="secondary"
              size="sm"
              onClick={() => void scanRuntimes()}
              disabled={scanning}
            >
              {scanning ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              Refresh Model List
            </Button>
          </Card>

          {runtimeError ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-[var(--qm-error)]/30 bg-[var(--qm-error-soft)] p-3 text-xs text-[var(--qm-error)]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{runtimeError}</span>
            </div>
          ) : null}

          {notice ? (
            <div className="flex items-center gap-2 rounded-lg border border-[var(--qm-success)]/30 bg-[var(--qm-success-soft)] p-3 text-xs text-[var(--qm-success)]">
              <Check className="h-4 w-4 shrink-0" />
              <span>{notice}</span>
            </div>
          ) : null}

          {scanning && runtimes === null ? (
            <Card className="py-12 text-center text-sm text-[var(--qm-text-secondary)]">
              Checking local Ollama and LM Studio runtimes...
            </Card>
          ) : !runtimes || runtimes.every((r) => !r.running) ? (
            <Card className="p-8 text-center">
              <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--qm-border)] bg-[var(--qm-bg-secondary)] text-[var(--qm-text-muted)]">
                <HardDrive className="h-5 w-5" />
              </div>
              <h2 className="text-base font-semibold text-[var(--qm-text)]">
                No local AI runtime detected
              </h2>
              <p className="mx-auto mt-1 max-w-lg text-xs leading-relaxed text-[var(--qm-text-secondary)]">
                QueryMind AI probed fixed loopback endpoints for Ollama (127.0.0.1:11434) and LM Studio (127.0.0.1:1234). Start either runtime locally, then click Refresh Model List. No models are simulated here.
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-3">
                {LOCAL_RUNTIMES_INFO.map((rt) => (
                  <a
                    key={rt.id}
                    href={rt.downloadUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--qm-border)] bg-[var(--qm-surface-elevated)] px-4 text-xs font-medium text-[var(--qm-text)] hover:border-[var(--qm-accent)]"
                  >
                    Download {rt.name}
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                ))}
              </div>
            </Card>
          ) : (
            <div className="space-y-4">
              {runtimes.map((rt) => (
                <Card key={rt.id} className="p-5">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <Cpu className="h-4 w-4 text-[var(--qm-accent)]" />
                      <div>
                        <h2 className="text-sm font-semibold text-[var(--qm-text)]">
                          {rt.name}
                        </h2>
                        <p className="font-mono text-[11px] text-[var(--qm-text-muted)]">
                          {rt.baseUrl}
                        </p>
                      </div>
                    </div>
                    <Badge variant={rt.running ? "teal" : "default"}>
                      {rt.running ? `Online · ${rt.models.length} models` : "Offline"}
                    </Badge>
                  </div>

                  {!rt.running ? (
                    <p className="text-xs text-[var(--qm-text-muted)]">
                      {rt.name} is not currently running on {rt.baseUrl}.
                    </p>
                  ) : rt.models.length === 0 ? (
                    <p className="text-xs text-[var(--qm-text-secondary)]">
                      {rt.name} is online, but no models are currently installed. Check Recommended Models for pull instructions.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse text-left text-xs">
                        <thead>
                          <tr className="border-b border-[var(--qm-border)] text-[var(--qm-text-muted)]">
                            <th className="py-2 pr-4 font-semibold">Model Name</th>
                            <th className="px-3 py-2 font-semibold">Version / Tag</th>
                            <th className="px-3 py-2 font-semibold">Runtime</th>
                            <th className="px-3 py-2 font-semibold">Availability</th>
                            <th className="py-2 pl-3 text-right font-semibold">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--qm-border)]">
                          {rt.models.map((rawModel) => {
                            const parsed = parseOllamaModelTag(rawModel);
                            const linked = workspaceKeys.find(
                              (k) =>
                                k.status === "ACTIVE" &&
                                k.providerType === "LOCAL_OPENAI" &&
                                k.modelName.toLowerCase() === rawModel.toLowerCase(),
                            );
                            const connectKey = `${rt.id}:${rawModel}`;
                            return (
                              <tr key={rawModel}>
                                <td className="py-2.5 pr-4 font-medium text-[var(--qm-text)]">
                                  {parsed.name}
                                </td>
                                <td className="px-3 py-2.5 font-mono text-[var(--qm-text-secondary)]">
                                  {parsed.version}
                                </td>
                                <td className="px-3 py-2.5 text-[var(--qm-text-secondary)]">
                                  {rt.name}
                                </td>
                                <td className="px-3 py-2.5">
                                  <Badge variant="teal">Available</Badge>
                                </td>
                                <td className="py-2.5 pl-3 text-right">
                                  <div className="inline-flex items-center gap-1.5">
                                    {linked ? (
                                      <>
                                        <Badge variant="accent">
                                          {linked.active ? "Active in Workspace" : "Connected"}
                                        </Badge>
                                        <Button
                                          variant="ghost"
                                          size="sm"
                                          disabled={busyAction === `revoke:${linked.id}`}
                                          onClick={() => void handleDisconnectKey(linked)}
                                          className="text-[var(--qm-error)] hover:bg-[var(--qm-error-soft)]"
                                          title={`Disconnect from workspace. To delete from disk run: ollama rm ${rawModel}`}
                                        >
                                          <Trash2 className="h-3.5 w-3.5" />
                                          Remove
                                        </Button>
                                      </>
                                    ) : (
                                      <Button
                                        variant="primary"
                                        size="sm"
                                        disabled={busyAction === connectKey || !targetWorkspaceId}
                                        onClick={() => void handleConnectModel(rt, rawModel)}
                                      >
                                        {busyAction === connectKey ? (
                                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                        ) : null}
                                        Connect to QueryMind AI
                                      </Button>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </Card>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {/* TAB 4: Compare Models */}
      {activeTab === "compare" ? (
        <div className="space-y-4">
          <Card className="p-4">
            <p className="mb-2.5 text-xs font-medium text-[var(--qm-text-secondary)]">
              Select up to 4 models to compare side by side:
            </p>
            <div className="flex flex-wrap gap-1.5">
              {MODEL_CATALOGUE.map((m) => {
                const selected = compareIds.includes(m.id);
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => toggleCompare(m.id)}
                    className={`cursor-pointer rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                      selected
                        ? "border-[var(--qm-accent)] bg-[var(--qm-accent)] text-[var(--qm-accent-fg)]"
                        : "border-[var(--qm-border)] bg-[var(--qm-surface-elevated)] text-[var(--qm-text-secondary)] hover:text-[var(--qm-text)]"
                    }`}
                  >
                    {m.name}
                  </button>
                );
              })}
            </div>
          </Card>

          {comparedModels.length === 0 ? (
            <Card className="py-12 text-center text-sm text-[var(--qm-text-secondary)]">
              Select one or more models above to compare specifications.
            </Card>
          ) : (
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--qm-border)] bg-[var(--qm-bg-secondary)]/70">
                      <th className="min-w-[160px] px-4 py-3 font-semibold text-[var(--qm-text-secondary)]">
                        Attribute
                      </th>
                      {comparedModels.map((m) => (
                        <th key={m.id} className="min-w-[190px] px-4 py-3">
                          <div className="text-sm font-semibold text-[var(--qm-text)]">
                            {m.name}
                          </div>
                          <div className="mt-1">
                            <Badge variant={LABEL_BADGE_VARIANT[m.label]}>{m.label}</Badge>
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--qm-border)]">
                    {(
                      [
                        ["Model Size", (m: CatalogueModel) => m.parameterSize],
                        ["Recommended Quant", (m: CatalogueModel) => m.recommendedQuant],
                        ["Quantizations", (m: CatalogueModel) => m.quantizations.join(", ")],
                        ["Est. RAM", (m: CatalogueModel) => m.estimatedRam],
                        ["Est. VRAM", (m: CatalogueModel) => m.estimatedVram],
                        ["Context Window", (m: CatalogueModel) => m.contextWindow],
                        ["SQL Generation", (m: CatalogueModel) => m.sqlGeneration],
                        ["SQL Debugging", (m: CatalogueModel) => m.sqlDebugging],
                        ["Schema Understanding", (m: CatalogueModel) => m.schemaUnderstanding],
                        ["Reasoning", (m: CatalogueModel) => m.reasoning],
                        ["Runtimes", (m: CatalogueModel) => m.runtimes.join(", ")],
                        ["Strengths", (m: CatalogueModel) => m.strengths.join("; ")],
                        ["Limitations", (m: CatalogueModel) => m.limitations.join("; ")],
                        ["Ollama Pull", (m: CatalogueModel) => `ollama pull ${m.ollamaTag}`],
                      ] as const
                    ).map(([label, getter]) => (
                      <tr key={label}>
                        <td className="px-4 py-2.5 font-medium text-[var(--qm-text-secondary)]">
                          {label}
                        </td>
                        {comparedModels.map((m) => (
                          <td
                            key={m.id}
                            className={`px-4 py-2.5 align-top text-[var(--qm-text)] ${
                              label === "Ollama Pull" ? "font-mono text-[11px]" : ""
                            }`}
                          >
                            {getter(m)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </div>
      ) : null}

      {/* Model Detail Modal */}
      <Dialog
        open={selectedModel !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedModel(null);
        }}
      >
        <DialogContent
          title={selectedModel?.name ?? "Model Details"}
          description={
            selectedModel
              ? `${selectedModel.provider} · ${selectedModel.parameterSize} · ${selectedModel.label}`
              : ""
          }
          className="max-w-xl"
        >
          {selectedModel ? (
            <div className="space-y-4 text-xs">
              <p className="leading-relaxed text-[var(--qm-text-secondary)]">
                {selectedModel.recommendationNote}
              </p>

              <div className="grid grid-cols-2 gap-2.5 rounded-lg border border-[var(--qm-border)] bg-[var(--qm-bg-secondary)]/55 p-3">
                <div>
                  <span className="text-[var(--qm-text-muted)]">Estimated RAM</span>
                  <div className="font-semibold text-[var(--qm-text)]">
                    {selectedModel.estimatedRam}
                  </div>
                </div>
                <div>
                  <span className="text-[var(--qm-text-muted)]">Estimated VRAM</span>
                  <div className="font-semibold text-[var(--qm-text)]">
                    {selectedModel.estimatedVram}
                  </div>
                </div>
                <div>
                  <span className="text-[var(--qm-text-muted)]">Context Window</span>
                  <div className="font-semibold text-[var(--qm-text)]">
                    {selectedModel.contextWindow}
                  </div>
                </div>
                <div>
                  <span className="text-[var(--qm-text-muted)]">Quantizations</span>
                  <div className="font-semibold text-[var(--qm-text)]">
                    {selectedModel.quantizations.join(", ")}
                  </div>
                </div>
              </div>

              <div>
                <h3 className="mb-1 font-semibold text-[var(--qm-text)]">Strengths</h3>
                <ul className="list-disc space-y-1 pl-4 text-[var(--qm-text-secondary)]">
                  {selectedModel.strengths.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
              </div>

              <div>
                <h3 className="mb-1 font-semibold text-[var(--qm-text)]">Limitations</h3>
                <ul className="list-disc space-y-1 pl-4 text-[var(--qm-text-secondary)]">
                  {selectedModel.limitations.map((l) => (
                    <li key={l}>{l}</li>
                  ))}
                </ul>
              </div>

              <div>
                <h3 className="mb-1 font-semibold text-[var(--qm-text)]">
                  Recommended Use Cases
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {selectedModel.useCases.map((u) => (
                    <Badge key={u} variant="default">
                      {u}
                    </Badge>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5 rounded-lg border border-[var(--qm-border)] bg-[var(--qm-bg-secondary)] p-3">
                <div className="flex items-center gap-1.5 font-semibold text-[var(--qm-text)]">
                  <Layers className="h-3.5 w-3.5" />
                  Manual download instructions
                </div>
                <p className="text-[var(--qm-text-secondary)]">
                  Ollama: <code className="font-mono">ollama pull {selectedModel.ollamaTag}</code>
                </p>
                <p className="text-[var(--qm-text-secondary)]">
                  LM Studio: Search <code className="font-mono">{selectedModel.lmStudioQuery}</code> and pick a{" "}
                  {selectedModel.recommendedQuant} GGUF build.
                </p>
              </div>

              <div className="flex items-center justify-between pt-2">
                <a
                  href={selectedModel.officialUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-[var(--qm-accent)] hover:underline"
                >
                  Open official model page
                  <ExternalLink className="h-3 w-3" />
                </a>
                <Button variant="secondary" size="sm" onClick={() => setSelectedModel(null)}>
                  Close
                </Button>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </EnterpriseShell>
  );
}
