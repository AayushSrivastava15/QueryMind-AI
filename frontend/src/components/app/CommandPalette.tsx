import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  Activity,
  Bookmark,
  Cable,
  Code2,
  Cpu,
  Database,
  FileClock,
  Keyboard,
  Layers,
  LayoutGrid,
  MessageSquarePlus,
  Monitor,
  Moon,
  PanelLeft,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  Terminal,
} from "lucide-react";
import { useMacros, type UserMacro } from "../../hooks/useMacros";
import { useTheme } from "../theme/ThemeProvider";
import type { ConnectionDto, WorkspaceDto } from "../../types/api";

interface PaletteItem {
  id: string;
  group: string;
  label: string;
  subtitle?: string;
  shortcut?: string;
  icon: typeof Search;
  action: () => void;
}

export function isMacPlatform(): boolean {
  if (typeof navigator === "undefined") return false;
  return /mac|iphone|ipad/i.test(navigator.platform || navigator.userAgent);
}

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function CommandPalette({
  open,
  onOpenChange,
  workspaces = [],
  connections = [],
  onSelectConnection,
  onNewChat,
  onToggleSidebar,
  onFocusPrompt,
  onRunMacro,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workspaces?: WorkspaceDto[];
  connections?: ConnectionDto[];
  onSelectConnection?: (connectionId: string) => void;
  onNewChat?: () => void;
  onToggleSidebar?: () => void;
  onFocusPrompt?: () => void;
  onRunMacro?: (macro: UserMacro) => void;
}) {
  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion();
  const { setPreference, resolvedTheme } = useTheme();
  const { macros } = useMacros();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const modKey = isMacPlatform() ? "⌘" : "Ctrl";

  useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIndex(0);
      const timer = window.setTimeout(() => inputRef.current?.focus(), 30);
      return () => window.clearTimeout(timer);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onOpenChange(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onOpenChange]);

  const items = useMemo<PaletteItem[]>(() => {
    const list: PaletteItem[] = [];

    if (onNewChat) {
      list.push({
        id: "studio-new-chat",
        group: "Studio Actions",
        label: "New Chat Session",
        subtitle: "Start a fresh NL-to-SQL thread",
        shortcut: "Alt+N",
        icon: MessageSquarePlus,
        action: () => onNewChat(),
      });
    }

    if (onFocusPrompt) {
      list.push({
        id: "studio-focus-prompt",
        group: "Studio Actions",
        label: "Focus Prompt Composer",
        subtitle: "Jump straight into asking a question",
        shortcut: `${modKey}+/`,
        icon: Terminal,
        action: () => onFocusPrompt(),
      });
    }

    if (onToggleSidebar) {
      list.push({
        id: "studio-toggle-sidebar",
        group: "Studio Actions",
        label: "Toggle Sidebar",
        subtitle: "Expand or collapse workspace navigation",
        shortcut: `${modKey}+B`,
        icon: PanelLeft,
        action: () => onToggleSidebar(),
      });
    }

    for (const macro of macros) {
      list.push({
        id: `macro-${macro.id}`,
        group: "Macros",
        label: macro.name,
        subtitle:
          macro.target === "sql"
            ? "Insert into new SQL tab"
            : "Insert into prompt composer",
        shortcut: macro.shortcut || undefined,
        icon: macro.target === "sql" ? Code2 : Terminal,
        action: () => {
          if (onRunMacro) {
            onRunMacro(macro);
          } else if (typeof navigator !== "undefined" && navigator.clipboard) {
            void navigator.clipboard.writeText(macro.content).catch(() => undefined);
          }
        },
      });
    }

    list.push(
      {
        id: "nav-workspaces",
        group: "Workspace",
        label: "All Workspaces",
        subtitle: "View and manage all workspaces",
        icon: LayoutGrid,
        action: () => navigate("/workspaces"),
      },
      {
        id: "nav-connections",
        group: "Workspace",
        label: "Connections",
        subtitle: "Inspect and test Oracle & PostgreSQL connections",
        icon: Cable,
        action: () => navigate("/connections"),
      },
      {
        id: "nav-saved-queries",
        group: "Workspace",
        label: "Saved Queries",
        subtitle: "Reusable SQL queries & Studio tabs",
        icon: Bookmark,
        action: () => navigate("/saved-queries"),
      },
      {
        id: "nav-macros",
        group: "Workspace",
        label: "Macros",
        subtitle: "Create custom prompt & SQL macros",
        icon: Terminal,
        action: () => navigate("/macros"),
      },
      {
        id: "nav-models",
        group: "AI Intelligence",
        label: "Model Catalogue",
        subtitle: "Browse local AI model recommendations",
        icon: Layers,
        action: () => navigate("/models"),
      },
      {
        id: "nav-local-ai",
        group: "AI Intelligence",
        label: "Local AI",
        subtitle: "Manage Ollama & LM Studio runtimes",
        icon: Cpu,
        action: () => navigate("/local-ai"),
      },
      {
        id: "nav-usage",
        group: "AI Intelligence",
        label: "Usage & Credits",
        subtitle: "Review workspace AI provider & key usage",
        icon: Activity,
        action: () => navigate("/usage"),
      },
      {
        id: "nav-security",
        group: "Governance",
        label: "Security Center",
        subtitle: "TLS posture & AST SQL governance",
        icon: ShieldCheck,
        action: () => navigate("/security"),
      },
      {
        id: "nav-vault",
        group: "Governance",
        label: "API Key Vault",
        subtitle: "Manage encrypted BYOK credentials",
        icon: Sparkles,
        action: () => navigate("/vault"),
      },
      {
        id: "nav-audit",
        group: "Governance",
        label: "Audit Logs",
        subtitle: "Workspace, connection & key events",
        icon: FileClock,
        action: () => navigate("/audit"),
      },
      {
        id: "nav-settings",
        group: "Preferences",
        label: "Account & Settings",
        subtitle: "Profile, appearance, AI & database preferences",
        shortcut: "Alt+,",
        icon: Settings,
        action: () => navigate("/settings"),
      },
      {
        id: "nav-shortcuts",
        group: "Preferences",
        label: "Keyboard Shortcuts",
        subtitle: "View shortcuts and manage macros",
        icon: Keyboard,
        action: () => navigate("/settings?tab=shortcuts"),
      },
    );

    for (const ws of workspaces) {
      list.push({
        id: `ws-${ws.id}`,
        group: "Workspaces",
        label: ws.name,
        subtitle: ws.aiModePreference === "BYOK" ? "BYOK Workspace" : "Managed API",
        icon: LayoutGrid,
        action: () => navigate(`/workspaces/${ws.id}`),
      });
    }

    if (onSelectConnection) {
      for (const conn of connections) {
        list.push({
          id: `conn-${conn.id}`,
          group: "Connections",
          label: conn.label,
          subtitle: `${conn.engine} · ${conn.host}:${conn.port}/${conn.databaseOrService}`,
          icon: Database,
          action: () => onSelectConnection(conn.id),
        });
      }
    }

    list.push(
      {
        id: "theme-toggle",
        group: "Appearance",
        label:
          resolvedTheme === "dark"
            ? "Switch to Light Grey Theme"
            : "Switch to Dark Theme",
        shortcut: "Alt+Shift+D",
        icon: resolvedTheme === "dark" ? Sun : Moon,
        action: () => setPreference(resolvedTheme === "dark" ? "light" : "dark"),
      },
      {
        id: "theme-light",
        group: "Appearance",
        label: "Light Grey Theme",
        icon: Sun,
        action: () => setPreference("light"),
      },
      {
        id: "theme-dark",
        group: "Appearance",
        label: "Dark Theme",
        icon: Moon,
        action: () => setPreference("dark"),
      },
      {
        id: "theme-system",
        group: "Appearance",
        label: "Follow System Appearance",
        icon: Monitor,
        action: () => setPreference("system"),
      },
    );

    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q) ||
        (item.subtitle?.toLowerCase().includes(q) ?? false) ||
        (item.shortcut?.toLowerCase().includes(q) ?? false),
    );
  }, [
    workspaces,
    connections,
    onSelectConnection,
    onNewChat,
    onToggleSidebar,
    onFocusPrompt,
    onRunMacro,
    macros,
    navigate,
    setPreference,
    resolvedTheme,
    modKey,
    query,
  ]);

  const safeIndex = Math.min(activeIndex, Math.max(0, items.length - 1));

  const executeItem = (item: PaletteItem) => {
    onOpenChange(false);
    item.action();
  };

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          key="command-palette-backdrop"
          initial={prefersReducedMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16, ease: "easeOut" }}
          className="fixed inset-0 z-50 flex items-start justify-center bg-[var(--qm-backdrop)] px-4 pt-[12vh] backdrop-blur-[3px]"
          onMouseDown={() => onOpenChange(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Command palette"
        >
          <motion.div
            key="command-palette-panel"
            initial={
              prefersReducedMotion
                ? false
                : { opacity: 0, scale: 0.96, y: -12 }
            }
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.97, y: -8 }
            }
            transition={{ duration: 0.2, ease: EASE }}
            className="w-full max-w-lg overflow-hidden rounded-2xl border border-[var(--qm-border)] bg-[var(--qm-surface-elevated)] shadow-[var(--qm-shadow-lg)]"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 border-b border-[var(--qm-border)] px-3.5 py-3">
              <Search className="h-4 w-4 shrink-0 text-[var(--qm-text-secondary)]" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActiveIndex(0);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    onOpenChange(false);
                  } else if (e.key === "ArrowDown") {
                    e.preventDefault();
                    setActiveIndex((prev) =>
                      items.length ? (prev + 1) % items.length : 0,
                    );
                  } else if (e.key === "ArrowUp") {
                    e.preventDefault();
                    setActiveIndex((prev) =>
                      items.length ? (prev - 1 + items.length) % items.length : 0,
                    );
                  } else if (e.key === "Enter" && items[safeIndex]) {
                    e.preventDefault();
                    executeItem(items[safeIndex]);
                  }
                }}
                placeholder="Jump to workspace, connection, macro, or action..."
                className="w-full bg-transparent text-sm text-[var(--qm-text)] placeholder:text-[var(--qm-text-muted)] focus:outline-none"
              />
              <kbd className="rounded-md border border-[var(--qm-border)] bg-[var(--qm-bg-secondary)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--qm-text-secondary)]">
                Esc
              </kbd>
            </div>

            <div className="max-h-80 overflow-y-auto p-1.5">
              {items.length === 0 ? (
                <p className="py-8 text-center text-xs text-[var(--qm-text-secondary)]">
                  No matching commands or macros.
                </p>
              ) : (
                items.map((item, idx) => {
                  const Icon = item.icon;
                  const selected = idx === safeIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => executeItem(item)}
                      className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left transition-colors cursor-pointer ${
                        selected
                          ? "bg-[var(--qm-accent-soft)] text-[var(--qm-text)]"
                          : "text-[var(--qm-text)] hover:bg-[var(--qm-bg-secondary)]"
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <Icon className="h-4 w-4 shrink-0 text-[var(--qm-text-secondary)]" />
                        <span className="min-w-0">
                          <span className="block truncate text-xs font-medium">
                            {item.label}
                          </span>
                          {item.subtitle ? (
                            <span className="block truncate text-xs text-[var(--qm-text-secondary)]">
                              {item.subtitle}
                            </span>
                          ) : null}
                        </span>
                      </span>
                      <span className="flex shrink-0 items-center gap-2">
                        {item.shortcut ? (
                          <kbd className="hidden rounded border border-[var(--qm-border)] bg-[var(--qm-bg-secondary)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--qm-text-secondary)] sm:inline-block">
                            {item.shortcut}
                          </kbd>
                        ) : null}
                        <span className="text-[10px] font-medium uppercase tracking-wider text-[var(--qm-text-muted)]">
                          {item.group}
                        </span>
                      </span>
                    </button>
                  );
                })
              )}
            </div>

            <div className="flex items-center justify-between border-t border-[var(--qm-border)] bg-[var(--qm-bg-secondary)]/60 px-3.5 py-2 text-[11px] text-[var(--qm-text-muted)]">
              <span className="flex items-center gap-2">
                <kbd className="rounded border border-[var(--qm-border)] bg-[var(--qm-surface-elevated)] px-1 py-0.5 font-mono text-[10px]">
                  ↑↓
                </kbd>
                <span>navigate</span>
                <kbd className="rounded border border-[var(--qm-border)] bg-[var(--qm-surface-elevated)] px-1 py-0.5 font-mono text-[10px]">
                  ↵
                </kbd>
                <span>run</span>
              </span>
              <span>
                {macros.length} {macros.length === 1 ? "macro" : "macros"}
              </span>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
