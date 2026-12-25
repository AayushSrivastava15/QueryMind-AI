import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Activity,
  Bookmark,
  Cable,
  Cpu,
  Database,
  FileClock,
  FolderKanban,
  Hash,
  Home,
  KeyRound,
  Layers,
  LayoutDashboard,
  Menu,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Terminal,
  X,
} from "lucide-react";
import { useAuth } from "../../features/auth/AuthContext";
import { useMacros } from "../../hooks/useMacros";
import { getLastWorkspaceId, setLastWorkspaceId } from "../../lib/workspacePrefs";
import { listConnections } from "../../services/studioApi";
import { listWorkspaces } from "../../services/workspaceApi";
import type { ConnectionDto, WorkspaceDto } from "../../types/api";
import { CommandPalette, isMacPlatform } from "../app/CommandPalette";
import { UserProfileMenu } from "../app/UserProfileMenu";
import { QueryMindCubeIcon } from "../landing/BrandLogo";
import { QueryMindLogo } from "../brand/QueryMindLogo";
import {
  DashboardSidebar,
  type NavGroupData,
  type NavItemData,
  type WorkspaceOption,
} from "../ui/dashboard-sidebar";

const SIDEBAR_OPEN_KEY = "qm-workspaces-sidebar-open";

let shellCache: {
  authKey: string;
  workspaces: WorkspaceDto[];
  connectionsByWorkspace: Record<string, ConnectionDto[]>;
} | null = null;

export interface EnterpriseShellProps {
  children: ReactNode;
  breadcrumb: string;
  subBreadcrumb?: string;
  headerAction?: ReactNode;
  workspaces?: WorkspaceDto[];
  connectionsByWorkspace?: Record<string, ConnectionDto[]>;
  activeWorkspaceId?: string;
  onWorkspaceChange?: (workspaceId: string) => void;
  onCreateWorkspace?: () => void;
}

export function EnterpriseShell({
  children,
  breadcrumb,
  subBreadcrumb,
  headerAction,
  workspaces: workspacesProp,
  connectionsByWorkspace: connectionsProp,
  activeWorkspaceId: activeWorkspaceIdProp,
  onWorkspaceChange,
  onCreateWorkspace,
}: EnterpriseShellProps) {
  const { getIdToken, user, isLocalSession } = useAuth();
  const { macros } = useMacros();
  const navigate = useNavigate();
  const location = useLocation();
  const authKey = user?.uid ?? (isLocalSession ? "local" : null);

  const [fetchedWorkspaces, setFetchedWorkspaces] = useState<WorkspaceDto[]>(() =>
    authKey !== null && shellCache?.authKey === authKey ? shellCache.workspaces : [],
  );
  const [fetchedConnections, setFetchedConnections] = useState<
    Record<string, ConnectionDto[]>
  >(() =>
    authKey !== null && shellCache?.authKey === authKey
      ? shellCache.connectionsByWorkspace
      : {},
  );
  const [internalWorkspaceId, setInternalWorkspaceId] = useState<string>(() =>
    getLastWorkspaceId(),
  );
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem(SIDEBAR_OPEN_KEY);
      return saved === null ? true : saved === "true";
    } catch {
      return true;
    }
  });

  const workspaces = workspacesProp ?? fetchedWorkspaces;
  const connectionsByWorkspace = connectionsProp ?? fetchedConnections;
  const activeWorkspaceId = activeWorkspaceIdProp ?? internalWorkspaceId;

  const toggleDesktopSidebar = useCallback(() => {
    setDesktopSidebarOpen((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_OPEN_KEY, String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  // Clear in-memory cache on sign-out so switching accounts never leaks counts
  useEffect(() => {
    if (authKey === null) {
      shellCache = null;
    }
  }, [authKey]);

  // Keep cache synced when parent pages supply workspaces/connections directly
  useEffect(() => {
    if (!authKey) return;
    if (workspacesProp === undefined && connectionsProp === undefined) return;
    const prev = shellCache?.authKey === authKey ? shellCache : null;
    shellCache = {
      authKey,
      workspaces: workspacesProp ?? prev?.workspaces ?? [],
      connectionsByWorkspace: connectionsProp ?? prev?.connectionsByWorkspace ?? {},
    };
  }, [authKey, workspacesProp, connectionsProp]);

  // Load real workspaces & connections when not provided by parent page
  useEffect(() => {
    if (workspacesProp !== undefined) return;
    const controller = new AbortController();
    void (async () => {
      try {
        const token = await getIdToken();
        const items = await listWorkspaces(token, controller.signal);
        if (controller.signal.aborted) return;
        setFetchedWorkspaces(items);
        if (authKey) {
          shellCache = {
            authKey,
            workspaces: items,
            connectionsByWorkspace:
              shellCache?.authKey === authKey ? shellCache.connectionsByWorkspace : {},
          };
        }
        if (connectionsProp === undefined && items.length > 0 && typeof listConnections === "function") {
          const results = await Promise.allSettled(
            items.map(async (ws) => {
              const conns = await listConnections(token, ws.id, controller.signal);
              return [ws.id, conns] as const;
            }),
          );
          if (controller.signal.aborted) return;
          const map: Record<string, ConnectionDto[]> = {};
          for (const r of results) {
            if (r.status === "fulfilled") {
              map[r.value[0]] = r.value[1];
            }
          }
          setFetchedConnections(map);
          if (authKey) {
            shellCache = {
              authKey,
              workspaces: items,
              connectionsByWorkspace: map,
            };
          }
        }
      } catch {
        // Silent in shell; individual pages surface actionable API errors
      }
    })();
    return () => controller.abort();
  }, [authKey, getIdToken, workspacesProp, connectionsProp]);

  useEffect(() => {
    if (workspaces.length === 0) return;
    if (!workspaces.some((w) => w.id === activeWorkspaceId)) {
      const fallbackId = workspaces[0].id;
      if (onWorkspaceChange) {
        onWorkspaceChange(fallbackId);
      } else {
        setInternalWorkspaceId(fallbackId);
      }
    }
  }, [workspaces, activeWorkspaceId, onWorkspaceChange]);

  useEffect(() => {
    if (!mobileNavOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileNavOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileNavOpen]);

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

  const modKey = isMacPlatform() ? "⌘" : "Ctrl";

  const stats = useMemo(() => {
    const managedCount = workspaces.filter((w) => w.aiModePreference === "QUERYMIND_API").length;
    const byokCount = workspaces.filter((w) => w.aiModePreference === "BYOK").length;
    const totalConnections = Object.values(connectionsByWorkspace).reduce(
      (sum, list) => sum + list.length,
      0,
    );
    return { total: workspaces.length, managedCount, byokCount, totalConnections };
  }, [workspaces, connectionsByWorkspace]);

  const workspaceOptions = useMemo<WorkspaceOption[]>(
    () =>
      workspaces.map((ws) => ({
        id: ws.id,
        name: ws.name,
        subtitle: ws.aiModePreference === "BYOK" ? "BYOK" : "QueryMind API",
      })),
    [workspaces],
  );

  const activeWorkspace = useMemo(
    () => workspaces.find((ws) => ws.id === activeWorkspaceId) ?? workspaces[0] ?? null,
    [workspaces, activeWorkspaceId],
  );

  const activeNavId = useMemo(() => {
    const path = location.pathname;
    const params = new URLSearchParams(location.search);
    if (path === "/workspaces") {
      const mode = params.get("mode");
      if (mode === "managed") return "ws-managed";
      if (mode === "byok") return "ws-byok";
      return "ws-all";
    }
    if (path.startsWith("/workspaces/")) {
      const wsId = path.split("/")[2];
      return wsId ? `open-ws:${wsId}` : "query-studio";
    }
    if (path === "/connections") return "connections";
    if (path === "/saved-queries") return "saved-queries";
    if (path === "/macros") return "macros";
    if (path === "/models") return "models";
    if (path === "/local-ai") return "local-ai";
    if (path === "/usage") return "usage";
    if (path === "/security") return "security";
    if (path === "/vault") return "vault";
    if (path === "/audit") return "audit";
    if (path === "/settings") return "settings";
    return "ws-all";
  }, [location.pathname, location.search]);

  const navGroups = useMemo<NavGroupData[]>(() => {
    const workspaceItems: NavItemData[] = [
      {
        id: "ws-all",
        title: "All Workspaces",
        icon: LayoutDashboard,
        badge: stats.total > 0 ? stats.total : undefined,
      },
      {
        id: "ws-managed",
        title: "Managed API",
        icon: Database,
        badge: stats.managedCount > 0 ? stats.managedCount : undefined,
      },
      {
        id: "ws-byok",
        title: "BYOK",
        icon: KeyRound,
        badge: stats.byokCount > 0 ? stats.byokCount : undefined,
      },
      {
        id: "connections",
        title: "Connections",
        icon: Cable,
        badge: stats.totalConnections > 0 ? stats.totalConnections : undefined,
      },
      {
        id: "query-studio",
        title: "Query Studio",
        icon: FolderKanban,
        defaultOpen: location.pathname.startsWith("/workspaces"),
        children: workspaces.map((ws) => ({
          id: `open-ws:${ws.id}`,
          title: ws.name,
          icon: Hash,
          badge: connectionsByWorkspace[ws.id]?.length || undefined,
        })),
      },
      {
        id: "saved-queries",
        title: "Saved Queries",
        icon: Bookmark,
      },
      {
        id: "macros",
        title: "Macros",
        icon: Terminal,
        badge: macros.length > 0 ? macros.length : undefined,
      },
    ];

    return [
      {
        items: [
          {
            id: "search",
            title: "Search",
            icon: Search,
            shortcut: `${modKey}+K`,
          },
        ],
      },
      {
        heading: "Workspace",
        items: workspaceItems,
      },
      {
        heading: "AI Intelligence",
        items: [
          { id: "models", title: "Model Catalogue", icon: Layers },
          { id: "local-ai", title: "Local AI", icon: Cpu },
          { id: "usage", title: "Usage & Credits", icon: Activity },
        ],
      },
      {
        heading: "Governance",
        items: [
          { id: "security", title: "Security Center", icon: ShieldCheck },
          { id: "vault", title: "API Key Vault", icon: Sparkles },
          { id: "audit", title: "Audit Logs", icon: FileClock },
        ],
      },
      {
        heading: "Preferences",
        items: [
          { id: "settings", title: "Settings", icon: Settings, shortcut: "Alt+," },
        ],
      },
    ];
  }, [
    workspaces,
    connectionsByWorkspace,
    stats.total,
    stats.managedCount,
    stats.byokCount,
    stats.totalConnections,
    macros.length,
    modKey,
    location.pathname,
  ]);

  const handleWorkspaceSwitch = useCallback(
    (wsId: string) => {
      setLastWorkspaceId(wsId);
      setMobileNavOpen(false);
      if (onWorkspaceChange) {
        onWorkspaceChange(wsId);
      } else {
        setInternalWorkspaceId(wsId);
      }
    },
    [onWorkspaceChange],
  );

  const handleSidebarSelect = useCallback(
    (id: string) => {
      setMobileNavOpen(false);
      if (id === "search") {
        setPaletteOpen(true);
      } else if (id === "ws-all") {
        navigate("/workspaces");
      } else if (id === "ws-managed") {
        navigate("/workspaces?mode=managed");
      } else if (id === "ws-byok") {
        navigate("/workspaces?mode=byok");
      } else if (id === "connections") {
        navigate("/connections");
      } else if (id === "query-studio") {
        if (activeWorkspace) {
          setLastWorkspaceId(activeWorkspace.id);
          navigate(`/workspaces/${activeWorkspace.id}`);
        } else {
          navigate("/workspaces");
        }
      } else if (id.startsWith("open-ws:")) {
        const wsId = id.slice("open-ws:".length);
        setLastWorkspaceId(wsId);
        navigate(`/workspaces/${wsId}`);
      } else if (id === "saved-queries") {
        navigate("/saved-queries");
      } else if (id === "macros") {
        navigate("/macros");
      } else if (id === "models") {
        navigate("/models");
      } else if (id === "local-ai") {
        navigate("/local-ai");
      } else if (id === "usage") {
        navigate("/usage");
      } else if (id === "security") {
        navigate("/security");
      } else if (id === "vault") {
        navigate("/vault");
      } else if (id === "audit") {
        navigate("/audit");
      } else if (id === "settings") {
        navigate("/settings");
      }
    },
    [navigate, activeWorkspace],
  );

  const brandExpanded = (
    <Link to="/workspaces" className="inline-flex min-w-0 flex-col">
      <QueryMindLogo size="sm" />
      <span className="pl-8 text-[10px] font-medium leading-tight text-[var(--qm-text-muted)]">
        Database Intelligence
      </span>
    </Link>
  );

  const brandCompact = (
    <Link
      to="/workspaces"
      aria-label="QueryMind AI"
      className="flex h-8 w-8 items-center justify-center rounded-md text-[var(--qm-text)] hover:bg-[var(--qm-accent-soft)]"
    >
      <QueryMindCubeIcon className="h-5 w-5" />
    </Link>
  );

  return (
    <div className="flex h-full w-full overflow-hidden bg-[var(--qm-bg)] text-[var(--qm-text)]">
      {/* Desktop Collapsible Sidebar (Expanded 256px / Icon-only rail 68px) */}
      <aside
        aria-label="Primary sidebar"
        className="relative hidden h-full shrink-0 lg:block"
      >
        <DashboardSidebar
          ariaLabel="Workspace navigation"
          brand={brandExpanded}
          brandCollapsed={brandCompact}
          collapsed={!desktopSidebarOpen}
          onToggleCollapse={toggleDesktopSidebar}
          workspaces={workspaceOptions}
          activeWorkspaceId={activeWorkspace?.id ?? activeWorkspaceId}
          onWorkspaceSelect={handleWorkspaceSwitch}
          onCreateWorkspace={
            onCreateWorkspace
              ? () => {
                  setMobileNavOpen(false);
                  onCreateWorkspace();
                }
              : () => navigate("/workspaces?new=1")
          }
          workspaceFallback={{
            name: "QueryMind AI",
            subtitle: "No workspaces yet",
          }}
          navGroups={navGroups}
          activeId={activeNavId}
          onSelect={handleSidebarSelect}
          footer={
            <UserProfileMenu
              compact={desktopSidebarOpen}
              collapsed={!desktopSidebarOpen}
              placement="top"
            />
          }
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
          <aside className="relative z-10 h-full w-[256px] max-w-[85vw] bg-[var(--qm-bg-secondary)] shadow-xl">
            <DashboardSidebar
              className="w-full"
              ariaLabel="Workspace navigation"
              brand={brandExpanded}
              workspaces={workspaceOptions}
              activeWorkspaceId={activeWorkspace?.id ?? activeWorkspaceId}
              onWorkspaceSelect={handleWorkspaceSwitch}
              onCreateWorkspace={
                onCreateWorkspace
                  ? () => {
                      setMobileNavOpen(false);
                      onCreateWorkspace();
                    }
                  : () => {
                      setMobileNavOpen(false);
                      navigate("/workspaces?new=1");
                    }
              }
              workspaceFallback={{
                name: "QueryMind AI",
                subtitle: "No workspaces yet",
              }}
              navGroups={navGroups}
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

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-[var(--qm-border)] bg-[var(--qm-surface)] px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5 text-sm">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="cursor-pointer rounded-md border border-[var(--qm-border)] bg-[var(--qm-surface-elevated)] p-1.5 text-[var(--qm-text-secondary)] hover:text-[var(--qm-text)] lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <Link
              to="/workspaces"
              aria-label="Workspaces home"
              className="hidden text-[var(--qm-text-muted)] transition-colors hover:text-[var(--qm-text)] sm:inline-flex"
            >
              <Home className="h-4 w-4" />
            </Link>
            <span className="hidden truncate text-[var(--qm-text-muted)] sm:inline">
              {activeWorkspace?.name ?? "QueryMind AI"}
            </span>
            <span className="hidden text-[var(--qm-text-muted)] sm:inline">/</span>
            <span
              className={
                subBreadcrumb
                  ? "hidden truncate text-[var(--qm-text-muted)] md:inline"
                  : "truncate font-semibold text-[var(--qm-text)]"
              }
            >
              {breadcrumb}
            </span>
            {subBreadcrumb ? (
              <>
                <span className="hidden text-[var(--qm-text-muted)] md:inline">/</span>
                <span className="truncate font-semibold text-[var(--qm-text)]">
                  {subBreadcrumb}
                </span>
              </>
            ) : null}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="hidden cursor-pointer items-center gap-2 rounded-lg border border-[var(--qm-border)] bg-[var(--qm-surface-elevated)] px-3 py-1.5 text-xs text-[var(--qm-text-secondary)] transition-colors hover:border-[var(--qm-border-strong)] hover:text-[var(--qm-text)] md:inline-flex"
            >
              <Search className="h-3.5 w-3.5" />
              <span>Quick jump</span>
              <kbd className="rounded border border-[var(--qm-border)] bg-[var(--qm-bg-secondary)] px-1.5 font-mono text-[11px]">
                {modKey}+K
              </kbd>
            </button>
            {headerAction}
          </div>
        </header>

        <main className="flex-1 overflow-x-hidden overflow-y-auto px-4 py-6 sm:px-6 xl:px-8">
          {children}
        </main>
      </div>

      <CommandPalette
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        workspaces={workspaces}
      />
    </div>
  );
}
