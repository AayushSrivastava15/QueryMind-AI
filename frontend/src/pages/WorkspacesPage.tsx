import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { MotionConfig } from "motion/react";
import {
  AlertCircle,
  ArrowRight,
  Check,
  Copy,
  Database,
  Edit3,
  FolderKanban,
  Hash,
  KeyRound,
  LayoutDashboard,
  Loader2,
  LogIn,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Terminal,
  Trash2,
  X,
} from "lucide-react";
import { CommandPalette, isMacPlatform } from "../components/app/CommandPalette";
import { UserProfileMenu } from "../components/app/UserProfileMenu";
import { Badge } from "../components/ui/badge";
import { Button, buttonVariants } from "../components/ui/button";
import { Card } from "../components/ui/card";
import {
  CorbelBarChart,
  CorbelDonut,
  CorbelGauge,
  CorbelKpiTile,
  CorbelMiniBars,
  CorbelMiniRing,
  CorbelSegmented,
  type CorbelBarItem,
  type CorbelDonutPart,
} from "../components/ui/corbel-primitives";
import {
  DashboardSidebar,
  type NavGroupData,
  type NavItemData,
  type WorkspaceOption,
} from "../components/ui/dashboard-sidebar";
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
  const { authError, getIdToken, isLocalSession, signOut } = useAuth();
  const navigate = useNavigate();

  const [workspaces, setWorkspaces] = useState<WorkspaceDto[]>([]);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string>(() => {
    try {
      return window.localStorage.getItem(LAST_WORKSPACE_KEY) || "";
    } catch {
      return "";
    }
  });
  const [connectionsByWorkspace, setConnectionsByWorkspace] = useState<
    Record<string, ConnectionDto[]>
  >({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [modeFilter, setModeFilter] = useState<"ALL" | AiModePreference>("ALL");
  const [donutView, setDonutView] = useState<"engines" | "modes">("engines");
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
      } else if (event.altKey && event.key === ",") {
        event.preventDefault();
        navigate("/settings");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [navigate]);

  useEffect(() => {
    if (workspaces.length === 0) {
      if (activeWorkspaceId) setActiveWorkspaceId("");
      return;
    }
    if (!workspaces.some((w) => w.id === activeWorkspaceId)) {
      setActiveWorkspaceId(workspaces[0].id);
    }
  }, [workspaces, activeWorkspaceId]);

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

  const scopedWorkspaces = useMemo(() => {
    if (modeFilter === "ALL") return workspaces;
    return workspaces.filter((w) => w.aiModePreference === modeFilter);
  }, [workspaces, modeFilter]);

  const metrics = useMemo(() => {
    let totalConnections = 0;
    let oracleCount = 0;
    let pgCount = 0;
    let tlsConnections = 0;
    let connectedWorkspaces = 0;

    for (const ws of scopedWorkspaces) {
      const conns = connectionsByWorkspace[ws.id] ?? [];
      if (conns.length > 0) connectedWorkspaces += 1;
      totalConnections += conns.length;
      for (const conn of conns) {
        if (conn.engine === "ORACLE") oracleCount += 1;
        else if (conn.engine === "POSTGRESQL") pgCount += 1;
        if (conn.sslMode === "REQUIRE" || conn.sslMode === "VERIFY_FULL") {
          tlsConnections += 1;
        }
      }
    }

    const readinessScore =
      scopedWorkspaces.length === 0
        ? 0
        : Math.round(
            (connectedWorkspaces / scopedWorkspaces.length) * 50 +
              (totalConnections > 0 ? (tlsConnections / totalConnections) * 50 : 0),
          );

    let readinessNote: [string, string];
    if (totalConnections === 0) {
      readinessNote = [
        "No connections configured yet",
        "Add an Oracle or PostgreSQL connection inside Studio to enable schema introspection and AST-governed queries.",
      ];
    } else if (tlsConnections < totalConnections) {
      readinessNote = [
        "Enable TLS on remaining connections",
        `${tlsConnections} of ${totalConnections} connections enforce encrypted transport. Enable REQUIRE or VERIFY_FULL SSL in Studio.`,
      ];
    } else if (connectedWorkspaces < scopedWorkspaces.length) {
      readinessNote = [
        "Almost all workspaces connected",
        `${connectedWorkspaces} of ${scopedWorkspaces.length} workspaces have active database connections with TLS enabled.`,
      ];
    } else {
      readinessNote = [
        "All workspaces governed & ready",
        "Every workspace has database connections configured with encrypted TLS transport and AST policy checks.",
      ];
    }

    const bars: CorbelBarItem[] = [...scopedWorkspaces]
      .map((ws) => {
        const conns = connectionsByWorkspace[ws.id] ?? [];
        const wsPg = conns.filter((c) => c.engine === "POSTGRESQL").length;
        const wsOracle = conns.filter((c) => c.engine === "ORACLE").length;
        const modeLabel = AI_MODE_LABELS[ws.aiModePreference] || ws.aiModePreference;
        return {
          id: ws.id,
          label: ws.name,
          value: conns.length,
          detail: `${wsPg} PG · ${wsOracle} Oracle · ${modeLabel}`,
        };
      })
      .sort((a, b) => b.value - a.value);

    const miniBarValues =
      bars.some((b) => b.value > 0)
        ? bars.slice(0, 4).map((b) => b.value)
        : [stats.managedCount, stats.byokCount];

    return {
      totalConnections,
      oracleCount,
      pgCount,
      tlsConnections,
      connectedWorkspaces,
      readinessScore,
      readinessNote,
      bars,
      miniBarValues,
    };
  }, [scopedWorkspaces, connectionsByWorkspace, stats.managedCount, stats.byokCount]);

  const donutParts = useMemo<CorbelDonutPart[]>(() => {
    if (donutView === "modes") {
      return [
        {
          id: "mode-managed",
          label: "Managed API",
          value: stats.managedCount,
          shade: "var(--qm-accent)",
        },
        {
          id: "mode-byok",
          label: "BYOK",
          value: stats.byokCount,
          shade: "var(--qm-text-muted)",
        },
      ];
    }
    return [
      {
        id: "engine-pg",
        label: "PostgreSQL",
        value: metrics.pgCount,
        shade: "var(--qm-accent)",
      },
      {
        id: "engine-oracle",
        label: "Oracle",
        value: metrics.oracleCount,
        shade: "var(--qm-text-muted)",
      },
    ];
  }, [donutView, stats.managedCount, stats.byokCount, metrics.pgCount, metrics.oracleCount]);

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

  const workspaceOptions = useMemo<WorkspaceOption[]>(
    () =>
      workspaces.map((ws) => ({
        id: ws.id,
        name: ws.name,
        subtitle: AI_MODE_LABELS[ws.aiModePreference] || ws.aiModePreference,
      })),
    [workspaces],
  );

  const activeWorkspace = useMemo(
    () => workspaces.find((ws) => ws.id === activeWorkspaceId) ?? workspaces[0] ?? null,
    [workspaces, activeWorkspaceId],
  );

  const activeNavId =
    modeFilter === "QUERYMIND_API"
      ? "filter-managed"
      : modeFilter === "BYOK"
        ? "filter-byok"
        : "filter-all";

  const activeViewLabel =
    modeFilter === "QUERYMIND_API"
      ? "Managed API"
      : modeFilter === "BYOK"
        ? "BYOK"
        : "Workspaces";

  const navGroups = useMemo<NavGroupData[]>(() => {
    const workspaceItems: NavItemData[] = [
      {
        id: "filter-managed",
        title: "Managed API",
        icon: Database,
        badge: stats.managedCount > 0 ? stats.managedCount : undefined,
      },
      {
        id: "filter-byok",
        title: "BYOK",
        icon: KeyRound,
        badge: stats.byokCount > 0 ? stats.byokCount : undefined,
      },
    ];

    if (workspaces.length > 0) {
      workspaceItems.push({
        id: "studio-list",
        title: "Query Studio",
        icon: FolderKanban,
        defaultOpen: true,
        children: workspaces.map((ws) => ({
          id: `open-ws:${ws.id}`,
          title: ws.name,
          icon: Hash,
          badge: connectionsByWorkspace[ws.id]?.length || undefined,
        })),
      });
    }

    return [
      {
        items: [
          {
            id: "search",
            title: "Search",
            icon: Search,
            shortcut: `${modKey}+K`,
          },
          {
            id: "filter-all",
            title: "All Workspaces",
            icon: LayoutDashboard,
            badge: workspaces.length > 0 ? workspaces.length : undefined,
          },
        ],
      },
      {
        heading: "Workspaces",
        items: workspaceItems,
      },
      {
        heading: "Governance",
        items: [
          {
            id: "vault",
            title: "API Key Vault",
            icon: ShieldCheck,
          },
          {
            id: "shortcuts",
            title: "Shortcuts & Macros",
            icon: Terminal,
          },
        ],
      },
    ];
  }, [workspaces, connectionsByWorkspace, stats.managedCount, stats.byokCount, modKey]);

  const bottomItems = useMemo<NavItemData[]>(
    () => [
      {
        id: "settings",
        title: "Settings",
        icon: Settings,
        shortcut: "Alt+,",
      },
      {
        id: "auth-action",
        title: isLocalSession ? "Sign in" : "Log out",
        icon: isLocalSession ? LogIn : LogOut,
      },
    ],
    [isLocalSession],
  );

  const handleWorkspaceSwitch = useCallback((wsId: string) => {
    setActiveWorkspaceId(wsId);
    setMobileNavOpen(false);
    try {
      window.localStorage.setItem(LAST_WORKSPACE_KEY, wsId);
    } catch {
      // ignore storage failures
    }
  }, []);

  const handleSidebarSelect = useCallback(
    (id: string) => {
      setMobileNavOpen(false);
      if (id === "search") {
        setPaletteOpen(true);
      } else if (id === "filter-all") {
        setModeFilter("ALL");
      } else if (id === "filter-managed") {
        setModeFilter("QUERYMIND_API");
      } else if (id === "filter-byok") {
        setModeFilter("BYOK");
      } else if (id.startsWith("open-ws:")) {
        const wsId = id.slice("open-ws:".length);
        try {
          window.localStorage.setItem(LAST_WORKSPACE_KEY, wsId);
        } catch {
          // ignore storage failures
        }
        navigate(`/workspaces/${wsId}`);
      } else if (id === "vault") {
        navigate("/settings?tab=security");
      } else if (id === "shortcuts") {
        navigate("/settings?tab=shortcuts");
      } else if (id === "settings") {
        navigate("/settings");
      } else if (id === "auth-action") {
        if (isLocalSession) {
          void signOut().then(() => navigate("/login"));
        } else {
          void signOut();
        }
      }
    },
    [isLocalSession, navigate, signOut],
  );

  return (
    <div className="flex h-full w-full overflow-hidden bg-[var(--qm-bg)] text-[var(--qm-text)]">
      {/* Desktop Full-Height Collapsible Sidebar */}
      <aside
        aria-label="Workspaces sidebar"
        className={`hidden h-full shrink-0 overflow-hidden bg-[var(--qm-bg-secondary)] transition-all duration-300 ease-in-out lg:block ${
          desktopSidebarOpen
            ? "w-[260px] border-r border-[var(--qm-border)] opacity-100"
            : "w-0 border-r-0 opacity-0"
        }`}
      >
        <DashboardSidebar
          className="w-[260px] border-none"
          ariaLabel="Workspace navigation"
          workspaces={workspaceOptions}
          activeWorkspaceId={activeWorkspaceId}
          onWorkspaceSelect={handleWorkspaceSwitch}
          onCreateWorkspace={() => {
            setMobileNavOpen(false);
            openCreateDialog();
          }}
          workspaceFallback={{
            name: "QueryMind AI",
            subtitle: "No workspaces yet",
          }}
          navGroups={navGroups}
          bottomItems={bottomItems}
          activeId={activeNavId}
          onSelect={handleSidebarSelect}
          footer={<UserProfileMenu compact placement="top" />}
        />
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
          <aside className="relative z-10 h-full w-[260px] max-w-[85vw] border-r border-[var(--qm-border)] bg-[var(--qm-bg-secondary)]">
            <DashboardSidebar
              className="w-full border-none"
              ariaLabel="Workspace navigation"
              workspaces={workspaceOptions}
              activeWorkspaceId={activeWorkspaceId}
              onWorkspaceSelect={handleWorkspaceSwitch}
              onCreateWorkspace={() => {
                setMobileNavOpen(false);
                openCreateDialog();
              }}
              workspaceFallback={{
                name: "QueryMind AI",
                subtitle: "No workspaces yet",
              }}
              navGroups={navGroups}
              bottomItems={bottomItems}
              activeId={activeNavId}
              onSelect={handleSidebarSelect}
              headerExtra={
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(false)}
                  aria-label="Close navigation menu"
                  className="cursor-pointer rounded-md p-1.5 text-[var(--qm-text-secondary)] hover:bg-[var(--qm-accent-soft)] hover:text-[var(--qm-text)]"
                >
                  <X className="h-4 w-4" />
                </button>
              }
              footer={<UserProfileMenu compact placement="top" />}
            />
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
              className="cursor-pointer rounded-md border border-[var(--qm-border)] bg-[var(--qm-surface-elevated)] p-1.5 text-[var(--qm-text-secondary)] hover:text-[var(--qm-text)] lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => toggleDesktopSidebar(!desktopSidebarOpen)}
              aria-label={desktopSidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
              title={desktopSidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
              className="hidden cursor-pointer rounded-md p-1.5 text-[var(--qm-text-secondary)] transition-colors hover:bg-[var(--qm-accent-soft)] hover:text-[var(--qm-text)] lg:inline-flex"
            >
              {desktopSidebarOpen ? (
                <PanelLeftClose className="h-[18px] w-[18px]" strokeWidth={1.5} />
              ) : (
                <PanelLeftOpen className="h-[18px] w-[18px]" strokeWidth={1.5} />
              )}
            </button>
            <div className="flex min-w-0 items-center gap-2 text-sm text-[var(--qm-text-muted)]">
              <span className="hidden truncate sm:inline">
                {activeWorkspace?.name ?? "QueryMind AI"}
              </span>
              <span className="hidden sm:inline">/</span>
              <span className="truncate font-medium text-[var(--qm-text)]">
                {activeViewLabel}
              </span>
            </div>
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
          <MotionConfig reducedMotion="user">
            {/* Heading & Corbel Control Row */}
            <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <h1 className="text-[28px] font-semibold leading-[1.08] tracking-[-0.025em] text-[var(--qm-text)]">
                  Workspaces
                </h1>
                <p className="mt-1.5 max-w-2xl text-sm text-[var(--qm-text-secondary)]">
                  Isolated environments for Oracle and PostgreSQL connections, AI provider mode,
                  AST governance approvals, and query sessions.
                </p>
              </div>

              {!loading && workspaces.length > 0 ? (
                <div className="flex flex-wrap items-center gap-2.5">
                  <CorbelSegmented
                    tabs
                    label="AI provider filter"
                    items={[
                      { id: "ALL", label: "All", count: stats.total },
                      { id: "QUERYMIND_API", label: "Managed", count: stats.managedCount },
                      { id: "BYOK", label: "BYOK", count: stats.byokCount },
                    ]}
                    value={modeFilter}
                    onChange={setModeFilter}
                  />
                  <div className="relative w-full min-w-[200px] sm:w-56">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--qm-text-muted)]" />
                    <input
                      type="search"
                      aria-label="Search workspaces"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search workspaces..."
                      className="qm-input w-full rounded-full py-1.5 pl-8 pr-3 text-xs"
                    />
                  </div>
                </div>
              ) : null}
            </div>

            {/* Row 1: Animated Corbel Monochrome KPI Tiles */}
            {!loading && workspaces.length > 0 ? (
              <section
                aria-label="Workspace key metrics"
                className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
              >
                <CorbelKpiTile
                  index={0}
                  variant="hero"
                  label="Workspaces"
                  infoTip="Total isolated QueryMind AI workspaces under your account."
                  value={stats.total}
                  subtitle={`${stats.managedCount} managed · ${stats.byokCount} BYOK`}
                  footerLabel="Add new workspace"
                  onFooterClick={openCreateDialog}
                  visual={<CorbelMiniBars values={metrics.miniBarValues} delay={0.12} />}
                />
                <CorbelKpiTile
                  index={1}
                  variant="surface"
                  label="Connections"
                  infoTip="Configured Oracle and PostgreSQL connections in the current view."
                  value={metrics.totalConnections}
                  subtitle={`${metrics.pgCount} PostgreSQL · ${metrics.oracleCount} Oracle`}
                  footerLabel="Open Studio"
                  onFooterClick={() => {
                    if (activeWorkspace) {
                      try {
                        window.localStorage.setItem(LAST_WORKSPACE_KEY, activeWorkspace.id);
                      } catch {
                        // ignore storage failures
                      }
                      navigate(`/workspaces/${activeWorkspace.id}`);
                    } else {
                      openCreateDialog();
                    }
                  }}
                  visual={
                    <CorbelMiniRing
                      share={
                        scopedWorkspaces.length > 0
                          ? metrics.connectedWorkspaces / scopedWorkspaces.length
                          : 0
                      }
                      delay={0.16}
                    />
                  }
                />
                <CorbelKpiTile
                  index={2}
                  variant="surface"
                  label="TLS Encrypted"
                  infoTip="Connections enforcing REQUIRE or VERIFY_FULL SSL transport."
                  value={metrics.tlsConnections}
                  subtitle={
                    metrics.totalConnections > 0
                      ? `${metrics.tlsConnections} of ${metrics.totalConnections} secured`
                      : "No connections yet"
                  }
                  footerLabel="Security policy"
                  onFooterClick={() => navigate("/settings?tab=security")}
                  visual={
                    <CorbelMiniRing
                      share={
                        metrics.totalConnections > 0
                          ? metrics.tlsConnections / metrics.totalConnections
                          : 0
                      }
                      delay={0.2}
                    />
                  }
                />
                <CorbelKpiTile
                  index={3}
                  variant="surface"
                  label="BYOK Workspaces"
                  infoTip="Workspaces configured to use your own encrypted AI provider keys."
                  value={stats.byokCount}
                  subtitle={`${stats.managedCount} using Managed API`}
                  footerLabel="API Key Vault"
                  onFooterClick={() => navigate("/settings?tab=security")}
                  visual={
                    <CorbelMiniRing
                      share={stats.total > 0 ? stats.byokCount / stats.total : 0}
                      delay={0.24}
                    />
                  }
                />
              </section>
            ) : null}

            {/* Row 2: Corbel Visual Analytics Row */}
            {!loading && workspaces.length > 0 ? (
              <div className="mb-7 grid grid-cols-12 gap-4">
                <div className="col-span-12 xl:col-span-4 flex flex-col [&>section]:flex-1">
                  <CorbelGauge
                    score={metrics.readinessScore}
                    title="Workspace readiness"
                    infoTip="Computed from connected workspaces (50%) and TLS-encrypted connections (50%)."
                    headline={metrics.readinessNote[0]}
                    description={metrics.readinessNote[1]}
                    actionLabel={activeWorkspace ? "Open active Studio" : undefined}
                    onAction={
                      activeWorkspace
                        ? () => {
                            try {
                              window.localStorage.setItem(LAST_WORKSPACE_KEY, activeWorkspace.id);
                            } catch {
                              // ignore storage failures
                            }
                            navigate(`/workspaces/${activeWorkspace.id}`);
                          }
                        : undefined
                    }
                  />
                </div>

                <div className="col-span-12 xl:col-span-4 flex flex-col [&>section]:flex-1">
                  <CorbelBarChart
                    title="Connections by workspace"
                    infoTip="Database connections configured per workspace in the current view."
                    subtitle={`${metrics.totalConnections} total`}
                    items={metrics.bars}
                    emptyText="No workspaces match the active filter."
                    onSelectItem={(wsId) => {
                      try {
                        window.localStorage.setItem(LAST_WORKSPACE_KEY, wsId);
                      } catch {
                        // ignore storage failures
                      }
                      navigate(`/workspaces/${wsId}`);
                    }}
                  />
                </div>

                <div className="col-span-12 xl:col-span-4 flex flex-col [&>section]:flex-1">
                  <CorbelDonut
                    title={donutView === "engines" ? "Database engines" : "AI provider modes"}
                    infoTip="Distribution of configured database engines or workspace inference modes."
                    totalLabel={
                      donutView === "engines"
                        ? "Configured connections"
                        : "Total workspaces"
                    }
                    parts={donutParts}
                    emptyText={
                      donutView === "engines"
                        ? "No database connections configured yet."
                        : "No workspaces configured yet."
                    }
                    headerControl={
                      <CorbelSegmented
                        small
                        tabs
                        label="Breakdown view"
                        items={[
                          { id: "engines", label: "Engines" },
                          { id: "modes", label: "AI Mode" },
                        ]}
                        value={donutView}
                        onChange={setDonutView}
                      />
                    }
                  />
                </div>
              </div>
            ) : null}

            {authError || error ? (
              <div
                role="alert"
                className="mb-6 flex items-start justify-between gap-3 rounded-xl border border-[var(--qm-error)]/30 bg-[var(--qm-error-soft)] p-3.5 text-sm text-[var(--qm-error)]"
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
              <div className="qm-corbel-pane flex flex-col items-center justify-center py-16 text-center">
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-[var(--qm-border)] bg-[var(--qm-bg-secondary)]">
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
              </div>
            ) : filteredWorkspaces.length === 0 ? (
              <Card className="rounded-[20px] py-12 text-center">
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
              <>
                <div className="mb-3 flex items-center gap-2">
                  <h2 className="text-sm font-semibold text-[var(--qm-text)]">
                    Workspace directory
                  </h2>
                  <span className="rounded-full border border-[var(--qm-border)] bg-[var(--qm-bg-secondary)] px-2 py-0.5 text-[11px] font-medium text-[var(--qm-text-secondary)] tabular-nums">
                    {filteredWorkspaces.length}
                  </span>
                </div>

                <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,330px),1fr))] gap-4">
                  {filteredWorkspaces.map((workspace) => (
                    <div
                      key={workspace.id}
                      className="qm-corbel-pane flex min-w-0 flex-col justify-between p-5 transition-colors hover:border-[var(--qm-border-strong)]"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2.5">
                          <div className="flex min-w-0 items-center gap-2.5">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--qm-border)] bg-[var(--qm-bg-secondary)] text-[var(--qm-accent)]">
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

                        <div className="mt-3.5 flex items-center justify-between gap-2 rounded-lg border border-[var(--qm-border)] bg-[var(--qm-surface-elevated)] px-2.5 py-1.5">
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
                            className="shrink-0 cursor-pointer rounded p-0.5 text-[var(--qm-text-secondary)] transition-colors hover:bg-[var(--qm-accent-soft)] hover:text-[var(--qm-text)]"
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
                    </div>
                  ))}

                  {/* Distinct Add Workspace Card */}
                  {!searchQuery.trim() && modeFilter === "ALL" ? (
                    <button
                      type="button"
                      onClick={openCreateDialog}
                      className="flex min-h-[180px] cursor-pointer flex-col items-center justify-center rounded-[20px] border border-dashed border-[var(--qm-border-strong)] bg-[var(--qm-bg-secondary)]/60 p-5 text-center transition-colors hover:border-[var(--qm-accent)] hover:bg-[var(--qm-accent-soft)]"
                    >
                      <div className="mb-2.5 flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--qm-border)] bg-[var(--qm-surface-elevated)] text-[var(--qm-accent)]">
                        <Plus className="h-4 w-4" />
                      </div>
                      <span className="text-sm font-medium text-[var(--qm-text)]">Add Workspace</span>
                      <span className="mt-1 text-xs text-[var(--qm-text-secondary)]">
                        Isolate dev, staging, or production databases
                      </span>
                    </button>
                  ) : null}
                </div>
              </>
            )}

            {/* Governance & Audit quick strip */}
            {!loading && workspaces.length > 0 ? (
              <div className="qm-corbel-pane mt-7 flex flex-col items-start justify-between gap-4 p-5 sm:flex-row sm:items-center">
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
              </div>
            ) : null}
          </MotionConfig>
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
