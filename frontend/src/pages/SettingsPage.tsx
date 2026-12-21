import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  Keyboard,
  LogOut,
  Monitor,
  Moon,
  ShieldCheck,
  Sun,
  User as UserIcon,
} from "lucide-react";
import { isMacPlatform, CommandPalette } from "../components/app/CommandPalette";
import { UserProfileMenu } from "../components/app/UserProfileMenu";
import { QueryMindLogo } from "../components/brand/QueryMindLogo";
import { ThemeCycleButton } from "../components/theme/ThemeToggle";
import { useTheme, type ThemePreference } from "../components/theme/ThemeProvider";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import { Card } from "../components/ui/card";
import { useAuth } from "../features/auth/AuthContext";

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

export function SettingsPage() {
  const { user, profile, signOut } = useAuth();
  const { preference, resolvedTheme, setPreference } = useTheme();
  const [paletteOpen, setPaletteOpen] = useState(false);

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

  const email = profile?.email || user?.email || "Not available";
  const displayName = profile?.displayName || user?.displayName || "Not set";

  return (
    <div className="min-h-screen bg-[var(--qm-bg)] text-[var(--qm-text)]">
      <header className="sticky top-0 z-30 border-b border-[var(--qm-border)] bg-[var(--qm-surface)]/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-4xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              to="/workspaces"
              className="inline-flex items-center gap-1.5 rounded-md border border-[var(--qm-border)] bg-[var(--qm-surface-elevated)] px-2.5 py-1 text-xs font-medium text-[var(--qm-text-secondary)] transition-colors hover:text-[var(--qm-text)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Workspaces
            </Link>
            <QueryMindLogo size="sm" className="hidden sm:inline-flex" />
          </div>

          <div className="flex items-center gap-2">
            <ThemeCycleButton />
            <UserProfileMenu />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--qm-text)]">
            Account &amp; Settings
          </h1>
          <p className="mt-1 text-sm text-[var(--qm-text-secondary)]">
            Manage appearance preferences, keyboard conventions, and your authenticated session.
          </p>
        </div>

        {/* Profile */}
        <Card className="p-5">
          <div className="mb-4 flex items-center gap-2">
            <UserIcon className="h-4 w-4 text-[var(--qm-accent)]" />
            <h2 className="text-sm font-semibold text-[var(--qm-text)]">Profile Information</h2>
          </div>

          <dl className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-lg border border-[var(--qm-border)] bg-[var(--qm-surface-elevated)] px-3.5 py-2.5">
              <dt className="text-[11px] text-[var(--qm-text-secondary)]">Display Name</dt>
              <dd className="mt-0.5 text-sm font-medium text-[var(--qm-text)]">{displayName}</dd>
            </div>
            <div className="rounded-lg border border-[var(--qm-border)] bg-[var(--qm-surface-elevated)] px-3.5 py-2.5">
              <dt className="text-[11px] text-[var(--qm-text-secondary)]">Email Address</dt>
              <dd className="mt-0.5 text-sm font-medium text-[var(--qm-text)]">{email}</dd>
            </div>
            <div className="rounded-lg border border-[var(--qm-border)] bg-[var(--qm-surface-elevated)] px-3.5 py-2.5">
              <dt className="text-[11px] text-[var(--qm-text-secondary)]">Assigned Role</dt>
              <dd className="mt-1">
                <Badge variant="accent">{profile?.role || "APPLICATION_USER"}</Badge>
              </dd>
            </div>
            <div className="rounded-lg border border-[var(--qm-border)] bg-[var(--qm-surface-elevated)] px-3.5 py-2.5">
              <dt className="text-[11px] text-[var(--qm-text-secondary)]">Account ID</dt>
              <dd className="mt-0.5 truncate font-mono text-xs text-[var(--qm-text-secondary)]">
                {profile?.userId || user?.uid || "—"}
              </dd>
            </div>
          </dl>

          <p className="mt-3 text-xs text-[var(--qm-text-muted)]">
            Profile fields are read-only because display name, email, and password update endpoints are managed by your identity provider (Firebase Auth) and are not exposed by the backend API.
          </p>
        </Card>

        {/* Appearance */}
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[var(--qm-text)]">Appearance</h2>
              <p className="mt-0.5 text-xs text-[var(--qm-text-secondary)]">
                Active theme: <span className="font-medium capitalize text-[var(--qm-text)]">{resolvedTheme}</span>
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
                  className={`flex flex-col items-start rounded-lg border p-3.5 text-left transition-colors cursor-pointer ${
                    active
                      ? "border-[var(--qm-accent)] bg-[var(--qm-accent-soft)]"
                      : "border-[var(--qm-border)] bg-[var(--qm-surface-elevated)] hover:border-[var(--qm-border-strong)]"
                  }`}
                >
                  <div className="flex w-full items-center justify-between">
                    <Icon className="h-4 w-4 text-[var(--qm-accent)]" />
                    {active ? <Badge variant="accent">Active</Badge> : null}
                  </div>
                  <span className="mt-2.5 text-sm font-medium text-[var(--qm-text)]">{title}</span>
                  <span className="mt-1 text-xs leading-relaxed text-[var(--qm-text-secondary)]">
                    {description}
                  </span>
                </button>
              );
            })}
          </div>
        </Card>

        {/* Keyboard shortcuts */}
        <Card className="p-5">
          <div className="mb-4 flex items-center gap-2">
            <Keyboard className="h-4 w-4 text-[var(--qm-accent)]" />
            <h2 className="text-sm font-semibold text-[var(--qm-text)]">Keyboard Shortcuts</h2>
          </div>

          <div className="divide-y divide-[var(--qm-border)] text-xs">
            <div className="flex items-center justify-between py-2.5">
              <span className="text-[var(--qm-text-secondary)]">Open Command Palette</span>
              <kbd className="rounded border border-[var(--qm-border)] bg-[var(--qm-bg-secondary)] px-2 py-0.5 font-mono text-[11px] text-[var(--qm-text)]">
                {modKey} + K
              </kbd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <span className="text-[var(--qm-text-secondary)]">Submit NL-to-SQL prompt in Studio</span>
              <kbd className="rounded border border-[var(--qm-border)] bg-[var(--qm-bg-secondary)] px-2 py-0.5 font-mono text-[11px] text-[var(--qm-text)]">
                Enter
              </kbd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <span className="text-[var(--qm-text-secondary)]">Insert newline in SQL prompt composer</span>
              <kbd className="rounded border border-[var(--qm-border)] bg-[var(--qm-bg-secondary)] px-2 py-0.5 font-mono text-[11px] text-[var(--qm-text)]">
                Shift + Enter
              </kbd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <span className="text-[var(--qm-text-secondary)]">Close active modal or palette</span>
              <kbd className="rounded border border-[var(--qm-border)] bg-[var(--qm-bg-secondary)] px-2 py-0.5 font-mono text-[11px] text-[var(--qm-text)]">
                Esc
              </kbd>
            </div>
          </div>
        </Card>

        {/* Security */}
        <Card className="flex flex-col items-start justify-between gap-4 p-5 sm:flex-row sm:items-center">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--qm-success)]" />
            <div>
              <h2 className="text-sm font-semibold text-[var(--qm-text)]">Security &amp; Session</h2>
              <p className="mt-0.5 text-xs text-[var(--qm-text-secondary)]">
                API keys are managed inside each workspace&apos;s encrypted API Key Vault in Query Studio.
              </p>
            </div>
          </div>

          <Button variant="secondary" size="sm" onClick={() => void signOut()}>
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </Button>
        </Card>
      </main>

      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
    </div>
  );
}
