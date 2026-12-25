import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Database,
  Edit3,
  FolderKanban,
  KeyRound,
  Layers,
  LayoutGrid,
  List,
  Loader2,
  MoreVertical,
  Plus,
  Search,
  Server,
  Settings,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { EnterpriseShell } from "../components/layout/EnterpriseShell";
import { Badge } from "../components/ui/badge";
import { Button, buttonVariants } from "../components/ui/button";
import { Card } from "../components/ui/card";
import {
  CorbelDonut,
  CorbelSegmented,
  type CorbelDonutPart,
} from "../components/ui/corbel-primitives";
import { Dialog, DialogContent } from "../components/ui/dialog";
import { Select } from "../components/ui/select";
import { WorkspacesSkeleton } from "../components/ui/skeleton";
import { useAuth } from "../features/auth/AuthContext";
import {
  getLastWorkspaceId,
  getUserPreferences,
  getWorkspaceEnvironments,
  setLastWorkspaceId,
  setWorkspaceEnvironment,
  type WorkspaceEnvironment,
} from "../lib/workspacePrefs";
import { ApiClientError } from "../services/apiClient";
import { listConnections } from "../services/studioApi";
import {
  createWorkspace,
  deleteWorkspace,
  listWorkspaces,
  updateWorkspace,
} from "../services/workspaceApi";
import type { AiModePreference, ConnectionDto, WorkspaceDto } from "../types/api";

const AI_MODE_LABELS: Record<AiModePreference, string> = {
  QUERYMIND_API: "QueryMind API",
  BYOK: "BYOK",
};

const VIEW_MODE_KEY = "qm.workspaces.view-mode.v1";
const PAGE_SIZE = 12;

type SortOption = "updated" | "name" | "connections";
type ViewMode = "card" | "table";

function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function WorkspaceOverflowMenu({
  workspace,
  onManageConnections,
  onOpenVault,
  onEdit,
  onDelete,
}: {
  workspace: WorkspaceDto;
  onManageConnections: () => void;
  onOpenVault: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={`More actions for ${workspace.name}`}
        aria-haspopup="menu"
        aria-expanded={open}
        className="cursor-pointer rounded-md p-1 text-[var(--qm-text-secondary)] transition-colors hover:bg-[var(--qm-accent-soft)] hover:text-[var(--qm-text)]"
      >
        <MoreVertical className="h-4 w-4" />
      </button>
      {open ? (
        <div
          role="menu"
          className="absolute right-0 top-full z-30 mt-1 w-48 rounded-lg border border-[var(--qm-border-strong)] bg-[var(--qm-surface-elevated)] p-1 shadow-[var(--qm-shadow-lg)]"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onManageConnections();
            }}
            className="flex w-full cursor-pointer items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs text-[var(--qm-text)] hover:bg-[var(--qm-accent-soft)]"
          >
            <Server className="h-3.5 w-3.5 text-[var(--qm-text-muted)]" />
            Manage connections
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onOpenVault();
            }}
            className="flex w-full cursor-pointer items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs text-[var(--qm-text)] hover:bg-[var(--qm-accent-soft)]"
          >
            <KeyRound className="h-3.5 w-3.5 text-[var(--qm-text-muted)]" />
            Open Key Vault
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onEdit();
            }}
            className="flex w-full cursor-pointer items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs text-[var(--qm-text)] hover:bg-[var(--qm-accent-soft)]"
          >
            <Edit3 className="h-3.5 w-3.5 text-[var(--qm-text-muted)]" />
            Edit workspace
          </button>
          <div className="my-1 h-px bg-[var(--qm-border)]" />
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onDelete();
            }}
            className="flex w-full cursor-pointer items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs text-[var(--qm-error)] hover:bg-[var(--qm-error-soft)]"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete workspace
          </button>
        </div>
      ) : null}
    </div>
  );
}

export function WorkspacesPage() {
  const { authError, getIdToken } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [workspaces, setWorkspaces] = useState<WorkspaceDto[]>([]);
  const [connectionsByWorkspace, setConnectionsByWorkspace] = useState<
    Record<string, ConnectionDto[]>
  >({});
  const [envMap, setEnvMap] = useState<Record<string, WorkspaceEnvironment>>(() =>
    getWorkspaceEnvironments(),
  );
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string>(() =>
    getLastWorkspaceId(),
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [envFilter, setEnvFilter] = useState<"ALL" | WorkspaceEnvironment>("ALL");
  const [sortBy, setSortBy] = useState<SortOption>("updated");
  const [page, setPage] = useState(1);
  const [viewMode, setViewMode] = useState<ViewMode>(() => {
    try {
      const saved = window.localStorage.getItem(VIEW_MODE_KEY);
      return saved === "table" ? "table" : "card";
    } catch {
      return "card";
    }
  });
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<WorkspaceDto | null>(null);
  const [nameInput, setNameInput] = useState("");
  const [aiModeInput, setAiModeInput] = useState<AiModePreference>(() =>
    getUserPreferences().defaultAiMode,
  );
  const [envInput, setEnvInput] = useState<WorkspaceEnvironment>(() =>
    getUserPreferences().defaultEnvironment,
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [deletingTarget, setDeletingTarget] = useState<WorkspaceDto | null>(null);
  const [deleting, setDeleting] = useState(false);

  const modeParam = searchParams.get("mode");
  const modeFilter: "ALL" | AiModePreference =
    modeParam === "managed"
      ? "QUERYMIND_API"
      : modeParam === "byok"
        ? "BYOK"
        : "ALL";

  const setModeFilter = useCallback(
    (next: "ALL" | AiModePreference) => {
      setPage(1);
      setSearchParams(
        (prev) => {
          const updated = new URLSearchParams(prev);
          if (next === "QUERYMIND_API") updated.set("mode", "managed");
          else if (next === "BYOK") updated.set("mode", "byok");
          else updated.delete("mode");
          return updated;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  const openCreateDialog = useCallback(() => {
    const prefs = getUserPreferences();
    setEditing(null);
    setNameInput("");
    setAiModeInput(prefs.defaultAiMode);
    setEnvInput(prefs.defaultEnvironment);
    setFormError(null);
    setFormOpen(true);
  }, []);

  useEffect(() => {
    if (searchParams.get("new") === "1") {
      openCreateDialog();
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.delete("new");
          return next;
        },
        { replace: true },
      );
    }
  }, [searchParams, setSearchParams, openCreateDialog]);

  const handleViewModeChange = (next: ViewMode) => {
    setViewMode(next);
    try {
      window.localStorage.setItem(VIEW_MODE_KEY, next);
    } catch {
      // ignore storage errors
    }
  };

  const loadWorkspaces = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const token = await getIdToken();
        const items = await listWorkspaces(token, signal);
        setWorkspaces(items);

        void Promise.allSettled(
          items.map(async (ws) => {
            const conns = await listConnections(token, ws.id, signal);
            return [ws.id, conns] as const;
          }),
        ).then((results) => {
          if (signal?.aborted) return;
          const map: Record<string, ConnectionDto[]> = {};
          for (const r of results) {
            if (r.status === "fulfilled") {
              map[r.value[0]] = r.value[1];
            }
          }
          setConnectionsByWorkspace(map);
        });
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setError(
          err instanceof ApiClientError
            ? err.message
            : "Unable to load workspaces. Please try again.",
        );
      } finally {
        setLoading(false);
      }
    },
    [getIdToken],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadWorkspaces(controller.signal);
    return () => controller.abort();
  }, [loadWorkspaces]);

  const getEnv = useCallback(
    (workspaceId: string): WorkspaceEnvironment => {
      const serverEnv = workspaces.find((w) => w.id === workspaceId)?.environment;
      return serverEnv ?? envMap[workspaceId] ?? getUserPreferences().defaultEnvironment;
    },
    [workspaces, envMap],
  );

  const stats = useMemo(() => {
    const managedCount = workspaces.filter(
      (w) => w.aiModePreference === "QUERYMIND_API",
    ).length;
    const byokCount = workspaces.filter(
      (w) => w.aiModePreference === "BYOK",
    ).length;
    let totalConnections = 0;
    let oracleCount = 0;
    let pgCount = 0;
    let tlsConnections = 0;
    for (const list of Object.values(connectionsByWorkspace)) {
      totalConnections += list.length;
      for (const conn of list) {
        if (conn.engine === "ORACLE") oracleCount += 1;
        else if (conn.engine === "POSTGRESQL") pgCount += 1;
        if (conn.sslMode === "REQUIRE" || conn.sslMode === "VERIFY_FULL") {
          tlsConnections += 1;
        }
      }
    }
    return {
      total: workspaces.length,
      managedCount,
      byokCount,
      totalConnections,
      oracleCount,
      pgCount,
      tlsConnections,
    };
  }, [workspaces, connectionsByWorkspace]);

  const filteredWorkspaces = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = workspaces.filter((w) => {
      if (modeFilter !== "ALL" && w.aiModePreference !== modeFilter) return false;
      if (envFilter !== "ALL" && getEnv(w.id) !== envFilter) return false;
      if (!q) return true;
      return (
        w.name.toLowerCase().includes(q) ||
        w.id.toLowerCase().includes(q) ||
        AI_MODE_LABELS[w.aiModePreference].toLowerCase().includes(q) ||
        getEnv(w.id).toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === "name") return a.name.localeCompare(b.name);
      if (sortBy === "connections") {
        const ac = connectionsByWorkspace[a.id]?.length ?? 0;
        const bc = connectionsByWorkspace[b.id]?.length ?? 0;
        return bc - ac || a.name.localeCompare(b.name);
      }
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });
  }, [workspaces, searchQuery, modeFilter, envFilter, sortBy, connectionsByWorkspace, getEnv]);

  const totalPages = Math.max(1, Math.ceil(filteredWorkspaces.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedWorkspaces = useMemo(
    () =>
      filteredWorkspaces.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filteredWorkspaces, safePage],
  );

  const donutParts = useMemo<CorbelDonutPart[]>(
    () => [
      {
        id: "engine-pg",
        label: "PostgreSQL",
        value: stats.pgCount,
        shade: "var(--qm-accent)",
      },
      {
        id: "engine-oracle",
        label: "Oracle",
        value: stats.oracleCount,
        shade: "var(--qm-text-muted)",
      },
    ],
    [stats.pgCount, stats.oracleCount],
  );

  const recentActivity = useMemo(() => {
    const events: {
      id: string;
      title: string;
      detail: string;
      timestamp: string;
      kind: "workspace" | "connection";
    }[] = [];

    for (const ws of workspaces) {
      events.push({
        id: `ws-create-${ws.id}`,
        title: "Workspace created",
        detail: `${ws.name} was created.`,
        timestamp: ws.createdAt,
        kind: "workspace",
      });
      if (
        Math.abs(
          new Date(ws.updatedAt).getTime() - new Date(ws.createdAt).getTime(),
        ) > 60_000
      ) {
        events.push({
          id: `ws-update-${ws.id}`,
          title: "Workspace updated",
          detail: `${ws.name} configuration updated.`,
          timestamp: ws.updatedAt,
          kind: "workspace",
        });
      }
    }

    for (const [wsId, conns] of Object.entries(connectionsByWorkspace)) {
      const wsName = workspaces.find((w) => w.id === wsId)?.name ?? "Workspace";
      for (const conn of conns) {
        events.push({
          id: `conn-create-${conn.id}`,
          title: "Connection added",
          detail: `${conn.engine === "POSTGRESQL" ? "PostgreSQL" : "Oracle"} (${conn.label}) in ${wsName}.`,
          timestamp: conn.createdAt,
          kind: "connection",
        });
      }
    }

    return events
      .sort(
        (a, b) =>
          new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
      )
      .slice(0, 5);
  }, [workspaces, connectionsByWorkspace]);

  function openEditDialog(workspace: WorkspaceDto) {
    setEditing(workspace);
    setNameInput(workspace.name);
    setAiModeInput(workspace.aiModePreference);
    setEnvInput(getEnv(workspace.id));
    setFormError(null);
    setFormOpen(true);
  }

  async function handleCopyId(id: string) {
    try {
      await navigator.clipboard.writeText(id);
      setCopiedId(id);
      window.setTimeout(
        () => setCopiedId((prev) => (prev === id ? null : prev)),
        1500,
      );
    } catch {
      setCopiedId(null);
    }
  }

  async function handleSaveWorkspace(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedName = nameInput.trim();
    if (!trimmedName) {
      setFormError("Workspace name is required.");
      return;
    }
    if (trimmedName.length > 120) {
      setFormError("Workspace name must not exceed 120 characters.");
      return;
    }

    setFormError(null);
    setSaving(true);
    try {
      const token = await getIdToken();
      if (editing) {
        const updated = await updateWorkspace(token, editing.id, {
          name: trimmedName,
          aiModePreference: aiModeInput,
          environment: envInput,
        });
        setWorkspaces((prev) =>
          prev.map((item) => (item.id === updated.id ? updated : item)),
        );
        setEnvMap(setWorkspaceEnvironment(updated.id, updated.environment ?? envInput));
      } else {
        const created = await createWorkspace(token, {
          name: trimmedName,
          aiModePreference: aiModeInput,
          environment: envInput,
        });
        setWorkspaces((prev) => [...prev, created]);
        setEnvMap(setWorkspaceEnvironment(created.id, created.environment ?? envInput));
      }
      setFormOpen(false);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Failed to save workspace.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingTarget) return;
    setDeleting(true);
    setError(null);
    try {
      const token = await getIdToken();
      await deleteWorkspace(token, deletingTarget.id);
      setWorkspaces((prev) => prev.filter((w) => w.id !== deletingTarget.id));
      setDeletingTarget(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to delete workspace.",
      );
      setDeletingTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  const breadcrumbLabel =
    modeFilter === "QUERYMIND_API"
      ? "Managed API"
      : modeFilter === "BYOK"
        ? "BYOK"
        : "Workspaces";

  return (
    <EnterpriseShell
      breadcrumb={breadcrumbLabel}
      workspaces={workspaces}
      connectionsByWorkspace={connectionsByWorkspace}
      activeWorkspaceId={activeWorkspaceId}
      onWorkspaceChange={setActiveWorkspaceId}
      onCreateWorkspace={openCreateDialog}
      headerAction={
        <Button
          variant="primary"
          size="sm"
          aria-label="New Workspace"
          onClick={openCreateDialog}
        >
          <Plus className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">New Workspace</span>
        </Button>
      }
    >
      {/* Page Header */}
      <div className="mb-5">
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--qm-text)]">
          Workspaces
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-[var(--qm-text-secondary)]">
          Manage isolated environments, database connections, AI configurations, and security policies.
        </p>
      </div>

      {/* Toolbar: Search, Filter Pills, Environment, Sort, View Toggle */}
      {!loading && workspaces.length > 0 ? (
        <div className="mb-5 flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--qm-text-muted)]" />
            <input
              type="search"
              aria-label="Search workspaces"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search workspaces..."
              className="qm-input w-full py-1.5 pl-8 pr-3 text-xs"
            />
          </div>

          <CorbelSegmented
            tabs
            label="AI provider filter"
            items={[
              { id: "ALL", label: "All", count: stats.total },
              { id: "QUERYMIND_API", label: "Managed API", count: stats.managedCount },
              { id: "BYOK", label: "BYOK", count: stats.byokCount },
            ]}
            value={modeFilter}
            onChange={setModeFilter}
          />

          <div className="w-44">
            <Select<"ALL" | WorkspaceEnvironment>
              ariaLabel="Filter by environment"
              value={envFilter}
              onValueChange={(next) => {
                setEnvFilter(next);
                setPage(1);
              }}
              className="min-h-[34px] py-1 text-xs"
              options={[
                { value: "ALL", label: "All Environments" },
                { value: "Development", label: "Development" },
                { value: "Staging", label: "Staging" },
                { value: "Production", label: "Production" },
              ]}
            />
          </div>

          <div className="w-48">
            <Select<SortOption>
              ariaLabel="Sort workspaces"
              value={sortBy}
              onValueChange={setSortBy}
              className="min-h-[34px] py-1 text-xs"
              options={[
                { value: "updated", label: "Sort: Recently Updated" },
                { value: "name", label: "Sort: Name (A–Z)" },
                { value: "connections", label: "Sort: Most Connections" },
              ]}
            />
          </div>

          <div className="ml-auto inline-flex rounded-lg border border-[var(--qm-border)] bg-[var(--qm-bg-secondary)] p-0.5">
            <button
              type="button"
              onClick={() => handleViewModeChange("card")}
              aria-label="Card view"
              aria-pressed={viewMode === "card"}
              className={`cursor-pointer rounded-md p-1.5 transition-colors ${
                viewMode === "card"
                  ? "bg-[var(--qm-surface-elevated)] text-[var(--qm-text)] shadow-[var(--qm-shadow-sm)]"
                  : "text-[var(--qm-text-muted)] hover:text-[var(--qm-text)]"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => handleViewModeChange("table")}
              aria-label="Table view"
              aria-pressed={viewMode === "table"}
              className={`cursor-pointer rounded-md p-1.5 transition-colors ${
                viewMode === "table"
                  ? "bg-[var(--qm-surface-elevated)] text-[var(--qm-text)] shadow-[var(--qm-shadow-sm)]"
                  : "text-[var(--qm-text-muted)] hover:text-[var(--qm-text)]"
              }`}
            >
              <List className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      ) : null}

      {/* 4 Clean Overview KPI Cards */}
      {!loading && workspaces.length > 0 ? (
        <section
          aria-label="Workspace key metrics"
          className="mb-6 grid grid-cols-2 gap-4 xl:grid-cols-4"
        >
          <Card className="flex items-start justify-between gap-3 p-4">
            <div className="min-w-0">
              <p className="text-xs font-medium text-[var(--qm-text-secondary)]">
                Workspaces
              </p>
              <p className="mt-1.5 text-2xl font-semibold tracking-tight text-[var(--qm-text)] tabular-nums">
                {stats.total}
              </p>
              <p className="mt-1 text-xs text-[var(--qm-text-muted)]">
                Total workspaces
              </p>
            </div>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--qm-border)] bg-[var(--qm-bg-secondary)] text-[var(--qm-accent)]">
              <Layers className="h-4 w-4" />
            </div>
          </Card>

          <Card className="flex items-start justify-between gap-3 p-4">
            <div className="min-w-0">
              <p className="text-xs font-medium text-[var(--qm-text-secondary)]">
                Connections
              </p>
              <p className="mt-1.5 text-2xl font-semibold tracking-tight text-[var(--qm-text)] tabular-nums">
                {stats.totalConnections}
              </p>
              <p className="mt-1 text-xs text-[var(--qm-text-muted)]">
                Configured connections
              </p>
            </div>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--qm-border)] bg-[var(--qm-bg-secondary)] text-[var(--qm-accent)]">
              <Database className="h-4 w-4" />
            </div>
          </Card>

          <Card className="flex items-start justify-between gap-3 p-4">
            <div className="min-w-0">
              <p className="text-xs font-medium text-[var(--qm-text-secondary)]">
                Managed API
              </p>
              <p className="mt-1.5 text-2xl font-semibold tracking-tight text-[var(--qm-text)] tabular-nums">
                {stats.managedCount}
              </p>
              <p className="mt-1 text-xs text-[var(--qm-text-muted)]">
                Workspaces using managed API
              </p>
            </div>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--qm-border)] bg-[var(--qm-bg-secondary)] text-[var(--qm-accent)]">
              <Sparkles className="h-4 w-4" />
            </div>
          </Card>

          <Card className="flex items-start justify-between gap-3 p-4">
            <div className="min-w-0">
              <p className="text-xs font-medium text-[var(--qm-text-secondary)]">
                BYOK
              </p>
              <p className="mt-1.5 text-2xl font-semibold tracking-tight text-[var(--qm-text)] tabular-nums">
                {stats.byokCount}
              </p>
              <p className="mt-1 text-xs text-[var(--qm-text-muted)]">
                Workspaces using your own key
              </p>
            </div>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--qm-border)] bg-[var(--qm-bg-secondary)] text-[var(--qm-accent)]">
              <KeyRound className="h-4 w-4" />
            </div>
          </Card>
        </section>
      ) : null}

      {authError || error ? (
        <div
          role="alert"
          className="mb-6 flex items-start justify-between gap-3 rounded-lg border border-[var(--qm-error)]/30 bg-[var(--qm-error-soft)] p-3.5 text-sm text-[var(--qm-error)]"
        >
          <span className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error || authError}</span>
          </span>
          <Button variant="secondary" size="sm" onClick={() => void loadWorkspaces()}>
            Retry
          </Button>
        </div>
      ) : null}

      {/* Your Workspaces Directory */}
      {loading ? (
        <WorkspacesSkeleton count={3} />
      ) : workspaces.length === 0 ? (
        <Card className="flex flex-col items-center justify-center py-16 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-[var(--qm-border)] bg-[var(--qm-bg-secondary)]">
            <FolderKanban className="h-6 w-6 text-[var(--qm-accent)]" />
          </div>
          <h2 className="text-base font-semibold text-[var(--qm-text)]">
            No workspaces yet
          </h2>
          <p className="mt-1 max-w-sm text-sm text-[var(--qm-text-secondary)]">
            Create your first workspace to configure Oracle or PostgreSQL connections and open Query Studio.
          </p>
          <Button variant="primary" size="md" className="mt-5" onClick={openCreateDialog}>
            <Plus className="h-4 w-4" />
            Create Workspace
          </Button>
        </Card>
      ) : (
        <section aria-label="Your Workspaces">
          <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-[var(--qm-text)]">
                Your Workspaces
              </h2>
              <p className="text-xs text-[var(--qm-text-secondary)]">
                Workspaces you can access and manage.
              </p>
            </div>
            <Badge variant="default" className="tabular-nums">
              {filteredWorkspaces.length}{" "}
              {filteredWorkspaces.length === 1 ? "workspace" : "workspaces"}
            </Badge>
          </div>

          {filteredWorkspaces.length === 0 ? (
            <Card className="py-12 text-center">
              <p className="text-sm text-[var(--qm-text-secondary)]">
                No workspaces match the current search or filters.
              </p>
              <Button
                variant="ghost"
                size="sm"
                className="mt-2"
                onClick={() => {
                  setSearchQuery("");
                  setEnvFilter("ALL");
                  setModeFilter("ALL");
                }}
              >
                Reset filters
              </Button>
            </Card>
          ) : viewMode === "card" ? (
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              {paginatedWorkspaces.map((workspace) => {
                const conns = connectionsByWorkspace[workspace.id];
                const connCount = conns?.length ?? 0;
                const oracleCount = conns?.filter((c) => c.engine === "ORACLE").length ?? 0;
                const pgCount = conns?.filter((c) => c.engine === "POSTGRESQL").length ?? 0;
                const tlsCount =
                  conns?.filter(
                    (c) => c.sslMode === "REQUIRE" || c.sslMode === "VERIFY_FULL",
                  ).length ?? 0;
                const needsTls = connCount > 0 && tlsCount < connCount;
                const env = getEnv(workspace.id);

                return (
                  <Card
                    key={workspace.id}
                    className="flex min-w-0 flex-col justify-between p-5 transition-colors hover:border-[var(--qm-border-strong)]"
                  >
                    <div>
                      {/* Card Header */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-start gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--qm-border)] bg-[var(--qm-bg-secondary)] text-[var(--qm-accent)]">
                            <Database className="h-5 w-5" />
                          </div>
                          <div className="min-w-0">
                            <h2 className="truncate text-base font-semibold text-[var(--qm-text)]">
                              {workspace.name}
                            </h2>
                            <div className="mt-0.5 flex items-center gap-1.5">
                              <span
                                className="truncate font-mono text-xs text-[var(--qm-text-muted)]"
                                title={workspace.id}
                              >
                                {workspace.id}
                              </span>
                              <button
                                type="button"
                                onClick={() => void handleCopyId(workspace.id)}
                                aria-label={`Copy ID for ${workspace.name}`}
                                title="Copy workspace ID"
                                className="shrink-0 cursor-pointer rounded p-0.5 text-[var(--qm-text-muted)] hover:bg-[var(--qm-accent-soft)] hover:text-[var(--qm-text)]"
                              >
                                {copiedId === workspace.id ? (
                                  <Check className="h-3.5 w-3.5 text-[var(--qm-success)]" />
                                ) : (
                                  <Copy className="h-3.5 w-3.5" />
                                )}
                              </button>
                            </div>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          <Badge variant={connCount > 0 ? "teal" : "default"}>
                            {connCount > 0 ? "Active" : "Setup"}
                          </Badge>
                          <WorkspaceOverflowMenu
                            workspace={workspace}
                            onManageConnections={() => navigate("/connections")}
                            onOpenVault={() => navigate(`/vault?workspace=${encodeURIComponent(workspace.id)}`)}
                            onEdit={() => openEditDialog(workspace)}
                            onDelete={() => setDeletingTarget(workspace)}
                          />
                        </div>
                      </div>

                      {/* Badges Row */}
                      <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
                        <Badge
                          variant={
                            workspace.aiModePreference === "BYOK" ? "accent" : "default"
                          }
                        >
                          {workspace.aiModePreference === "BYOK"
                            ? "BYOK"
                            : "Managed API"}
                        </Badge>
                        {!conns ? (
                          <span className="text-xs text-[var(--qm-text-muted)]">
                            Loading connections…
                          </span>
                        ) : (
                          <>
                            {pgCount > 0 ? (
                              <Badge variant="default">PostgreSQL</Badge>
                            ) : null}
                            {oracleCount > 0 ? (
                              <Badge variant="default">Oracle</Badge>
                            ) : null}
                            <Badge variant="default">
                              {connCount} {connCount === 1 ? "Connection" : "Connections"}
                            </Badge>
                          </>
                        )}
                      </div>

                      {/* 4-Column Metadata Grid */}
                      <div className="mt-4 grid grid-cols-2 gap-3 border-t border-[var(--qm-border)] pt-3.5 sm:grid-cols-4">
                        <div>
                          <span className="block text-[11px] font-medium text-[var(--qm-text-muted)]">
                            Environment
                          </span>
                          <Badge variant="default" className="mt-1">
                            {env}
                          </Badge>
                        </div>
                        <div>
                          <span className="block text-[11px] font-medium text-[var(--qm-text-muted)]">
                            Security (TLS)
                          </span>
                          <Badge
                            variant={
                              connCount === 0
                                ? "default"
                                : needsTls
                                  ? "amber"
                                  : "teal"
                            }
                            className="mt-1"
                          >
                            {connCount === 0
                              ? "No Connections"
                              : needsTls
                                ? "Not Enabled"
                                : "Enabled"}
                          </Badge>
                        </div>
                        <div>
                          <span className="block text-[11px] font-medium text-[var(--qm-text-muted)]">
                            AI Provider
                          </span>
                          <span className="mt-1 block truncate text-xs font-medium text-[var(--qm-text)]">
                            {AI_MODE_LABELS[workspace.aiModePreference]}
                          </span>
                        </div>
                        <div>
                          <span className="block text-[11px] font-medium text-[var(--qm-text-muted)]">
                            Last Updated
                          </span>
                          <span className="mt-1 inline-flex items-center gap-1 text-xs text-[var(--qm-text-secondary)]">
                            <Calendar className="h-3 w-3 shrink-0" />
                            {formatShortDate(workspace.updatedAt)}
                          </span>
                        </div>
                      </div>

                      {/* Actionable TLS Warning Banner */}
                      {needsTls ? (
                        <div className="mt-3.5 flex items-center gap-2 rounded-lg border border-[var(--qm-warning)]/30 bg-[var(--qm-warning-soft)] px-3 py-2 text-xs text-[var(--qm-warning)]">
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                          <span>
                            <strong>Security attention required:</strong> Enable TLS on{" "}
                            {connCount - tlsCount} unencrypted{" "}
                            {connCount - tlsCount === 1 ? "connection" : "connections"}.
                          </span>
                        </div>
                      ) : null}
                    </div>

                    {/* Footer Actions */}
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--qm-border)] pt-3.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          to={`/workspaces/${workspace.id}`}
                          onClick={() => setLastWorkspaceId(workspace.id)}
                          className={`${buttonVariants({ variant: "primary", size: "sm" })} shrink-0 whitespace-nowrap`}
                        >
                          Open Studio
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => openEditDialog(workspace)}
                          aria-label={`Manage ${workspace.name}`}
                        >
                          <Settings className="h-3.5 w-3.5" />
                          Manage
                        </Button>
                      </div>

                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openEditDialog(workspace)}
                          aria-label={`Edit ${workspace.name}`}
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          <span className="hidden sm:inline">Edit</span>
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setDeletingTarget(workspace)}
                          aria-label={`Delete ${workspace.name}`}
                          className="text-[var(--qm-error)] hover:bg-[var(--qm-error-soft)] hover:text-[var(--qm-error)]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span className="hidden sm:inline">Delete</span>
                        </Button>
                      </div>
                    </div>
                  </Card>
                );
              })}

              {/* Dashed Create Another Workspace Card */}
              {!searchQuery.trim() && modeFilter === "ALL" && envFilter === "ALL" ? (
                <div className="flex min-h-[240px] flex-col items-center justify-center rounded-xl border border-dashed border-[var(--qm-border-strong)] bg-[var(--qm-bg-secondary)]/50 p-6 text-center">
                  <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--qm-border)] bg-[var(--qm-surface-elevated)] text-[var(--qm-accent)]">
                    <Plus className="h-5 w-5" />
                  </div>
                  <h3 className="text-sm font-semibold text-[var(--qm-text)]">
                    Create another workspace
                  </h3>
                  <p className="mt-1 max-w-xs text-xs text-[var(--qm-text-secondary)]">
                    Separate development, staging, and production environments with isolated configurations.
                  </p>
                  <Button
                    variant="secondary"
                    size="sm"
                    className="mt-4"
                    onClick={openCreateDialog}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    New Workspace
                  </Button>
                </div>
              ) : null}
            </div>
          ) : (
            /* Compact Table View */
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--qm-border)] bg-[var(--qm-bg-secondary)]/70 text-[var(--qm-text-secondary)]">
                      <th className="px-4 py-3 font-semibold">Workspace</th>
                      <th className="px-3 py-3 font-semibold">Environment</th>
                      <th className="px-3 py-3 font-semibold">Provider</th>
                      <th className="px-3 py-3 font-semibold">Connections</th>
                      <th className="px-3 py-3 font-semibold">TLS</th>
                      <th className="px-3 py-3 font-semibold">Last Updated</th>
                      <th className="px-4 py-3 text-right font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--qm-border)]">
                    {paginatedWorkspaces.map((workspace) => {
                      const conns = connectionsByWorkspace[workspace.id] ?? [];
                      const tlsCount = conns.filter(
                        (c) => c.sslMode === "REQUIRE" || c.sslMode === "VERIFY_FULL",
                      ).length;
                      const needsTls = conns.length > 0 && tlsCount < conns.length;

                      return (
                        <tr
                          key={workspace.id}
                          className="transition-colors hover:bg-[var(--qm-bg-secondary)]/40"
                        >
                          <td className="px-4 py-3">
                            <div className="font-semibold text-[var(--qm-text)]">
                              {workspace.name}
                            </div>
                            <div className="mt-0.5 flex items-center gap-1 font-mono text-[11px] text-[var(--qm-text-muted)]">
                              <span className="max-w-[180px] truncate">{workspace.id}</span>
                              <button
                                type="button"
                                onClick={() => void handleCopyId(workspace.id)}
                                aria-label={`Copy ID for ${workspace.name}`}
                                className="cursor-pointer rounded p-0.5 hover:text-[var(--qm-text)]"
                              >
                                {copiedId === workspace.id ? (
                                  <Check className="h-3 w-3 text-[var(--qm-success)]" />
                                ) : (
                                  <Copy className="h-3 w-3" />
                                )}
                              </button>
                            </div>
                          </td>
                          <td className="px-3 py-3">
                            <Badge variant="default">{getEnv(workspace.id)}</Badge>
                          </td>
                          <td className="px-3 py-3">
                            <Badge
                              variant={
                                workspace.aiModePreference === "BYOK"
                                  ? "accent"
                                  : "default"
                              }
                            >
                              {AI_MODE_LABELS[workspace.aiModePreference]}
                            </Badge>
                          </td>
                          <td className="px-3 py-3 tabular-nums text-[var(--qm-text)]">
                            {conns.length}
                          </td>
                          <td className="px-3 py-3">
                            <Badge
                              variant={
                                conns.length === 0
                                  ? "default"
                                  : needsTls
                                    ? "amber"
                                    : "teal"
                              }
                            >
                              {conns.length === 0
                                ? "None"
                                : needsTls
                                  ? `${tlsCount}/${conns.length}`
                                  : "Enabled"}
                            </Badge>
                          </td>
                          <td className="px-3 py-3 text-[var(--qm-text-secondary)]">
                            {formatShortDate(workspace.updatedAt)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1">
                              <Link
                                to={`/workspaces/${workspace.id}`}
                                onClick={() => setLastWorkspaceId(workspace.id)}
                                className={buttonVariants({ variant: "primary", size: "sm" })}
                              >
                                Open Studio
                              </Link>
                              <Button
                                variant="ghost"
                                size="sm"
                                aria-label={`Edit ${workspace.name}`}
                                onClick={() => openEditDialog(workspace)}
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                aria-label={`Delete ${workspace.name}`}
                                onClick={() => setDeletingTarget(workspace)}
                                className="text-[var(--qm-error)] hover:bg-[var(--qm-error-soft)] hover:text-[var(--qm-error)]"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          {/* Pagination */}
          {totalPages > 1 ? (
            <div className="mt-4 flex items-center justify-between text-xs text-[var(--qm-text-secondary)]">
              <span>
                Page {safePage} of {totalPages}
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Previous
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          ) : null}
        </section>
      )}

      {/* Bottom 3-Column Infrastructure, Security & Activity Row */}
      {!loading && workspaces.length > 0 ? (
        <div className="mt-6 grid grid-cols-1 gap-4 xl:grid-cols-3">
          {/* Database Distribution */}
          <div className="flex flex-col [&>section]:flex-1">
            <CorbelDonut
              title="Database Distribution"
              infoTip="Actual distribution of configured PostgreSQL and Oracle connections."
              totalLabel="Configured connections"
              parts={donutParts}
              emptyText="Add a database connection inside Studio to see engine distribution."
            />
          </div>

          {/* Security Overview */}
          <Card className="flex flex-col p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[var(--qm-text)]">
                Security Overview
              </h2>
              <Link
                to="/security"
                className="text-xs font-medium text-[var(--qm-accent)] hover:underline"
              >
                Open →
              </Link>
            </div>
            <div className="flex flex-1 flex-col gap-2.5">
              <Link
                to="/security"
                className="flex items-center justify-between gap-3 rounded-lg border border-[var(--qm-border)] bg-[var(--qm-surface-elevated)] px-3.5 py-2.5 transition-colors hover:border-[var(--qm-border-strong)]"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--qm-success)]" />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[var(--qm-text)]">
                      TLS Secured Connections
                    </div>
                    <div className="truncate text-[11px] text-[var(--qm-text-muted)]">
                      Encrypted database transport
                    </div>
                  </div>
                </div>
                <Badge variant="default" className="shrink-0 tabular-nums">
                  {stats.tlsConnections} / {stats.totalConnections}
                </Badge>
              </Link>

              <Link
                to="/security"
                className="flex items-center justify-between gap-3 rounded-lg border border-[var(--qm-border)] bg-[var(--qm-surface-elevated)] px-3.5 py-2.5 transition-colors hover:border-[var(--qm-border-strong)]"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <Database className="h-4 w-4 shrink-0 text-[var(--qm-accent)]" />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[var(--qm-text)]">
                      SQL AST Governance
                    </div>
                    <div className="truncate text-[11px] text-[var(--qm-text-muted)]">
                      Explicit approval required before execution
                    </div>
                  </div>
                </div>
                <Badge variant="teal" className="shrink-0">
                  Enforced
                </Badge>
              </Link>

              <Link
                to="/vault"
                className="flex items-center justify-between gap-3 rounded-lg border border-[var(--qm-border)] bg-[var(--qm-surface-elevated)] px-3.5 py-2.5 transition-colors hover:border-[var(--qm-border-strong)]"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <KeyRound className="h-4 w-4 shrink-0 text-[var(--qm-accent)]" />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[var(--qm-text)]">
                      API Key Vault
                    </div>
                    <div className="truncate text-[11px] text-[var(--qm-text-muted)]">
                      AES-256-GCM encrypted BYOK credentials
                    </div>
                  </div>
                </div>
                <Badge variant="default" className="shrink-0 tabular-nums">
                  {stats.byokCount} BYOK
                </Badge>
              </Link>
            </div>
          </Card>

          {/* Recent Activity (Real timestamps only) */}
          <Card className="flex flex-col p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[var(--qm-text)]">
                Recent Activity
              </h2>
              <Link
                to="/audit"
                className="text-xs font-medium text-[var(--qm-accent)] hover:underline"
              >
                View All →
              </Link>
            </div>
            {recentActivity.length === 0 ? (
              <p className="py-6 text-center text-xs text-[var(--qm-text-muted)]">
                No activity recorded yet.
              </p>
            ) : (
              <ul className="m-0 flex-1 list-none space-y-3 p-0">
                {recentActivity.map((event) => (
                  <li key={event.id} className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-2.5">
                      <span
                        className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-[var(--qm-border)] ${
                          event.kind === "connection"
                            ? "bg-[var(--qm-accent-soft)] text-[var(--qm-accent)]"
                            : "bg-[var(--qm-success-soft)] text-[var(--qm-success)]"
                        }`}
                      >
                        {event.kind === "connection" ? (
                          <Database className="h-3 w-3" />
                        ) : (
                          <Check className="h-3 w-3" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-[var(--qm-text)]">
                          {event.title}
                        </p>
                        <p className="truncate text-[11px] text-[var(--qm-text-muted)]">
                          {event.detail}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 text-[11px] text-[var(--qm-text-muted)] tabular-nums">
                      {formatDateTime(event.timestamp)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      ) : null}

      {/* Create / Edit Workspace Dialog */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent
          title={editing ? "Edit Workspace" : "Create Workspace"}
          description="Configure workspace name, environment, and default AI inference mode."
        >
          <form onSubmit={handleSaveWorkspace} className="space-y-4">
            {formError ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-[var(--qm-error)]/30 bg-[var(--qm-error-soft)] p-3 text-xs text-[var(--qm-error)]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{formError}</span>
              </div>
            ) : null}

            <div>
              <label
                htmlFor="workspace-name"
                className="mb-1.5 block text-xs font-medium text-[var(--qm-text-secondary)]"
              >
                Workspace name
              </label>
              <input
                id="workspace-name"
                type="text"
                maxLength={120}
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="e.g. Analytics Production"
                className="qm-input px-3 py-2"
              />
            </div>

            <div>
              <label
                htmlFor="workspace-ai-mode"
                className="mb-1.5 block text-xs font-medium text-[var(--qm-text-secondary)]"
              >
                AI provider mode
              </label>
              <Select<AiModePreference>
                id="workspace-ai-mode"
                value={aiModeInput}
                onValueChange={setAiModeInput}
                options={[
                  {
                    value: "QUERYMIND_API",
                    label: "QueryMind API (Managed)",
                    description: "Uses platform-managed provider credentials",
                  },
                  {
                    value: "BYOK",
                    label: "BYOK (Bring Your Own Key)",
                    description: "Uses your encrypted Gemini or OpenAI-compatible key",
                  },
                ]}
              />
            </div>

            <div>
              <label
                htmlFor="workspace-environment"
                className="mb-1.5 block text-xs font-medium text-[var(--qm-text-secondary)]"
              >
                Environment label
              </label>
              <Select<WorkspaceEnvironment>
                id="workspace-environment"
                value={envInput}
                onValueChange={setEnvInput}
                options={[
                  {
                    value: "Development",
                    label: "Development",
                    description: "Local or sandbox databases",
                  },
                  {
                    value: "Staging",
                    label: "Staging",
                    description: "Pre-production verification environment",
                  },
                  {
                    value: "Production",
                    label: "Production",
                    description: "Live workloads — enforce TLS and strict approvals",
                  },
                ]}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setFormOpen(false)}
                disabled={saving}
              >
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm" disabled={saving}>
                {saving ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Saving...
                  </>
                ) : editing ? (
                  "Save Changes"
                ) : (
                  "Create Workspace"
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={deletingTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeletingTarget(null);
        }}
      >
        <DialogContent
          title="Delete Workspace"
          description={
            deletingTarget
              ? `Are you sure you want to delete "${deletingTarget.name}"? Workspace resources will be purged while immutable audit logs are retained.`
              : ""
          }
        >
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setDeletingTarget(null)}
              disabled={deleting}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              disabled={deleting}
              onClick={() => void handleConfirmDelete()}
            >
              {deleting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Deleting...
                </>
              ) : (
                "Delete Workspace"
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </EnterpriseShell>
  );
}
