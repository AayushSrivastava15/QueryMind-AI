import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowLeft,
  Check,
  Code2,
  Copy,
  KeyRound,
  Keyboard,
  LayoutGrid,
  Lock,
  LogIn,
  LogOut,
  Menu,
  Monitor,
  Moon,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Plus,
  Server,
  ShieldCheck,
  Sun,
  Terminal,
  Trash2,
  Type,
  User as UserIcon,
  X,
} from "lucide-react";
import { isMacPlatform, CommandPalette } from "../components/app/CommandPalette";
import { UserProfileMenu } from "../components/app/UserProfileMenu";
import { QueryMindLogo } from "../components/brand/QueryMindLogo";
import { ByokVaultDialog } from "../components/studio/ByokVaultDialog";
import {
  useTheme,
  type FontSizePreference,
  type ThemePreference,
} from "../components/theme/ThemeProvider";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import { Card } from "../components/ui/card";
import { Select } from "../components/ui/select";
import { useAuth } from "../features/auth/AuthContext";
import {
  formatKeyboardEventShortcut,
  useMacros,
  type MacroTarget,
  type UserMacro,
} from "../hooks/useMacros";
import { listWorkspaces } from "../services/workspaceApi";
import type { ByokCredentialDto, WorkspaceDto } from "../types/api";

type SettingsSection = "profile" | "appearance" | "security" | "shortcuts";

const NAV_ITEMS: {
  id: SettingsSection;
  label: string;
  description: string;
  icon: typeof UserIcon;
}[] = [
  {
    id: "profile",
    label: "Profile Information",
    description: "Identity, role & account ID",
    icon: UserIcon,
  },
  {
    id: "appearance",
    label: "Appearance",
    description: "Theme & text size",
    icon: Palette,
  },
  {
    id: "security",
    label: "Privacy & Security",
    description: "API keys, encryption & data policy",
    icon: ShieldCheck,
  },
  {
    id: "shortcuts",
    label: "Keyboard Shortcuts",
    description: "Quick navigation keys",
    icon: Keyboard,
  },
];

const THEME_CARDS: {
  value: ThemePreference;
  title: string;
  description: string;
  icon: typeof Sun;
}[] = [
  {
    value: "light",
    title: "Light Grey",
    description: "Default calm blue-grey desktop surface (#E7ECEF).",
    icon: Sun,
  },
  {
    value: "dark",
    title: "Dark",
    description: "Low-glare slate developer interface (#0B0F16).",
    icon: Moon,
  },
  {
    value: "system",
    title: "System (Automatic)",
    description: "Matches your Windows or macOS appearance automatically.",
    icon: Monitor,
  },
];

const FONT_SIZE_CARDS: {
  value: FontSizePreference;
  title: string;
  description: string;
  sampleClass: string;
}[] = [
  {
    value: "compact",
    title: "Compact",
    description: "Fits more tables and query turns on smaller screens (15px base).",
    sampleClass: "text-[13px]",
  },
  {
    value: "comfortable",
    title: "Comfortable",
    description: "Balanced default readability across Studio and dashboards (16px base).",
    sampleClass: "text-sm",
  },
  {
    value: "large",
    title: "Large",
    description: "Bigger text and easier scanning for extended sessions (17.5px base).",
    sampleClass: "text-base",
  },
];

function isValidSection(value: string | null): value is SettingsSection {
  return (
    value === "profile" ||
    value === "appearance" ||
    value === "security" ||
    value === "shortcuts"
  );
}

export function SettingsPage() {
  const { user, profile, isLocalSession, signOut, getIdToken } = useAuth();
  const navigate = useNavigate();
  const { preference, resolvedTheme, setPreference, fontSize, setFontSize } = useTheme();
  const prefersReducedMotion = useReducedMotion();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialTab = searchParams.get("tab");
  const activeSection: SettingsSection = isValidSection(initialTab) ? initialTab : "profile";
  const activeMeta = NAV_ITEMS.find((item) => item.id === activeSection) ?? NAV_ITEMS[0];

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
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [workspaces, setWorkspaces] = useState<WorkspaceDto[]>([]);
  const [selectedWorkspaceId, setSelectedWorkspaceId] = useState("");
  const [vaultOpen, setVaultOpen] = useState(false);
  const [workspaceLoadError, setWorkspaceLoadError] = useState<string | null>(null);
  const [keyCountHint, setKeyCountHint] = useState<number | null>(null);
  const [copiedAccountId, setCopiedAccountId] = useState(false);
  const { macros, addMacro, updateMacro, deleteMacro } = useMacros();
  const [macroFormOpen, setMacroFormOpen] = useState(false);
  const [editingMacroId, setEditingMacroId] = useState<string | null>(null);
  const [macroName, setMacroName] = useState("");
  const [macroShortcut, setMacroShortcut] = useState("");
  const [macroTarget, setMacroTarget] = useState<MacroTarget>("prompt");
  const [macroContent, setMacroContent] = useState("");
  const [macroRecording, setMacroRecording] = useState(false);
  const [macroError, setMacroError] = useState<string | null>(null);

  const modKey = isMacPlatform() ? "Cmd" : "Ctrl";

  const selectSection = useCallback(
    (section: SettingsSection) => {
      setMobileNavOpen(false);
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.set("tab", section);
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  const handleKeysChanged = useCallback((keys: ByokCredentialDto[]) => {
    setKeyCountHint(keys.filter((k) => k.status === "ACTIVE").length);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const token = await getIdToken();
        const items = await listWorkspaces(token, controller.signal);
        setWorkspaces(items);
        if (items.length > 0) {
          let preferred = items[0].id;
          try {
            const last = window.localStorage.getItem("qm-last-workspace-id");
            if (last && items.some((w) => w.id === last)) {
              preferred = last;
            }
          } catch {
            // ignore storage failures
          }
          setSelectedWorkspaceId(preferred);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setWorkspaceLoadError("Unable to load workspaces for API Key Vault.");
      }
    })();
    return () => controller.abort();
  }, [getIdToken]);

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

  const email = isLocalSession
    ? "Not signed in (Using locally)"
    : profile?.email || user?.email || "Not available";
  const displayName = isLocalSession
    ? "Using Locally"
    : profile?.displayName || user?.displayName || "Not set";
  const accountId = isLocalSession ? "" : profile?.userId || user?.uid || "";

  async function handleCopyAccountId() {
    if (!accountId) return;
    try {
      await navigator.clipboard.writeText(accountId);
      setCopiedAccountId(true);
      window.setTimeout(() => setCopiedAccountId(false), 1500);
    } catch {
      setCopiedAccountId(false);
    }
  }

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[var(--qm-bg-secondary)]">
      {/* Brand Header */}
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-[var(--qm-border)] px-4">
        <Link to="/workspaces" className="min-w-0">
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

      {/* Scrollable Sidebar Nav */}
      <div className="flex-1 space-y-5 overflow-y-auto p-3">
        <div>
          <Link
            to="/workspaces"
            className="flex items-center gap-2 rounded-lg border border-[var(--qm-border)] bg-[var(--qm-surface-elevated)] px-3 py-2 text-xs font-medium text-[var(--qm-text)] shadow-[var(--qm-shadow-sm)] transition-colors hover:border-[var(--qm-accent)]"
          >
            <ArrowLeft className="h-3.5 w-3.5 text-[var(--qm-text-secondary)]" />
            Back to Workspaces
          </Link>
        </div>

        <nav aria-label="Settings sections" className="space-y-1">
          <p className="px-2.5 pb-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--qm-text-muted)]">
            Settings
          </p>
          {NAV_ITEMS.map(({ id, label, description, icon: Icon }) => {
            const active = activeSection === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => selectSection(id)}
                aria-current={active ? "page" : undefined}
                className={`flex w-full items-start gap-2.5 rounded-lg border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                  active
                    ? "border-[var(--qm-accent)]/40 bg-[var(--qm-accent-soft)] text-[var(--qm-text)]"
                    : "border-transparent text-[var(--qm-text-secondary)] hover:border-[var(--qm-border)] hover:bg-[var(--qm-surface)] hover:text-[var(--qm-text)]"
                }`}
              >
                <Icon
                  className={`mt-0.5 h-4 w-4 shrink-0 ${
                    active ? "text-[var(--qm-accent)]" : "text-[var(--qm-text-muted)]"
                  }`}
                />
                <span className="min-w-0">
                  <span className="block text-sm font-medium leading-tight">{label}</span>
                  <span className="mt-0.5 block truncate text-xs text-[var(--qm-text-muted)]">
                    {description}
                  </span>
                </span>
              </button>
            );
          })}
        </nav>

        <div className="space-y-1 border-t border-[var(--qm-border)] pt-4">
          <p className="px-2.5 pb-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--qm-text-muted)]">
            Workspace App
          </p>
          <Link
            to="/workspaces"
            className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-[var(--qm-text-secondary)] transition-colors hover:bg-[var(--qm-surface)] hover:text-[var(--qm-text)]"
          >
            <LayoutGrid className="h-4 w-4 text-[var(--qm-text-muted)]" />
            Workspaces
          </Link>
          <Link
            to="/status"
            className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-[var(--qm-text-secondary)] transition-colors hover:bg-[var(--qm-surface)] hover:text-[var(--qm-text)]"
          >
            <Server className="h-4 w-4 text-[var(--qm-text-muted)]" />
            System Status
          </Link>
        </div>
      </div>

      {/* Bottom Profile Menu */}
      <div className="shrink-0 border-t border-[var(--qm-border)] p-2.5">
        <UserProfileMenu compact placement="top" />
      </div>
    </div>
  );

  return (
    <div className="flex h-full w-full overflow-hidden bg-[var(--qm-bg)] text-[var(--qm-text)]">
      {/* Desktop Full-Height Collapsible Sidebar */}
      <aside
        aria-label="Settings sidebar"
        className={`hidden h-full shrink-0 border-r border-[var(--qm-border)] transition-[width] duration-200 lg:block ${
          desktopSidebarOpen ? "w-[272px]" : "w-0 overflow-hidden border-r-0"
        }`}
      >
        <div className="h-full w-[272px]">{sidebarContent}</div>
      </aside>

      {/* Mobile Slide-Over Sidebar */}
      <AnimatePresence>
        {mobileNavOpen ? (
          <div className="fixed inset-0 z-40 flex lg:hidden">
            <motion.button
              type="button"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileNavOpen(false)}
              aria-label="Close settings menu backdrop"
              className="fixed inset-0 bg-[var(--qm-backdrop)]"
            />
            <motion.aside
              initial={prefersReducedMotion ? false : { x: -280 }}
              animate={{ x: 0 }}
              exit={prefersReducedMotion ? undefined : { x: -280 }}
              transition={{ duration: 0.18, ease: "easeOut" }}
              className="relative z-10 h-full w-[272px] max-w-[85vw] border-r border-[var(--qm-border)]"
            >
              {sidebarContent}
            </motion.aside>
          </div>
        ) : null}
      </AnimatePresence>

      {/* Right Full-Width Content Shell */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-[var(--qm-border)] bg-[var(--qm-surface)] px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open settings menu"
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
            <div className="flex min-w-0 items-center gap-2 text-sm">
              <span className="hidden text-[var(--qm-text-muted)] sm:inline">Settings</span>
              <span className="hidden text-[var(--qm-text-muted)] sm:inline">/</span>
              <span className="truncate font-semibold text-[var(--qm-text)]">
                {activeMeta.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isLocalSession ? (
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => void signOut().then(() => navigate("/login"))}
              >
                <LogIn className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sign In</span>
              </Button>
            ) : (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => void signOut()}
                className="text-[var(--qm-error)] hover:border-[var(--qm-error)]/40 hover:bg-[var(--qm-error-soft)] hover:text-[var(--qm-error)]"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sign Out</span>
              </Button>
            )}
          </div>
        </header>

        <main className="flex-1 overflow-y-auto px-4 py-7 sm:px-6 lg:px-10">
          <div className="max-w-4xl">
            <div className="mb-6">
              <h1 className="text-2xl font-semibold tracking-tight text-[var(--qm-text)]">
                {activeMeta.label}
              </h1>
              <p className="mt-1 text-sm text-[var(--qm-text-secondary)]">
                {activeMeta.description}
              </p>
            </div>

            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={activeSection}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? undefined : { opacity: 0, y: -4 }}
                transition={{ duration: 0.16, ease: "easeOut" }}
                className="space-y-6"
              >
                {activeSection === "profile" ? (
                  <Card className="p-6">
                    <div className="mb-5 flex items-center gap-2.5">
                      <UserIcon className="h-4 w-4 text-[var(--qm-accent)]" />
                      <div>
                        <h2 className="text-base font-semibold text-[var(--qm-text)]">
                          Authenticated Identity
                        </h2>
                        <p className="mt-0.5 text-sm text-[var(--qm-text-secondary)]">
                          Managed by Firebase Auth.
                        </p>
                      </div>
                    </div>

                    <dl className="grid gap-4 sm:grid-cols-2">
                      <div className="rounded-lg border border-[var(--qm-border)] bg-[var(--qm-surface-elevated)] px-4 py-3">
                        <dt className="text-xs text-[var(--qm-text-secondary)]">Display Name</dt>
                        <dd className="mt-1 text-sm font-medium text-[var(--qm-text)]">
                          {displayName}
                        </dd>
                      </div>
                      <div className="rounded-lg border border-[var(--qm-border)] bg-[var(--qm-surface-elevated)] px-4 py-3">
                        <dt className="text-xs text-[var(--qm-text-secondary)]">Email Address</dt>
                        <dd className="mt-1 text-sm font-medium text-[var(--qm-text)]">{email}</dd>
                      </div>
                      <div className="rounded-lg border border-[var(--qm-border)] bg-[var(--qm-surface-elevated)] px-4 py-3">
                        <dt className="text-xs text-[var(--qm-text-secondary)]">Assigned Role</dt>
                        <dd className="mt-1.5">
                          <Badge variant={isLocalSession ? "default" : "accent"}>
                            {isLocalSession ? "LOCAL MODE" : profile?.role || "APPLICATION_USER"}
                          </Badge>
                        </dd>
                      </div>
                      <div className="rounded-lg border border-[var(--qm-border)] bg-[var(--qm-surface-elevated)] px-4 py-3">
                        <dt className="text-xs text-[var(--qm-text-secondary)]">Account ID</dt>
                        <dd className="mt-1 flex items-center justify-between gap-2">
                          <span className="truncate font-mono text-xs text-[var(--qm-text-secondary)]">
                            {isLocalSession ? "None (stored locally on this PC)" : accountId || "—"}
                          </span>
                          {accountId ? (
                            <button
                              type="button"
                              onClick={() => void handleCopyAccountId()}
                              aria-label="Copy Account ID"
                              title="Copy Account ID"
                              className="shrink-0 rounded p-1 text-[var(--qm-text-secondary)] transition-colors hover:bg-[var(--qm-accent-soft)] hover:text-[var(--qm-text)] cursor-pointer"
                            >
                              {copiedAccountId ? (
                                <Check className="h-3.5 w-3.5 text-[var(--qm-success)]" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                            </button>
                          ) : null}
                        </dd>
                      </div>
                    </dl>

                    <p className="mt-4 text-xs leading-relaxed text-[var(--qm-text-muted)]">
                      Profile fields are read-only because display name, email, and password update endpoints are managed by your identity provider (Firebase Auth) and are not exposed by the backend API.
                    </p>
                  </Card>
                ) : null}

                {activeSection === "appearance" ? (
                  <>
                    <Card className="p-6">
                      <div className="mb-4 flex items-center gap-2.5">
                        <Palette className="h-4 w-4 text-[var(--qm-accent)]" />
                        <div>
                          <h2 className="text-base font-semibold text-[var(--qm-text)]">Theme</h2>
                          <p className="mt-0.5 text-sm text-[var(--qm-text-secondary)]">
                            Active theme:{" "}
                            <span className="font-medium capitalize text-[var(--qm-text)]">
                              {resolvedTheme}
                            </span>
                            {preference === "system" ? " (following OS setting)" : ""}
                          </p>
                        </div>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-3">
                        {THEME_CARDS.map(({ value, title, description, icon: Icon }) => {
                          const active = preference === value;
                          return (
                            <button
                              key={value}
                              type="button"
                              onClick={() => setPreference(value)}
                              className={`flex flex-col items-start rounded-lg border p-4 text-left transition-colors cursor-pointer ${
                                active
                                  ? "border-[var(--qm-accent)] bg-[var(--qm-accent-soft)]"
                                  : "border-[var(--qm-border)] bg-[var(--qm-surface-elevated)] hover:border-[var(--qm-border-strong)]"
                              }`}
                            >
                              <div className="flex w-full items-center justify-between">
                                <Icon className="h-4 w-4 text-[var(--qm-accent)]" />
                                {active ? <Badge variant="accent">Active</Badge> : null}
                              </div>
                              <span className="mt-2.5 text-sm font-medium text-[var(--qm-text)]">
                                {title}
                              </span>
                              <span className="mt-1 text-xs leading-relaxed text-[var(--qm-text-secondary)]">
                                {description}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </Card>

                    <Card className="p-6">
                      <div className="mb-4 flex items-center gap-2.5">
                        <Type className="h-4 w-4 text-[var(--qm-accent)]" />
                        <div>
                          <h2 className="text-base font-semibold text-[var(--qm-text)]">
                            Text Size
                          </h2>
                          <p className="mt-0.5 text-sm text-[var(--qm-text-secondary)]">
                            Active size:{" "}
                            <span className="font-medium capitalize text-[var(--qm-text)]">
                              {fontSize}
                            </span>
                          </p>
                        </div>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-3">
                        {FONT_SIZE_CARDS.map(({ value, title, description, sampleClass }) => {
                          const active = fontSize === value;
                          return (
                            <button
                              key={value}
                              type="button"
                              onClick={() => setFontSize(value)}
                              className={`flex flex-col items-start rounded-lg border p-4 text-left transition-colors cursor-pointer ${
                                active
                                  ? "border-[var(--qm-accent)] bg-[var(--qm-accent-soft)]"
                                  : "border-[var(--qm-border)] bg-[var(--qm-surface-elevated)] hover:border-[var(--qm-border-strong)]"
                              }`}
                            >
                              <div className="flex w-full items-center justify-between">
                                <span className={`font-semibold text-[var(--qm-text)] ${sampleClass}`}>
                                  Aa
                                </span>
                                {active ? <Badge variant="accent">Active</Badge> : null}
                              </div>
                              <span className="mt-2 text-sm font-medium text-[var(--qm-text)]">
                                {title}
                              </span>
                              <span className="mt-1 text-xs leading-relaxed text-[var(--qm-text-secondary)]">
                                {description}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </Card>
                  </>
                ) : null}

                {activeSection === "security" ? (
                  <>
                    <Card className="p-6">
                      <div className="mb-4 flex items-start justify-between gap-3">
                        <div className="flex items-start gap-2.5">
                          <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-[var(--qm-accent)]" />
                          <div>
                            <h2 className="text-base font-semibold text-[var(--qm-text)]">
                              API Key Vault &amp; Usage History
                            </h2>
                            <p className="mt-0.5 text-sm text-[var(--qm-text-secondary)]">
                              Manage encrypted BYOK keys (Gemini / OpenAI-compatible) and inspect immutable per-key audit logs.
                            </p>
                          </div>
                        </div>
                        {keyCountHint !== null ? (
                          <Badge variant="teal" className="shrink-0">
                            {keyCountHint} Active
                          </Badge>
                        ) : null}
                      </div>

                      {workspaceLoadError ? (
                        <p className="text-sm text-[var(--qm-error)]">{workspaceLoadError}</p>
                      ) : workspaces.length === 0 ? (
                        <p className="text-sm text-[var(--qm-text-secondary)]">
                          Create a workspace first to store encrypted API keys and view usage history.
                        </p>
                      ) : (
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                          <div className="flex-1">
                            <label
                              htmlFor="settings-vault-workspace"
                              className="mb-1.5 block text-xs font-medium text-[var(--qm-text-secondary)]"
                            >
                              Workspace
                            </label>
                            <Select
                              id="settings-vault-workspace"
                              value={selectedWorkspaceId}
                              onValueChange={(nextId) => {
                                setSelectedWorkspaceId(nextId);
                                setKeyCountHint(null);
                              }}
                              options={workspaces.map((ws) => ({
                                value: ws.id,
                                label: ws.name,
                                description:
                                  ws.aiModePreference === "BYOK"
                                    ? "BYOK (Bring Your Own Key)"
                                    : "QueryMind API (Managed)",
                              }))}
                            />
                          </div>
                          <Button
                            type="button"
                            variant="primary"
                            size="md"
                            disabled={!selectedWorkspaceId}
                            onClick={() => setVaultOpen(true)}
                          >
                            <KeyRound className="h-4 w-4" />
                            Open Key Vault
                          </Button>
                        </div>
                      )}
                    </Card>

                    <Card className="p-6">
                      <div className="mb-4 flex items-center gap-2.5">
                        <Lock className="h-4 w-4 text-[var(--qm-success)]" />
                        <div>
                          <h2 className="text-base font-semibold text-[var(--qm-text)]">
                            Data Privacy &amp; SQL Governance
                          </h2>
                          <p className="mt-0.5 text-sm text-[var(--qm-text-secondary)]">
                            Built-in protections enforced server-side on every request.
                          </p>
                        </div>
                      </div>

                      <ul className="divide-y divide-[var(--qm-border)] text-sm">
                        <li className="py-3">
                          <div className="font-medium text-[var(--qm-text)]">
                            Credentials stay encrypted at rest
                          </div>
                          <p className="mt-0.5 text-xs text-[var(--qm-text-secondary)]">
                            Database passwords and BYOK API keys are encrypted with AES-256-GCM and never returned in API responses, logs, or sent to AI providers.
                          </p>
                        </li>
                        <li className="py-3">
                          <div className="font-medium text-[var(--qm-text)]">
                            Schema-only AI context
                          </div>
                          <p className="mt-0.5 text-xs text-[var(--qm-text-secondary)]">
                            Only relevant table and column metadata is included in prompts — never table rows or query results.
                          </p>
                        </li>
                        <li className="py-3">
                          <div className="font-medium text-[var(--qm-text)]">
                            AST validation &amp; explicit approval
                          </div>
                          <p className="mt-0.5 text-xs text-[var(--qm-text-secondary)]">
                            AI-generated SQL is parsed and checked against deterministic policy rules before you explicitly approve and run it.
                          </p>
                        </li>
                        <li className="pt-3">
                          <div className="font-medium text-[var(--qm-text)]">
                            Workspace isolation
                          </div>
                          <p className="mt-0.5 text-xs text-[var(--qm-text-secondary)]">
                            API keys, connections, and query approvals are bound to your authenticated user ID and workspace ID.
                          </p>
                        </li>
                      </ul>
                    </Card>
                  </>
                ) : null}

                {activeSection === "shortcuts" ? (
                  <>
                    <Card className="p-6">
                      <div className="mb-4 flex items-center gap-2.5">
                        <Keyboard className="h-4 w-4 text-[var(--qm-accent)]" />
                        <div>
                          <h2 className="text-base font-semibold text-[var(--qm-text)]">
                            Shortcuts Reference
                          </h2>
                          <p className="mt-0.5 text-sm text-[var(--qm-text-secondary)]">
                            Navigate faster across Workspaces, Settings, and Query Studio.
                          </p>
                        </div>
                      </div>

                      <div className="space-y-5">
                        <div>
                          <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--qm-text-muted)]">
                            Navigation &amp; Palette
                          </p>
                          <div className="divide-y divide-[var(--qm-border)] text-sm">
                            <div className="flex items-center justify-between py-2.5">
                              <span className="text-[var(--qm-text-secondary)]">
                                Open Command Palette
                              </span>
                              <kbd className="rounded border border-[var(--qm-border)] bg-[var(--qm-bg-secondary)] px-2.5 py-1 font-mono text-xs text-[var(--qm-text)]">
                                {modKey} + K
                              </kbd>
                            </div>
                            <div className="flex items-center justify-between py-2.5">
                              <span className="text-[var(--qm-text-secondary)]">
                                Open Account &amp; Settings
                              </span>
                              <kbd className="rounded border border-[var(--qm-border)] bg-[var(--qm-bg-secondary)] px-2.5 py-1 font-mono text-xs text-[var(--qm-text)]">
                                Alt + ,
                              </kbd>
                            </div>
                            <div className="flex items-center justify-between py-2.5">
                              <span className="text-[var(--qm-text-secondary)]">
                                Toggle Light / Dark Theme
                              </span>
                              <kbd className="rounded border border-[var(--qm-border)] bg-[var(--qm-bg-secondary)] px-2.5 py-1 font-mono text-xs text-[var(--qm-text)]">
                                Alt + Shift + D
                              </kbd>
                            </div>
                            <div className="flex items-center justify-between py-2.5">
                              <span className="text-[var(--qm-text-secondary)]">
                                Close active modal or palette
                              </span>
                              <kbd className="rounded border border-[var(--qm-border)] bg-[var(--qm-bg-secondary)] px-2.5 py-1 font-mono text-xs text-[var(--qm-text)]">
                                Esc
                              </kbd>
                            </div>
                          </div>
                        </div>

                        <div>
                          <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--qm-text-muted)]">
                            Query Studio
                          </p>
                          <div className="divide-y divide-[var(--qm-border)] text-sm">
                            <div className="flex items-center justify-between py-2.5">
                              <span className="text-[var(--qm-text-secondary)]">
                                Focus NL-to-SQL prompt composer
                              </span>
                              <kbd className="rounded border border-[var(--qm-border)] bg-[var(--qm-bg-secondary)] px-2.5 py-1 font-mono text-xs text-[var(--qm-text)]">
                                {modKey} + /
                              </kbd>
                            </div>
                            <div className="flex items-center justify-between py-2.5">
                              <span className="text-[var(--qm-text-secondary)]">
                                Toggle left sidebar
                              </span>
                              <kbd className="rounded border border-[var(--qm-border)] bg-[var(--qm-bg-secondary)] px-2.5 py-1 font-mono text-xs text-[var(--qm-text)]">
                                {modKey} + B
                              </kbd>
                            </div>
                            <div className="flex items-center justify-between py-2.5">
                              <span className="text-[var(--qm-text-secondary)]">
                                Start New Chat Session
                              </span>
                              <kbd className="rounded border border-[var(--qm-border)] bg-[var(--qm-bg-secondary)] px-2.5 py-1 font-mono text-xs text-[var(--qm-text)]">
                                Alt + N
                              </kbd>
                            </div>
                            <div className="flex items-center justify-between py-2.5">
                              <span className="text-[var(--qm-text-secondary)]">
                                Submit NL-to-SQL prompt
                              </span>
                              <kbd className="rounded border border-[var(--qm-border)] bg-[var(--qm-bg-secondary)] px-2.5 py-1 font-mono text-xs text-[var(--qm-text)]">
                                Enter
                              </kbd>
                            </div>
                            <div className="flex items-center justify-between py-2.5">
                              <span className="text-[var(--qm-text-secondary)]">
                                Insert newline in prompt composer
                              </span>
                              <kbd className="rounded border border-[var(--qm-border)] bg-[var(--qm-bg-secondary)] px-2.5 py-1 font-mono text-xs text-[var(--qm-text)]">
                                Shift + Enter
                              </kbd>
                            </div>
                          </div>
                        </div>
                      </div>
                    </Card>

                    <Card className="p-6">
                      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          <Terminal className="h-4 w-4 text-[var(--qm-accent)]" />
                          <div>
                            <h2 className="text-base font-semibold text-[var(--qm-text)]">
                              Custom Macros
                            </h2>
                            <p className="mt-0.5 text-sm text-[var(--qm-text-secondary)]">
                              Save reusable prompt or SQL templates and run them from{" "}
                              <kbd className="rounded border border-[var(--qm-border)] bg-[var(--qm-bg-secondary)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--qm-text)]">
                                {modKey} + K
                              </kbd>{" "}
                              or your custom shortcut.
                            </p>
                          </div>
                        </div>

                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          onClick={() => {
                            setEditingMacroId(null);
                            setMacroName("");
                            setMacroShortcut("");
                            setMacroTarget("prompt");
                            setMacroContent("");
                            setMacroError(null);
                            setMacroFormOpen(true);
                          }}
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Add Macro
                        </Button>
                      </div>

                      <AnimatePresence initial={false}>
                        {macroFormOpen ? (
                          <motion.form
                            key="macro-editor"
                            initial={prefersReducedMotion ? false : { opacity: 0, y: -6 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                            transition={{ duration: 0.16, ease: "easeOut" }}
                            onSubmit={(e) => {
                              e.preventDefault();
                              setMacroError(null);
                              if (!macroName.trim()) {
                                setMacroError("Macro name is required.");
                                return;
                              }
                              if (!macroContent.trim()) {
                                setMacroError("Macro template content is required.");
                                return;
                              }
                              if (editingMacroId) {
                                updateMacro(editingMacroId, {
                                  name: macroName,
                                  shortcut: macroShortcut,
                                  target: macroTarget,
                                  content: macroContent,
                                });
                              } else {
                                addMacro({
                                  name: macroName,
                                  shortcut: macroShortcut,
                                  target: macroTarget,
                                  content: macroContent,
                                });
                              }
                              setMacroFormOpen(false);
                              setEditingMacroId(null);
                              setMacroRecording(false);
                            }}
                            className="mb-5 space-y-3.5 rounded-xl border border-[var(--qm-border)] bg-[var(--qm-bg-secondary)]/55 p-4"
                          >
                            {macroError ? (
                              <p
                                role="alert"
                                className="rounded-lg border border-[var(--qm-error)]/30 bg-[var(--qm-error-soft)] px-3 py-2 text-xs text-[var(--qm-error)]"
                              >
                                {macroError}
                              </p>
                            ) : null}

                            <div className="grid gap-3 sm:grid-cols-2">
                              <div>
                                <label
                                  htmlFor="macro-name"
                                  className="mb-1 block text-xs font-medium text-[var(--qm-text-secondary)]"
                                >
                                  Macro name
                                </label>
                                <input
                                  id="macro-name"
                                  type="text"
                                  value={macroName}
                                  onChange={(e) => setMacroName(e.target.value)}
                                  placeholder="Top 25 recent rows"
                                  className="qm-input px-3 py-1.5"
                                />
                              </div>

                              <div>
                                <label
                                  htmlFor="macro-shortcut"
                                  className="mb-1 block text-xs font-medium text-[var(--qm-text-secondary)]"
                                >
                                  Shortcut (optional)
                                </label>
                                <input
                                  id="macro-shortcut"
                                  type="text"
                                  readOnly={macroRecording}
                                  value={macroRecording ? "Press keys (e.g. Alt+1)..." : macroShortcut}
                                  onFocus={() => setMacroRecording(true)}
                                  onBlur={() => setMacroRecording(false)}
                                  onKeyDown={(e) => {
                                    if (e.key === "Escape") {
                                      setMacroRecording(false);
                                      e.currentTarget.blur();
                                      return;
                                    }
                                    if (e.key === "Backspace" || e.key === "Delete") {
                                      e.preventDefault();
                                      setMacroShortcut("");
                                      return;
                                    }
                                    const combo = formatKeyboardEventShortcut(e.nativeEvent);
                                    if (combo) {
                                      e.preventDefault();
                                      setMacroShortcut(combo);
                                      setMacroRecording(false);
                                      e.currentTarget.blur();
                                    }
                                  }}
                                  placeholder="Click & press e.g. Alt+1"
                                  className="qm-input px-3 py-1.5 font-mono text-xs"
                                />
                              </div>
                            </div>

                            <div>
                              <span className="mb-1.5 block text-xs font-medium text-[var(--qm-text-secondary)]">
                                Insert target
                              </span>
                              <div className="inline-grid grid-cols-2 gap-1 rounded-full border border-[var(--qm-border)] bg-[var(--qm-surface)] p-1">
                                {(
                                  [
                                    { value: "prompt", label: "Prompt Composer" },
                                    { value: "sql", label: "New SQL Tab" },
                                  ] as const
                                ).map((opt) => {
                                  const active = macroTarget === opt.value;
                                  return (
                                    <button
                                      key={opt.value}
                                      type="button"
                                      onClick={() => setMacroTarget(opt.value)}
                                      className={`rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                                        active
                                          ? "bg-[var(--qm-surface-elevated)] text-[var(--qm-text)] shadow-sm ring-1 ring-[var(--qm-border)]"
                                          : "text-[var(--qm-text-secondary)] hover:text-[var(--qm-text)]"
                                      }`}
                                    >
                                      {opt.label}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            <div>
                              <label
                                htmlFor="macro-content"
                                className="mb-1 block text-xs font-medium text-[var(--qm-text-secondary)]"
                              >
                                {macroTarget === "sql" ? "SQL template" : "Prompt template"}
                              </label>
                              <textarea
                                id="macro-content"
                                rows={3}
                                value={macroContent}
                                onChange={(e) => setMacroContent(e.target.value)}
                                placeholder={
                                  macroTarget === "sql"
                                    ? "SELECT * FROM table_name FETCH FIRST 25 ROWS ONLY"
                                    : "Show the 25 most recent records grouped by status"
                                }
                                className="qm-input p-3 font-mono text-xs"
                              />
                            </div>

                            <div className="flex items-center justify-end gap-2">
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  setMacroFormOpen(false);
                                  setEditingMacroId(null);
                                  setMacroRecording(false);
                                  setMacroError(null);
                                }}
                              >
                                Cancel
                              </Button>
                              <Button type="submit" variant="primary" size="sm">
                                {editingMacroId ? "Save Macro" : "Create Macro"}
                              </Button>
                            </div>
                          </motion.form>
                        ) : null}
                      </AnimatePresence>

                      {macros.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-[var(--qm-border)] px-4 py-7 text-center">
                          <p className="text-sm font-medium text-[var(--qm-text)]">
                            No custom macros yet
                          </p>
                          <p className="mt-1 text-xs text-[var(--qm-text-secondary)]">
                            Add reusable prompts or SQL snippets to trigger them in one keystroke
                            inside Query Studio.
                          </p>
                        </div>
                      ) : (
                        <div className="divide-y divide-[var(--qm-border)]">
                          {macros.map((macro: UserMacro) => (
                            <div
                              key={macro.id}
                              className="flex flex-wrap items-center justify-between gap-3 py-3"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2">
                                  {macro.target === "sql" ? (
                                    <Code2 className="h-3.5 w-3.5 shrink-0 text-[var(--qm-accent)]" />
                                  ) : (
                                    <Terminal className="h-3.5 w-3.5 shrink-0 text-[var(--qm-accent)]" />
                                  )}
                                  <span className="truncate text-sm font-medium text-[var(--qm-text)]">
                                    {macro.name}
                                  </span>
                                  <Badge variant="default">
                                    {macro.target === "sql" ? "SQL Tab" : "Prompt"}
                                  </Badge>
                                </div>
                                <p className="mt-1 truncate font-mono text-xs text-[var(--qm-text-muted)]">
                                  {macro.content}
                                </p>
                              </div>

                              <div className="flex items-center gap-2">
                                {macro.shortcut ? (
                                  <kbd className="rounded border border-[var(--qm-border)] bg-[var(--qm-bg-secondary)] px-2 py-0.5 font-mono text-xs text-[var(--qm-text)]">
                                    {macro.shortcut}
                                  </kbd>
                                ) : null}
                                <button
                                  type="button"
                                  aria-label={`Edit macro ${macro.name}`}
                                  onClick={() => {
                                    setEditingMacroId(macro.id);
                                    setMacroName(macro.name);
                                    setMacroShortcut(macro.shortcut);
                                    setMacroTarget(macro.target);
                                    setMacroContent(macro.content);
                                    setMacroError(null);
                                    setMacroFormOpen(true);
                                  }}
                                  className="rounded-md p-1.5 text-[var(--qm-text-secondary)] transition-colors hover:bg-[var(--qm-bg-secondary)] hover:text-[var(--qm-text)] cursor-pointer"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  aria-label={`Delete macro ${macro.name}`}
                                  onClick={() => deleteMacro(macro.id)}
                                  className="rounded-md p-1.5 text-[var(--qm-text-secondary)] transition-colors hover:bg-[var(--qm-error-soft)] hover:text-[var(--qm-error)] cursor-pointer"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </Card>
                  </>
                ) : null}
              </motion.div>
            </AnimatePresence>
          </div>
        </main>
      </div>

      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} workspaces={workspaces} />

      {selectedWorkspaceId ? (
        <ByokVaultDialog
          open={vaultOpen}
          onOpenChange={setVaultOpen}
          workspaceId={selectedWorkspaceId}
          getIdToken={getIdToken}
          onKeysChanged={handleKeysChanged}
        />
      ) : null}
    </div>
  );
}
