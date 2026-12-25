import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ChevronDown,
  LayoutGrid,
  LogIn,
  LogOut,
  Monitor,
  Moon,
  Settings,
  Sun,
  User as UserIcon,
} from "lucide-react";
import { useAuth } from "../../features/auth/AuthContext";
import { useTheme, type ThemePreference } from "../theme/ThemeProvider";
import { Tooltip } from "../ui/tooltip";

function getInitials(displayName?: string | null, email?: string | null): string {
  const source = displayName?.trim() || email?.trim() || "U";
  const parts = source.split(/[\s@._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function UserProfileMenu({
  compact = false,
  collapsed = false,
  placement = "bottom",
}: {
  compact?: boolean;
  collapsed?: boolean;
  placement?: "bottom" | "top";
}) {
  const { user, profile, isLocalSession, signOut } = useAuth();
  const { preference, setPreference } = useTheme();
  const prefersReducedMotion = useReducedMotion();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  const email = isLocalSession
    ? "Not signed in"
    : profile?.email || user?.email || "Account";
  const displayName = isLocalSession
    ? "Using Locally"
    : profile?.displayName || user?.displayName || email.split("@")[0];
  const initials = isLocalSession ? "" : getInitials(displayName, email);

  const themeOptions: { value: ThemePreference; label: string; icon: typeof Sun }[] = [
    { value: "light", label: "Light", icon: Sun },
    { value: "dark", label: "Dark", icon: Moon },
    { value: "system", label: "System", icon: Monitor },
  ];

  const triggerButton = (
    <button
      type="button"
      onClick={() => setOpen((prev) => !prev)}
      aria-haspopup="menu"
      aria-expanded={open}
      aria-label="Account menu"
      className={`flex items-center rounded-lg border border-transparent transition-colors hover:border-[var(--qm-border)] hover:bg-[var(--qm-accent-soft)] cursor-pointer ${
        collapsed
          ? "h-10 w-10 justify-center p-0"
          : compact
            ? "w-full justify-between gap-2 px-2 py-1.5"
            : "gap-2 p-1"
      }`}
    >
      <span className="flex min-w-0 items-center gap-2">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[var(--qm-border-strong)] bg-[var(--qm-accent-soft)] text-xs font-semibold text-[var(--qm-accent)]">
          {isLocalSession ? <UserIcon className="h-3.5 w-3.5" /> : initials}
        </span>
        {!collapsed && compact ? (
          <span className="min-w-0 text-left">
            <span className="block truncate text-xs font-medium text-[var(--qm-text)]">
              {displayName}
            </span>
            <span className="block truncate text-xs text-[var(--qm-text-secondary)]">
              {email}
            </span>
          </span>
        ) : !collapsed ? (
          <span className="hidden max-w-[140px] truncate text-xs font-medium text-[var(--qm-text)] md:inline">
            {displayName}
          </span>
        ) : null}
      </span>
      {!collapsed ? (
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-[var(--qm-text-secondary)] transition-transform duration-200 ${
            open ? "rotate-180" : ""
          }`}
        />
      ) : null}
    </button>
  );

  return (
    <div ref={menuRef} className={collapsed ? "relative flex justify-center" : "relative"}>
      {collapsed ? (
        <Tooltip side="right" content={`${displayName} · ${email}`}>
          {triggerButton}
        </Tooltip>
      ) : (
        triggerButton
      )}

      <AnimatePresence>
        {open ? (
          <motion.div
            role="menu"
            initial={
              prefersReducedMotion
                ? false
                : { opacity: 0, scale: 0.96, y: placement === "top" ? 6 : -6 }
            }
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.96, y: placement === "top" ? 6 : -6 }
            }
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className={`absolute z-50 w-60 rounded-lg border border-[var(--qm-border)] bg-[var(--qm-surface-elevated)] p-1.5 shadow-[var(--qm-shadow-lg)] ${
              placement === "top"
                ? "bottom-full left-0 mb-2 origin-bottom-left"
                : "right-0 top-full mt-2 origin-top-right"
            }`}
          >
          <div className="border-b border-[var(--qm-border)] px-2.5 py-2">
            <p className="truncate text-xs font-semibold text-[var(--qm-text)]">{displayName}</p>
            <p className="truncate text-xs text-[var(--qm-text-secondary)]">{email}</p>
            {!isLocalSession ? (
              <p className="mt-1 font-mono text-xs text-[var(--qm-text-muted)]">
                {profile?.role || "APPLICATION_USER"}
              </p>
            ) : null}
          </div>

          <div className="border-b border-[var(--qm-border)] px-2 py-2">
            <p className="mb-1.5 px-1 text-xs font-semibold uppercase tracking-wider text-[var(--qm-text-muted)]">
              Appearance
            </p>
            <div className="grid grid-cols-3 gap-1">
              {themeOptions.map(({ value, label, icon: Icon }) => {
                const active = preference === value;
                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setPreference(value)}
                    className={`relative flex items-center justify-center gap-1 rounded-md px-1.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? "text-[var(--qm-accent)]"
                        : "text-[var(--qm-text-secondary)] hover:bg-[var(--qm-bg-secondary)] hover:text-[var(--qm-text)]"
                    }`}
                  >
                    {active ? (
                      <motion.span
                        layoutId="profile-theme-pill"
                        transition={{ type: "spring", stiffness: 460, damping: 36 }}
                        className="absolute inset-0 rounded-md bg-[var(--qm-accent-soft)]"
                      />
                    ) : null}
                    <Icon className="relative z-10 h-3 w-3" />
                    <span className="relative z-10">{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="py-1">
            <Link
              to="/workspaces"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2 rounded-md px-2.5 py-1.5 text-xs text-[var(--qm-text)] transition-colors hover:bg-[var(--qm-accent-soft)]"
            >
              <LayoutGrid className="h-3.5 w-3.5 text-[var(--qm-text-secondary)]" />
              All Workspaces
            </Link>
            <Link
              to="/settings"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2 rounded-md px-2.5 py-1.5 text-xs text-[var(--qm-text)] transition-colors hover:bg-[var(--qm-accent-soft)]"
            >
              <Settings className="h-3.5 w-3.5 text-[var(--qm-text-secondary)]" />
              Account &amp; Settings
            </Link>
          </div>

          <div className="border-t border-[var(--qm-border)] pt-1">
            {isLocalSession ? (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  void signOut().then(() => navigate("/login"));
                }}
                className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium text-[var(--qm-accent)] transition-colors hover:bg-[var(--qm-accent-soft)] cursor-pointer"
              >
                <LogIn className="h-3.5 w-3.5" />
                Sign In
              </button>
            ) : (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  void signOut();
                }}
                className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium text-[var(--qm-error)] transition-colors hover:bg-[var(--qm-error-soft)] cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            )}
          </div>
        </motion.div>
      ) : null}
      </AnimatePresence>
    </div>
  );
}
