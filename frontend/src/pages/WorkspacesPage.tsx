import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  Check,
  Copy,
  Database,
  Edit3,
  FolderKanban,
  KeyRound,
  Layers,
  LayoutGrid,
  Loader2,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Server,
  Settings,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { CommandPalette, isMacPlatform } from "../components/app/CommandPalette";
import { UserProfileMenu } from "../components/app/UserProfileMenu";
import { QueryMindLogo } from "../components/brand/QueryMindLogo";
import { Badge } from "../components/ui/badge";
import { Button, buttonVariants } from "../components/ui/button";
import { Card } from "../components/ui/card";
import { Dialog, DialogContent } from "../components/ui/dialog";
import { Select } from "../components/ui/select";
import { WorkspacesSkeleton } from "../components/ui/skeleton";
import { useAuth } from "../features/auth/AuthContext";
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

const LAST_WORKSPACE_KEY = "qm-last-workspace-id";

export function WorkspacesPage() {
  const { authError, getIdToken } = useAuth();

  const [workspaces, setWorkspaces] = useState<WorkspaceDto[]>([]);
  const [connectionsByWorkspace, setConnectionsByWorkspace] = useState<
    Record<string, ConnectionDto[]>
  >({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [modeFilter, setModeFilter] = useState<"ALL" | AiModePreference>("ALL");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem("qm-workspaces-sidebar-open");
      return saved === null ? true : saved === "true";
    } catch {
      return true;
    }
  });

  const toggleDesktopSidebar = useCallback((next: boolean) => {
    setDesktopSidebarOpen(next);
    try {
      window.localStorage.setItem("qm-workspaces-sidebar-open", String(next));
    } catch {
      // ignore storage failures
    }
  }, []);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<WorkspaceDto | null>(null);
  const [nameInput, setNameInput] = useState("");
  const [aiModeInput, setAiModeInput] = useState<AiModePreference>("QUERYMIND_API");
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [deletingTarget, setDeletingTarget] = useState<WorkspaceDto | null>(null);
  const [deleting, setDeleting] = useState(false);

  const modKey = isMacPlatform() ? "Cmd" : "Ctrl";

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const loadWorkspaces = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const token = await getIdToken();
      const items = await listWorkspaces(token, signal);
      setWorkspaces(items);

      // Load real per-workspace connection counts without blocking the workspace grid.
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
  }, [getIdToken]);

  useEffect(() => {
    const controller = new AbortController();
    void loadWorkspaces(controller.signal);
    return () => controller.abort();
  }, [loadWorkspaces]);

  const stats = useMemo(() => {
    const managedCount = workspaces.filter((w) => w.aiModePreference === "QUERYMIND_API").length;
    const byokCount = workspaces.filter((w) => w.aiModePreference === "BYOK").length;
    const totalConnections = Object.values(connectionsByWorkspace).reduce(
      (sum, list) => sum + list.length,
      0,
    );
    return { total: workspaces.length, managedCount, byokCount, totalConnections };
  }, [workspaces, connectionsByWorkspace]);

  const filteredWorkspaces = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return workspaces.filter((w) => {
      if (modeFilter !== "ALL" && w.aiModePreference !== modeFilter) return false;
      if (!q) return true;
      return (
        w.name.toLowerCase().includes(q) ||
        w.id.toLowerCase().includes(q) ||
        AI_MODE_LABELS[w.aiModePreference].toLowerCase().includes(q)
      );
    });
  }, [workspaces, searchQuery, modeFilter]);

  function openCreateDialog() {
    setEditing(null);
    setNameInput("");
    setAiModeInput("QUERYMIND_API");
    setFormError(null);
    setFormOpen(true);
  }

  function openEditDialog(workspace: WorkspaceDto) {
    setEditing(workspace);
    setNameInput(workspace.name);
    setAiModeInput(workspace.aiModePreference);
    setFormError(null);
    setFormOpen(true);
  }

  async function handleCopyId(id: string) {
    try {
      await navigator.clipboard.writeText(id);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1500);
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
        });
        setWorkspaces((prev) =>
          prev.map((item) => (item.id === updated.id ? updated : item)),
        );
      } else {
        const created = await createWorkspace(token, {
          name: trimmedName,
          aiModePreference: aiModeInput,
        });
        setWorkspaces((prev) => [...prev, created]);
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

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[var(--qm-bg-secondary)]">
      {/* Brand Header */}
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-[var(--qm-border)] px-4">
        <Link to="/" className="min-w-0">
          <QueryMindLogo size="sm" />
        </Link>
        <button
          type="button"
          onClick={() => {
            toggleDesktopSidebar(false);
            setMobileNavOpen(false);
          }}
          aria-label="Collapse sidebar"
          title="Collapse sidebar"
          className="rounded-md p-1.5 text-[var(--qm-text-secondary)] hover:bg-[var(--qm-accent-soft)] hover:text-[var(--qm-text)] cursor-pointer"
        >
          <PanelLeftClose className="hidden h-4 w-4 lg:block" />
          <X className="h-4 w-4 lg:hidden" />
        </button>
      </div>

      {/* Primary action */}
      <div className="shrink-0 p-3">
        <button
          type="button"
          onClick={() => {
            setMobileNavOpen(false);
            openCreateDialog();
          }}
          className="flex w-full items-center justify-between rounded-lg border border-[var(--qm-border)] bg-[var(--qm-surface-elevated)] px-3 py-2 text-xs font-medium text-[var(--qm-text)] shadow-[var(--qm-shadow-sm)] transition-colors hover:border-[var(--qm-accent)] cursor-pointer"
        >
          <span className="inline-flex items-center gap-2">
            <Plus className="h-3.5 w-3.5 text-[var(--qm-accent)]" />
            New Workspace
          </span>
        </button>
      </div>

      {/* Scrollable sidebar nav */}
      <div className="flex-1 space-y-5 overflow-y-auto px-3 pb-3">
        <nav aria-label="Workspace navigation" className="space-y-1">
          <p className="px-2.5 pb-1 text-xs font-semibold uppercase tracking-wider text-[var(--qm-text-muted)]">
            Navigation
          </p>
          <Link
            to="/workspaces"
            onClick={() => setMobileNavOpen(false)}
            aria-current="page"
            className="flex items-center gap-2.5 rounded-lg border border-[var(--qm-accent)]/40 bg-[var(--qm-accent-soft)] px-3 py-2 text-sm font-medium text-[var(--qm-text)]"
          >
            <LayoutGrid className="h-4 w-4 text-[var(--qm-accent)]" />
            Workspaces
          </Link>
          <Link
            to="/settings"
            onClick={() => setMobileNavOpen(false)}
            className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-[var(--qm-text-secondary)] transition-colors hover:bg-[var(--qm-surface)] hover:text-[var(--qm-text)]"
          >
            <Settings className="h-4 w-4 text-[var(--qm-text-muted)]" />
            Settings
          </Link>
          <Link
            to="/settings?tab=security"
            onClick={() => setMobileNavOpen(false)}
            className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-[var(--qm-text-secondary)] transition-colors hover:bg-[var(--qm-surface)] hover:text-[var(--qm-text)]"
          >
            <KeyRound className="h-4 w-4 text-[var(--qm-text-muted)]" />
            API Key Vault
          </Link>
          <Link
            to="/status"
            onClick={() => setMobileNavOpen(false)}
            className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-[var(--qm-text-secondary)] transition-colors hover:bg-[var(--qm-surface)] hover:text-[var(--qm-text)]"
          >
            <Server className="h-4 w-4 text-[var(--qm-text-muted)]" />
            System Status
          </Link>
        </nav>

        {workspaces.length > 0 ? (
          <div className="space-y-1 border-t border-[var(--qm-border)] pt-4">
            <p className="px-2.5 pb-1 text-xs font-semibold uppercase tracking-wider text-[var(--qm-text-muted)]">
              Quick Open
            </p>
            {workspaces.map((ws) => (
              <Link
                key={ws.id}
                to={`/workspaces/${ws.id}`}
                onClick={() => {
                  setMobileNavOpen(false);
                  try {
                    window.localStorage.setItem(LAST_WORKSPACE_KEY, ws.id);
                  } catch {
                    // ignore storage failures
                  }
                }}
                className="flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm text-[var(--qm-text-secondary)] transition-colors hover:bg-[var(--qm-surface)] hover:text-[var(--qm-text)]"
              >
                <span className="inline-flex min-w-0 items-center gap-2">
                  <Database className="h-3.5 w-3.5 shrink-0 text-[var(--qm-accent)]" />
                  <span className="truncate">{ws.name}</span>
                </span>
                <ArrowRight className="h-3 w-3 shrink-0 opacity-60" />
              </Link>
            ))}
          </div>
        ) : null}
      </div>

      {/* Bottom account/profile menu */}
      <div className="shrink-0 border-t border-[var(--qm-border)] p-2.5">
        <UserProfileMenu compact placement="top" />
      </div>
    </div>
  );

  return (
    <div className="flex h-full w-full overflow-hidden bg-[var(--qm-bg)] text-[var(--qm-text)]">
      {/* Desktop Full-Height Collapsible Sidebar */}
      <aside
        aria-label="Workspaces sidebar"
        className={`hidden h-full shrink-0 border-r border-[var(--qm-border)] transition-[width] duration-200 lg:block ${
          desktopSidebarOpen ? "w-[272px]" : "w-0 overflow-hidden border-r-0"
        }`}
      >
        <div className="h-full w-[272px]">{sidebarContent}</div>
      </aside>

      {/* Mobile Slide-Over Sidebar */}
      {mobileNavOpen ? (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            aria-label="Close navigation backdrop"
            className="fixed inset-0 bg-[var(--qm-backdrop)]"
          />
          <aside className="relative z-10 h-full w-[272px] max-w-[85vw] border-r border-[var(--qm-border)]">
            {sidebarContent}
          </aside>
        </div>
      ) : null}

      {/* Right Full-Width Content Shell */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Top Bar */}
        <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-[var(--qm-border)] bg-[var(--qm-surface)] px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-md border border-[var(--qm-border)] bg-[var(--qm-surface-elevated)] p-1.5 text-[var(--qm-text-secondary)] hover:text-[var(--qm-text)] lg:hidden cursor-pointer"
            >
              <Menu className="h-4 w-4" />
            </button>
            {!desktopSidebarOpen ? (
              <button
                type="button"
                onClick={() => toggleDesktopSidebar(true)}
                aria-label="Expand sidebar"
                title="Expand sidebar"
                className="hidden rounded-md border border-[var(--qm-border)] bg-[var(--qm-surface-elevated)] p-1.5 text-[var(--qm-text-secondary)] hover:text-[var(--qm-text)] lg:inline-flex cursor-pointer"
              >
                <PanelLeftOpen className="h-4 w-4" />
              </button>
            ) : null}
            <span className="truncate text-sm font-semibold text-[var(--qm-text)]">
              Workspace Dashboard
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="hidden items-center gap-2 rounded-lg border border-[var(--qm-border)] bg-[var(--qm-surface-elevated)] px-3 py-1.5 text-xs text-[var(--qm-text-secondary)] transition-colors hover:border-[var(--qm-border-strong)] hover:text-[var(--qm-text)] md:inline-flex cursor-pointer"
            >
              <Search className="h-3.5 w-3.5" />
              <span>Quick jump</span>
              <kbd className="rounded border border-[var(--qm-border)] bg-[var(--qm-bg-secondary)] px-1.5 font-mono text-xs">
                {modKey}+K
              </kbd>
            </button>

            <Button variant="primary" size="sm" onClick={openCreateDialog}>
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">New Workspace</span>
            </Button>
          </div>
        </header>

        <main className="flex-1 overflow-x-hidden overflow-y-auto px-4 py-7 sm:px-6 xl:px-10">
          {/* Heading row */}
          <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-[var(--qm-text)]">
                Workspaces
              </h1>
              <p className="mt-1 max-w-2xl text-sm text-[var(--qm-text-secondary)]">
                Isolated environments for Oracle and PostgreSQL connections, AI provider mode,
                AST governance approvals, and query sessions.
              </p>
            </div>
          </div>

        {/* Real statistics strip + search/filter */}
        {!loading && workspaces.length > 0 ? (
          <div className="mb-6 flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 xl:flex xl:flex-wrap xl:items-center">
              <div className="flex min-w-0 items-center gap-2.5 rounded-lg border border-[var(--qm-border)] bg-[var(--qm-surface)] px-3.5 py-2 shadow-[var(--qm-shadow-sm)]">
                <Layers className="h-4 w-4 shrink-0 text-[var(--qm-accent)]" />
                <div className="min-w-0">
                  <div className="text-sm font-semibold leading-none text-[var(--qm-text)]">
                    {stats.total}
                  </div>
                  <div className="mt-1 whitespace-nowrap text-xs text-[var(--qm-text-secondary)]">Workspaces</div>
                </div>
              </div>
              <div className="flex min-w-0 items-center gap-2.5 rounded-lg border border-[var(--qm-border)] bg-[var(--qm-surface)] px-3.5 py-2 shadow-[var(--qm-shadow-sm)]">
                <Server className="h-4 w-4 shrink-0 text-[var(--qm-accent)]" />
                <div className="min-w-0">
                  <div className="text-sm font-semibold leading-none text-[var(--qm-text)]">
                    {stats.totalConnections}
                  </div>
                  <div className="mt-1 whitespace-nowrap text-xs text-[var(--qm-text-secondary)]">Connections</div>
                </div>
              </div>
              <div className="flex min-w-0 items-center gap-2.5 rounded-lg border border-[var(--qm-border)] bg-[var(--qm-surface)] px-3.5 py-2 shadow-[var(--qm-shadow-sm)]">
                <Database className="h-4 w-4 shrink-0 text-[var(--qm-accent-secondary)]" />
                <div className="min-w-0">
                  <div className="text-sm font-semibold leading-none text-[var(--qm-text)]">
                    {stats.managedCount}
                  </div>
                  <div className="mt-1 whitespace-nowrap text-xs text-[var(--qm-text-secondary)]">Managed API</div>
                </div>
              </div>
              <div className="flex min-w-0 items-center gap-2.5 rounded-lg border border-[var(--qm-border)] bg-[var(--qm-surface)] px-3.5 py-2 shadow-[var(--qm-shadow-sm)]">
                <KeyRound className="h-4 w-4 shrink-0 text-[var(--qm-success)]" />
                <div className="min-w-0">
                  <div className="text-sm font-semibold leading-none text-[var(--qm-text)]">
                    {stats.byokCount}
                  </div>
                  <div className="mt-1 whitespace-nowrap text-xs text-[var(--qm-text-secondary)]">BYOK</div>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center xl:flex-nowrap">
              <div className="inline-flex w-fit shrink-0 rounded-lg border border-[var(--qm-border)] bg-[var(--qm-bg-secondary)] p-0.5">
                {(["ALL", "QUERYMIND_API", "BYOK"] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setModeFilter(mode)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                      modeFilter === mode
                        ? "bg-[var(--qm-surface-elevated)] text-[var(--qm-text)] shadow-[var(--qm-shadow-sm)]"
                        : "text-[var(--qm-text-secondary)] hover:text-[var(--qm-text)]"
                    }`}
                  >
                    {mode === "ALL" ? "All" : mode === "BYOK" ? "BYOK" : "Managed"}
                  </button>
                ))}
              </div>

              <div className="relative w-full min-w-0 sm:min-w-[200px] sm:flex-1 xl:w-64 xl:flex-none">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--qm-text-muted)]" />
                <input
                  type="search"
                  aria-label="Search workspaces"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search workspaces..."
                  className="qm-input w-full py-1.5 pl-8 pr-3 text-xs"
                />
              </div>
            </div>
          </div>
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

        {loading ? (
          <WorkspacesSkeleton count={3} />
        ) : workspaces.length === 0 ? (
          <Card className="flex flex-col items-center justify-center py-16 text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-lg border border-[var(--qm-border)] bg-[var(--qm-bg-secondary)]">
              <FolderKanban className="h-6 w-6 text-[var(--qm-accent)]" />
            </div>
            <h2 className="text-base font-semibold text-[var(--qm-text)]">No workspaces yet</h2>
            <p className="mt-1 max-w-sm text-sm text-[var(--qm-text-secondary)]">
              Create your first workspace to configure Oracle or PostgreSQL connections and open Query Studio.
            </p>
            <Button variant="primary" size="md" className="mt-5" onClick={openCreateDialog}>
              <Plus className="h-4 w-4" />
              Create Workspace
            </Button>
          </Card>
        ) : filteredWorkspaces.length === 0 ? (
          <Card className="py-12 text-center">
            <p className="text-sm text-[var(--qm-text-secondary)]">
              No workspaces match the current search or filter.
            </p>
            <Button
              variant="ghost"
              size="sm"
              className="mt-2"
              onClick={() => {
                setSearchQuery("");
                setModeFilter("ALL");
              }}
            >
              Reset filters
            </Button>
          </Card>
        ) : (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,330px),1fr))] gap-4">
            {filteredWorkspaces.map((workspace) => (
              <Card
                key={workspace.id}
                className="flex min-w-0 flex-col justify-between p-5 transition-colors hover:border-[var(--qm-border-strong)]"
              >
                <div>
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[var(--qm-border)] bg-[var(--qm-bg-secondary)] text-[var(--qm-accent)]">
                        <Database className="h-4 w-4" />
                      </div>
                      <h2 className="truncate text-sm font-semibold text-[var(--qm-text)]">
                        {workspace.name}
                      </h2>
                    </div>
                    <Badge
                      variant={workspace.aiModePreference === "BYOK" ? "teal" : "default"}
                      className="shrink-0"
                    >
                      {AI_MODE_LABELS[workspace.aiModePreference] || workspace.aiModePreference}
                    </Badge>
                  </div>

                  <div className="mt-3.5 flex items-center justify-between gap-2 rounded-md border border-[var(--qm-border)] bg-[var(--qm-surface-elevated)] px-2.5 py-1.5">
                    <span
                      className="truncate font-mono text-xs text-[var(--qm-text-secondary)]"
                      title={workspace.id}
                    >
                      {workspace.id}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopyId(workspace.id)}
                      aria-label={`Copy ID for ${workspace.name}`}
                      title="Copy workspace ID"
                      className="shrink-0 rounded p-0.5 text-[var(--qm-text-secondary)] transition-colors hover:bg-[var(--qm-accent-soft)] hover:text-[var(--qm-text)] cursor-pointer"
                    >
                      {copiedId === workspace.id ? (
                        <Check className="h-3.5 w-3.5 text-[var(--qm-success)]" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    {(() => {
                      const conns = connectionsByWorkspace[workspace.id];
                      if (!conns) {
                        return (
                          <span className="text-xs text-[var(--qm-text-muted)]">
                            Loading connections…
                          </span>
                        );
                      }
                      if (conns.length === 0) {
                        return (
                          <Badge variant="default">0 connections</Badge>
                        );
                      }
                      const oracleCount = conns.filter((c) => c.engine === "ORACLE").length;
                      const pgCount = conns.filter((c) => c.engine === "POSTGRESQL").length;
                      return (
                        <>
                          <Badge variant="accent">
                            {conns.length} {conns.length === 1 ? "connection" : "connections"}
                          </Badge>
                          {oracleCount > 0 ? (
                            <Badge variant="default">{oracleCount} Oracle</Badge>
                          ) : null}
                          {pgCount > 0 ? (
                            <Badge variant="teal">{pgCount} PostgreSQL</Badge>
                          ) : null}
                        </>
                      );
                    })()}
                  </div>

                  <p className="mt-2.5 text-xs text-[var(--qm-text-secondary)]">
                    Updated{" "}
                    {new Date(workspace.updatedAt).toLocaleDateString(undefined, {
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                    })}
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--qm-border)] pt-3.5">
                  <Link
                    to={`/workspaces/${workspace.id}`}
                    onClick={() => {
                      try {
                        window.localStorage.setItem(LAST_WORKSPACE_KEY, workspace.id);
                      } catch {
                        // ignore storage failures
                      }
                    }}
                    className={`${buttonVariants({ variant: "primary", size: "sm" })} shrink-0 whitespace-nowrap`}
                  >
                    Open Studio
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>

                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => openEditDialog(workspace)}
                      aria-label={`Edit ${workspace.name}`}
                      className="whitespace-nowrap"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Edit</span>
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setDeletingTarget(workspace)}
                      aria-label={`Delete ${workspace.name}`}
                      className="whitespace-nowrap text-[var(--qm-error)] hover:bg-[var(--qm-error-soft)] hover:text-[var(--qm-error)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Delete</span>
                    </Button>
                  </div>
                </div>
              </Card>
            ))}

            {/* Distinct Add Workspace Card */}
            {!searchQuery.trim() && modeFilter === "ALL" ? (
              <button
                type="button"
                onClick={openCreateDialog}
                className="flex min-h-[180px] flex-col items-center justify-center rounded-lg border border-dashed border-[var(--qm-border-strong)] bg-[var(--qm-bg-secondary)]/60 p-5 text-center transition-colors hover:border-[var(--qm-accent)] hover:bg-[var(--qm-accent-soft)] cursor-pointer"
              >
                <div className="mb-2.5 flex h-9 w-9 items-center justify-center rounded-md border border-[var(--qm-border)] bg-[var(--qm-surface-elevated)] text-[var(--qm-accent)]">
                  <Plus className="h-4 w-4" />
                </div>
                <span className="text-sm font-medium text-[var(--qm-text)]">Add Workspace</span>
                <span className="mt-1 text-xs text-[var(--qm-text-secondary)]">
                  Isolate dev, staging, or production databases
                </span>
              </button>
            ) : null}
          </div>
        )}

        {/* Governance & Audit quick strip */}
        {!loading && workspaces.length > 0 ? (
          <Card className="mt-8 flex flex-col items-start justify-between gap-4 p-5 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--qm-border)] bg-[var(--qm-success-soft)] text-[var(--qm-success)]">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-[var(--qm-text)]">
                  Governance &amp; Audit History
                </h2>
                <p className="mt-0.5 max-w-2xl text-sm text-[var(--qm-text-secondary)]">
                  Every SQL statement is AST-validated before execution. Review immutable API key usage events in Settings or inspect session policy decisions inside Query Studio.
                </p>
              </div>
            </div>
            <Link
              to="/settings?tab=security"
              className={`${buttonVariants({ variant: "secondary", size: "sm" })} shrink-0 whitespace-nowrap`}
            >
              <KeyRound className="h-3.5 w-3.5" />
              Key Vault &amp; Audit
            </Link>
          </Card>
        ) : null}
        </main>
      </div>

      <CommandPalette
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        workspaces={workspaces}
      />

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent
          title={editing ? "Edit Workspace" : "Create Workspace"}
          description="Configure workspace name and default AI inference mode."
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
    </div>
  );
}
