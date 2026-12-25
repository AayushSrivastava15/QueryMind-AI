import { useCallback, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Check,
  Code2,
  Copy,
  Cpu,
  Database,
  Download,
  ExternalLink,
  KeyRound,
  Keyboard,
  Layers,
  Lock,
  Monitor,
  Moon,
  Palette,
  Pencil,
  Plus,
  ShieldCheck,
  Sun,
  Terminal,
  Trash2,
  Type,
  User as UserIcon,
} from "lucide-react";
import { isMacPlatform } from "../components/app/CommandPalette";
import { EnterpriseShell } from "../components/layout/EnterpriseShell";
import {
  useTheme,
  type FontSizePreference,
  type ThemePreference,
} from "../components/theme/ThemeProvider";
import { Badge } from "../components/ui/badge";
import { Button, buttonVariants } from "../components/ui/button";
import { Card } from "../components/ui/card";
import { Select } from "../components/ui/select";
import { getDesktopBridge } from "../config/env";
import { useAuth } from "../features/auth/AuthContext";
import {
  formatKeyboardEventShortcut,
  useMacros,
  type MacroTarget,
  type UserMacro,
} from "../hooks/useMacros";
import { useReleases } from "../hooks/useReleases";
import {
  getUserPreferences,
  saveUserPreferences,
  type LocalRuntimeId,
  type UserPreferences,
  type WorkspaceEnvironment,
} from "../lib/workspacePrefs";
import type { AiModePreference, DatabaseEngine, SslMode } from "../types/api";

type SettingsSection =
  | "profile"
  | "appearance"
  | "security"
  | "ai"
  | "database"
  | "shortcuts";

const NAV_ITEMS: {
  id: SettingsSection;
  label: string;
  description: string;
  icon: typeof UserIcon;
}[] = [
  {
    id: "profile",
    label: "Profile Information",
    description: "Identity, provider & account ID",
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
    description: "Sessions, encryption & policy",
    icon: ShieldCheck,
  },
  {
    id: "ai",
    label: "AI Preferences",
    description: "Default provider & local runtime",
    icon: Cpu,
  },
  {
    id: "database",
    label: "Database Preferences",
    description: "Engine, TLS & environment defaults",
    icon: Database,
  },
  {
    id: "shortcuts",
    label: "Keyboard Shortcuts",
    description: "Shortcuts & custom macros",
    icon: Keyboard,
  },
];

const THEME_CARDS: {
  value: ThemePreference;
  title: string;
  description: string;
  icon: typeof Sun;
  previewBg: string;
  previewCard: string;
  previewBar: string;
}[] = [
  {
    value: "light",
    title: "Light",
    description: "Soft light-grey desktop surface (#E7ECEF).",
    icon: Sun,
    previewBg: "bg-[#e7ecef]",
    previewCard: "bg-[#f8f9fa] border-[#c6d2d8]",
    previewBar: "bg-[#607d8b]",
  },
  {
    value: "dark",
    title: "Dark",
    description: "Pure black monochrome developer interface (#000000).",
    icon: Moon,
    previewBg: "bg-[#000000]",
    previewCard: "bg-[#171717] border-[#2e2e2e]",
    previewBar: "bg-[#f5f5f5]",
  },
  {
    value: "system",
    title: "System",
    description: "Automatically follows your OS appearance setting.",
    icon: Monitor,
    previewBg: "bg-gradient-to-r from-[#e7ecef] to-[#000000]",
    previewCard: "bg-[#737373]/30 border-[#737373]/50",
    previewBar: "bg-[#607d8b]",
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
    value === "ai" ||
    value === "database" ||
    value === "shortcuts"
  );
}

export function SettingsPage() {
  const { user, profile, isLocalSession } = useAuth();
  const { preference, resolvedTheme, setPreference, fontSize, setFontSize } = useTheme();
  const [searchParams, setSearchParams] = useSearchParams();
  const isDesktopApp = Boolean(getDesktopBridge());
  const { release, loading: releaseLoading, error: releaseError } = useReleases();

  const initialTab = searchParams.get("tab");
  const activeSection: SettingsSection = isValidSection(initialTab)
    ? initialTab
    : "profile";
  const activeMeta =
    NAV_ITEMS.find((item) => item.id === activeSection) ?? NAV_ITEMS[0];

  const [copiedAccountId, setCopiedAccountId] = useState(false);

  // Persisted AI & Database Preferences
  const [savedPrefs, setSavedPrefs] = useState<UserPreferences>(() =>
    getUserPreferences(),
  );
  const [draftPrefs, setDraftPrefs] = useState<UserPreferences>(() =>
    getUserPreferences(),
  );
  const [prefsNotice, setPrefsNotice] = useState<string | null>(null);
  const prefsDirty = JSON.stringify(savedPrefs) !== JSON.stringify(draftPrefs);

  const handleSavePrefs = () => {
    saveUserPreferences(draftPrefs);
    setSavedPrefs(draftPrefs);
    setPrefsNotice("Preferences saved.");
    window.setTimeout(() => setPrefsNotice(null), 2000);
  };

  const handleCancelPrefs = () => {
    setDraftPrefs(savedPrefs);
    setPrefsNotice(null);
  };

  // Custom Macros state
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
      setPrefsNotice(null);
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

  const hasWindowsRelease =
    release?.availability === "available" && Boolean(release.windows);
  const hasMacRelease =
    release?.availability === "available" && Boolean(release.macos);

  return (
    <EnterpriseShell breadcrumb="Settings" subBreadcrumb={activeMeta.label}>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--qm-text)]">
          Settings
        </h1>
        <p className="mt-1 text-sm text-[var(--qm-text-secondary)]">
          Manage your profile, appearance, security posture, default AI &amp; database preferences, and shortcuts.
        </p>
      </div>

      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        {/* Dedicated Settings Secondary Sidebar */}
        <nav
          aria-label="Settings sections"
          className="flex w-full shrink-0 gap-1 overflow-x-auto pb-2 lg:w-60 lg:flex-col lg:overflow-visible lg:pb-0"
        >
          {NAV_ITEMS.map(({ id, label, description, icon: Icon }) => {
            const active = activeSection === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => selectSection(id)}
                aria-current={active ? "page" : undefined}
                className={`flex shrink-0 cursor-pointer items-start gap-2.5 rounded-lg border px-3 py-2.5 text-left transition-colors lg:w-full ${
                  active
                    ? "border-[var(--qm-accent)]/35 bg-[var(--qm-accent-soft)] text-[var(--qm-text)]"
                    : "border-transparent text-[var(--qm-text-secondary)] hover:bg-[var(--qm-surface)] hover:text-[var(--qm-text)]"
                }`}
              >
                <Icon
                  className={`mt-0.5 h-4 w-4 shrink-0 ${
                    active ? "text-[var(--qm-accent)]" : "text-[var(--qm-text-muted)]"
                  }`}
                />
                <span className="min-w-0">
                  <span className="block whitespace-nowrap text-sm font-medium leading-tight lg:whitespace-normal">
                    {label}
                  </span>
                  <span className="mt-0.5 hidden truncate text-xs text-[var(--qm-text-muted)] lg:block">
                    {description}
                  </span>
                </span>
              </button>
            );
          })}
        </nav>

        {/* Settings Content Column */}
        <div className="min-w-0 flex-1 max-w-3xl space-y-6">
          <div>
            <h2 className="text-lg font-semibold text-[var(--qm-text)]">
              {activeMeta.label}
            </h2>
            <p className="text-xs text-[var(--qm-text-secondary)]">
              {activeMeta.description}
            </p>
          </div>

          {prefsNotice ? (
            <div className="flex items-center gap-2 rounded-lg border border-[var(--qm-success)]/30 bg-[var(--qm-success-soft)] px-3.5 py-2 text-xs text-[var(--qm-success)]">
              <Check className="h-4 w-4 shrink-0" />
              <span>{prefsNotice}</span>
            </div>
          ) : null}

          {/* 1. Profile Information */}
          {activeSection === "profile" ? (
            <Card className="p-6">
              <div className="mb-5 flex items-center gap-2.5">
                <UserIcon className="h-4 w-4 text-[var(--qm-accent)]" />
                <div>
                  <h3 className="text-sm font-semibold text-[var(--qm-text)]">
                    Authenticated Identity
                  </h3>
                  <p className="text-xs text-[var(--qm-text-secondary)]">
                    Managed by your identity provider.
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
                  <dd className="mt-1 truncate text-sm font-medium text-[var(--qm-text)]">
                    {email}
                  </dd>
                </div>
                <div className="rounded-lg border border-[var(--qm-border)] bg-[var(--qm-surface-elevated)] px-4 py-3">
                  <dt className="text-xs text-[var(--qm-text-secondary)]">
                    Authentication Provider
                  </dt>
                  <dd className="mt-1 text-sm font-medium text-[var(--qm-text)]">
                    {isLocalSession ? "Local Desktop Session" : "Firebase Authentication"}
                  </dd>
                </div>
                <div className="rounded-lg border border-[var(--qm-border)] bg-[var(--qm-surface-elevated)] px-4 py-3">
                  <dt className="text-xs text-[var(--qm-text-secondary)]">Assigned Role</dt>
                  <dd className="mt-1.5">
                    <Badge variant={isLocalSession ? "default" : "accent"}>
                      {isLocalSession ? "LOCAL MODE" : profile?.role || "APPLICATION_USER"}
                    </Badge>
                  </dd>
                </div>
                <div className="rounded-lg border border-[var(--qm-border)] bg-[var(--qm-surface-elevated)] px-4 py-3 sm:col-span-2">
                  <dt className="text-xs text-[var(--qm-text-secondary)]">Account ID</dt>
                  <dd className="mt-1 flex items-center justify-between gap-2">
                    <span className="truncate font-mono text-xs text-[var(--qm-text-secondary)]">
                      {isLocalSession ? "None (stored locally)" : accountId || "—"}
                    </span>
                    {accountId ? (
                      <button
                        type="button"
                        onClick={() => void handleCopyAccountId()}
                        aria-label="Copy Account ID"
                        className="shrink-0 cursor-pointer rounded p-1 text-[var(--qm-text-secondary)] hover:bg-[var(--qm-accent-soft)] hover:text-[var(--qm-text)]"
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
                Profile fields are read-only because display name, email, and password updates are managed by Firebase Authentication and are not exposed by the QueryMind AI backend API. To sign out, use the account dropdown at the bottom of the sidebar.
              </p>
            </Card>
          ) : null}

          {/* 2. Appearance */}
          {activeSection === "appearance" ? (
            <>
              <Card className="p-6">
                <div className="mb-4 flex items-center gap-2.5">
                  <Palette className="h-4 w-4 text-[var(--qm-accent)]" />
                  <div>
                    <h3 className="text-sm font-semibold text-[var(--qm-text)]">Theme</h3>
                    <p className="text-xs text-[var(--qm-text-secondary)]">
                      Active theme:{" "}
                      <span className="font-medium capitalize text-[var(--qm-text)]">
                        {resolvedTheme}
                      </span>
                      {preference === "system" ? " (following OS setting)" : ""}
                    </p>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  {THEME_CARDS.map(
                    ({
                      value,
                      title,
                      description,
                      icon: Icon,
                      previewBg,
                      previewCard,
                      previewBar,
                    }) => {
                      const active = preference === value;
                      return (
                        <button
                          key={value}
                          type="button"
                          onClick={() => setPreference(value)}
                          className={`flex cursor-pointer flex-col items-start rounded-lg border p-3.5 text-left transition-colors ${
                            active
                              ? "border-[var(--qm-accent)] bg-[var(--qm-accent-soft)]"
                              : "border-[var(--qm-border)] bg-[var(--qm-surface-elevated)] hover:border-[var(--qm-border-strong)]"
                          }`}
                        >
                          {/* Mini theme preview */}
                          <div
                            aria-hidden="true"
                            className={`mb-3 flex h-12 w-full items-center gap-2 rounded-md border border-[var(--qm-border)] p-2 ${previewBg}`}
                          >
                            <span className={`h-full w-4 rounded-sm ${previewBar}`} />
                            <span className={`h-full flex-1 rounded-sm border ${previewCard}`} />
                          </div>
                          <div className="flex w-full items-center justify-between">
                            <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--qm-text)]">
                              <Icon className="h-3.5 w-3.5 text-[var(--qm-accent)]" />
                              {title}
                            </span>
                            {active ? <Badge variant="accent">Active</Badge> : null}
                          </div>
                          <span className="mt-1 text-xs leading-relaxed text-[var(--qm-text-secondary)]">
                            {description}
                          </span>
                        </button>
                      );
                    },
                  )}
                </div>
              </Card>

              <Card className="p-6">
                <div className="mb-4 flex items-center gap-2.5">
                  <Type className="h-4 w-4 text-[var(--qm-accent)]" />
                  <div>
                    <h3 className="text-sm font-semibold text-[var(--qm-text)]">
                      Text Size
                    </h3>
                    <p className="text-xs text-[var(--qm-text-secondary)]">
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
                        className={`flex cursor-pointer flex-col items-start rounded-lg border p-4 text-left transition-colors ${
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

          {/* 3. Privacy & Security */}
          {activeSection === "security" ? (
            <Card className="p-6">
              <div className="mb-4 flex items-center gap-2.5">
                <Lock className="h-4 w-4 text-[var(--qm-success)]" />
                <div>
                  <h3 className="text-sm font-semibold text-[var(--qm-text)]">
                    Privacy, Session &amp; SQL Governance
                  </h3>
                  <p className="text-xs text-[var(--qm-text-secondary)]">
                    Security controls enforced server-side on every request.
                  </p>
                </div>
              </div>

              <ul className="divide-y divide-[var(--qm-border)] text-sm">
                <li className="py-3">
                  <div className="font-medium text-[var(--qm-text)]">
                    Active session
                  </div>
                  <p className="mt-0.5 text-xs text-[var(--qm-text-secondary)]">
                    {isLocalSession
                      ? "Running in local session mode on this device."
                      : `Authenticated via Firebase Auth as ${email}.`}
                  </p>
                </li>
                <li className="py-3">
                  <div className="font-medium text-[var(--qm-text)]">
                    Credentials encrypted at rest
                  </div>
                  <p className="mt-0.5 text-xs text-[var(--qm-text-secondary)]">
                    Database passwords and BYOK API keys are encrypted with AES-256-GCM and never returned in API responses or sent to external AI providers.
                  </p>
                </li>
                <li className="py-3">
                  <div className="font-medium text-[var(--qm-text)]">
                    Schema-only AI context
                  </div>
                  <p className="mt-0.5 text-xs text-[var(--qm-text-secondary)]">
                    Only relevant table and column metadata is transmitted to AI providers — never query result rows.
                  </p>
                </li>
                <li className="pt-3">
                  <div className="font-medium text-[var(--qm-text)]">
                    AST validation &amp; explicit approval
                  </div>
                  <p className="mt-0.5 text-xs text-[var(--qm-text-secondary)]">
                    Every AI-generated SQL query is AST-validated against deterministic policy rules before execution.
                  </p>
                </li>
              </ul>

              <div className="mt-5 flex flex-wrap gap-2 border-t border-[var(--qm-border)] pt-4">
                <Link
                  to="/security"
                  className={buttonVariants({ variant: "secondary", size: "sm" })}
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Open Security Center
                </Link>
                <Link
                  to="/vault"
                  className={buttonVariants({ variant: "secondary", size: "sm" })}
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  Open API Key Vault
                </Link>
              </div>
            </Card>
          ) : null}

          {/* 4. AI Preferences */}
          {activeSection === "ai" ? (
            <Card className="p-6 space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="pref-default-ai-mode"
                    className="mb-1.5 block text-xs font-medium text-[var(--qm-text-secondary)]"
                  >
                    Default AI provider for new workspaces
                  </label>
                  <Select<AiModePreference>
                    id="pref-default-ai-mode"
                    value={draftPrefs.defaultAiMode}
                    onValueChange={(next) =>
                      setDraftPrefs((p) => ({ ...p, defaultAiMode: next }))
                    }
                    options={[
                      { value: "QUERYMIND_API", label: "QueryMind API (Managed)" },
                      { value: "BYOK", label: "BYOK (Bring Your Own Key)" },
                    ]}
                  />
                </div>
                <div>
                  <label
                    htmlFor="pref-default-local-runtime"
                    className="mb-1.5 block text-xs font-medium text-[var(--qm-text-secondary)]"
                  >
                    Preferred local AI runtime
                  </label>
                  <Select<LocalRuntimeId>
                    id="pref-default-local-runtime"
                    value={draftPrefs.defaultLocalRuntime}
                    onValueChange={(next) =>
                      setDraftPrefs((p) => ({ ...p, defaultLocalRuntime: next }))
                    }
                    options={[
                      { value: "ollama", label: "Ollama (Recommended)" },
                      { value: "lmstudio", label: "LM Studio" },
                    ]}
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-2 border-t border-[var(--qm-border)] pt-4">
                <Link
                  to="/models"
                  className={buttonVariants({ variant: "secondary", size: "sm" })}
                >
                  <Layers className="h-3.5 w-3.5" />
                  Browse Model Catalogue
                </Link>
                <Link
                  to="/local-ai"
                  className={buttonVariants({ variant: "secondary", size: "sm" })}
                >
                  <Cpu className="h-3.5 w-3.5" />
                  Manage Local AI
                </Link>
              </div>

              {prefsDirty ? (
                <div className="flex items-center justify-end gap-2 border-t border-[var(--qm-border)] pt-4">
                  <Button variant="ghost" size="sm" onClick={handleCancelPrefs}>
                    Cancel
                  </Button>
                  <Button variant="primary" size="sm" onClick={handleSavePrefs}>
                    Save Preferences
                  </Button>
                </div>
              ) : null}
            </Card>
          ) : null}

          {/* 5. Database Preferences */}
          {activeSection === "database" ? (
            <Card className="p-6 space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="pref-default-engine"
                    className="mb-1.5 block text-xs font-medium text-[var(--qm-text-secondary)]"
                  >
                    Default database engine
                  </label>
                  <Select<DatabaseEngine>
                    id="pref-default-engine"
                    value={draftPrefs.defaultEngine}
                    onValueChange={(next) =>
                      setDraftPrefs((p) => ({ ...p, defaultEngine: next }))
                    }
                    options={[
                      { value: "POSTGRESQL", label: "PostgreSQL" },
                      { value: "ORACLE", label: "Oracle Database" },
                    ]}
                  />
                </div>
                <div>
                  <label
                    htmlFor="pref-default-ssl"
                    className="mb-1.5 block text-xs font-medium text-[var(--qm-text-secondary)]"
                  >
                    Default SSL/TLS mode
                  </label>
                  <Select<SslMode>
                    id="pref-default-ssl"
                    value={draftPrefs.defaultSslMode}
                    onValueChange={(next) =>
                      setDraftPrefs((p) => ({ ...p, defaultSslMode: next }))
                    }
                    options={[
                      { value: "REQUIRE", label: "REQUIRE (Encrypted TLS)" },
                      { value: "VERIFY_FULL", label: "VERIFY_FULL (Strict CA)" },
                      { value: "DISABLE", label: "DISABLE (Plain TCP)" },
                    ]}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label
                    htmlFor="pref-default-env"
                    className="mb-1.5 block text-xs font-medium text-[var(--qm-text-secondary)]"
                  >
                    Default workspace environment label
                  </label>
                  <Select<WorkspaceEnvironment>
                    id="pref-default-env"
                    value={draftPrefs.defaultEnvironment}
                    onValueChange={(next) =>
                      setDraftPrefs((p) => ({ ...p, defaultEnvironment: next }))
                    }
                    options={[
                      { value: "Development", label: "Development" },
                      { value: "Staging", label: "Staging" },
                      { value: "Production", label: "Production" },
                    ]}
                  />
                </div>
              </div>

              <p className="text-xs text-[var(--qm-text-muted)]">
                Stored locally in this browser as defaults for newly created workspaces and forms. Query AST governance and approval checks remain enforced server-side.
              </p>

              {prefsDirty ? (
                <div className="flex items-center justify-end gap-2 border-t border-[var(--qm-border)] pt-4">
                  <Button variant="ghost" size="sm" onClick={handleCancelPrefs}>
                    Cancel
                  </Button>
                  <Button variant="primary" size="sm" onClick={handleSavePrefs}>
                    Save Preferences
                  </Button>
                </div>
              ) : null}
            </Card>
          ) : null}

          {/* 6. Keyboard Shortcuts & Macros */}
          {activeSection === "shortcuts" ? (
            <>
              <Card className="p-6">
                <div className="mb-4 flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[var(--qm-text)]">
                    Shortcuts Reference
                  </h3>
                  <Link
                    to="/macros"
                    className="text-xs font-medium text-[var(--qm-accent)] hover:underline"
                  >
                    Open Macros page →
                  </Link>
                </div>
                <div className="divide-y divide-[var(--qm-border)] text-sm">
                  {[
                    ["Open Command Palette", `${modKey} + K`],
                    ["Open Settings", "Alt + ,"],
                    ["Toggle Light / Dark Theme", "Alt + Shift + D"],
                    ["Focus Prompt Composer (Studio)", `${modKey} + /`],
                    ["Toggle Sidebar (Studio)", `${modKey} + B`],
                    ["New Chat Session (Studio)", "Alt + N"],
                  ].map(([desc, combo]) => (
                    <div key={desc} className="flex items-center justify-between py-2.5">
                      <span className="text-[var(--qm-text-secondary)]">{desc}</span>
                      <kbd className="rounded border border-[var(--qm-border)] bg-[var(--qm-bg-secondary)] px-2 py-0.5 font-mono text-xs text-[var(--qm-text)]">
                        {combo}
                      </kbd>
                    </div>
                  ))}
                </div>
              </Card>

              <Card className="p-6">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-[var(--qm-text)]">
                    <Terminal className="h-4 w-4 text-[var(--qm-accent)]" />
                    Custom Macros
                  </h3>
                  <Button
                    size="sm"
                    variant="primary"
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

                {macroFormOpen ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      setMacroError(null);
                      if (!macroName.trim() || !macroContent.trim()) {
                        setMacroError("Macro name and content are required.");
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
                    }}
                    className="mb-4 space-y-3 rounded-lg border border-[var(--qm-border)] bg-[var(--qm-bg-secondary)]/55 p-4"
                  >
                    {macroError ? (
                      <p className="text-xs text-[var(--qm-error)]">{macroError}</p>
                    ) : null}
                    <div className="grid gap-3 sm:grid-cols-2">
                      <input
                        type="text"
                        placeholder="Macro name"
                        value={macroName}
                        onChange={(e) => setMacroName(e.target.value)}
                        className="qm-input px-3 py-1.5"
                      />
                      <input
                        type="text"
                        readOnly={macroRecording}
                        placeholder="Shortcut (e.g. Alt+1)"
                        value={macroRecording ? "Press keys..." : macroShortcut}
                        onFocus={() => setMacroRecording(true)}
                        onBlur={() => setMacroRecording(false)}
                        onKeyDown={(e) => {
                          if (e.key === "Escape") {
                            setMacroRecording(false);
                            e.currentTarget.blur();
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
                        className="qm-input px-3 py-1.5 font-mono text-xs"
                      />
                    </div>
                    <textarea
                      rows={3}
                      placeholder="Template text..."
                      value={macroContent}
                      onChange={(e) => setMacroContent(e.target.value)}
                      className="qm-input p-2.5 font-mono text-xs"
                    />
                    <div className="flex justify-end gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setMacroFormOpen(false)}
                      >
                        Cancel
                      </Button>
                      <Button type="submit" variant="primary" size="sm">
                        Save Macro
                      </Button>
                    </div>
                  </form>
                ) : null}

                {macros.length === 0 ? (
                  <p className="py-4 text-center text-xs text-[var(--qm-text-muted)]">
                    No custom macros yet.
                  </p>
                ) : (
                  <div className="divide-y divide-[var(--qm-border)]">
                    {macros.map((macro: UserMacro) => (
                      <div key={macro.id} className="flex items-center justify-between gap-2 py-2.5">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 text-xs font-medium text-[var(--qm-text)]">
                            {macro.target === "sql" ? (
                              <Code2 className="h-3.5 w-3.5 text-[var(--qm-accent)]" />
                            ) : (
                              <Terminal className="h-3.5 w-3.5 text-[var(--qm-accent)]" />
                            )}
                            <span className="truncate">{macro.name}</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {macro.shortcut ? (
                            <kbd className="rounded border border-[var(--qm-border)] bg-[var(--qm-bg-secondary)] px-1.5 py-0.5 font-mono text-[11px]">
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
                              setMacroFormOpen(true);
                            }}
                            className="cursor-pointer rounded p-1 text-[var(--qm-text-secondary)] hover:bg-[var(--qm-bg-secondary)]"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete macro ${macro.name}`}
                            onClick={() => deleteMacro(macro.id)}
                            className="cursor-pointer rounded p-1 text-[var(--qm-error)] hover:bg-[var(--qm-error-soft)]"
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

          {/* Clearly separated Desktop App Download section (Web only, real releases only) */}
          {!isDesktopApp ? (
            <Card className="border-[var(--qm-border)] bg-[var(--qm-bg-secondary)]/45 p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-[var(--qm-text)]">
                    QueryMind AI Desktop App
                  </h3>
                  <p className="mt-0.5 text-xs text-[var(--qm-text-secondary)]">
                    Optional desktop build for local database and offline Ollama workflows.
                  </p>
                </div>
                {releaseLoading ? (
                  <Badge variant="default">Checking releases…</Badge>
                ) : hasWindowsRelease || hasMacRelease ? (
                  <Badge variant="teal">{release?.version ?? "Available"}</Badge>
                ) : (
                  <Badge variant="default">Not published</Badge>
                )}
              </div>

              {releaseError ? (
                <p className="mt-3 text-xs text-[var(--qm-text-muted)]">
                  Unable to verify published desktop releases right now.
                </p>
              ) : !releaseLoading && !hasWindowsRelease && !hasMacRelease ? (
                <p className="mt-3 text-xs text-[var(--qm-text-muted)]">
                  No official Windows or macOS installer has been published yet.
                </p>
              ) : null}

              {hasWindowsRelease || hasMacRelease ? (
                <div className="mt-4 flex flex-wrap gap-2.5">
                  {hasWindowsRelease && release?.windows ? (
                    <a
                      href={release.windows.downloadUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={buttonVariants({ variant: "secondary", size: "sm" })}
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download for Windows ({release.windows.architecture} ·{" "}
                      {release.windows.sizeFormatted})
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : null}
                  {hasMacRelease && release?.macos ? (
                    <a
                      href={release.macos.downloadUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={buttonVariants({ variant: "secondary", size: "sm" })}
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download for macOS ({release.macos.architecture} ·{" "}
                      {release.macos.sizeFormatted})
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : null}
                </div>
              ) : null}
            </Card>
          ) : null}
        </div>
      </div>
    </EnterpriseShell>
  );
}
