import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Database,
  LayoutGrid,
  Monitor,
  Moon,
  Search,
  Server,
  Settings,
  Sun,
} from "lucide-react";
import { useTheme } from "../theme/ThemeProvider";
import type { ConnectionDto, WorkspaceDto } from "../../types/api";

interface PaletteItem {
  id: string;
  group: string;
  label: string;
  subtitle?: string;
  icon: typeof Search;
  action: () => void;
}

export function isMacPlatform(): boolean {
  if (typeof navigator === "undefined") return false;
  return /mac|iphone|ipad/i.test(navigator.platform || navigator.userAgent);
}

export function CommandPalette({
  open,
  onOpenChange,
  workspaces = [],
  connections = [],
  onSelectConnection,
  onNewChat,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workspaces?: WorkspaceDto[];
  connections?: ConnectionDto[];
  onSelectConnection?: (connectionId: string) => void;
  onNewChat?: () => void;
}) {
  const navigate = useNavigate();
  const { setPreference } = useTheme();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const items = useMemo<PaletteItem[]>(() => {
    const list: PaletteItem[] = [
      {
        id: "nav-workspaces",
        group: "Navigation",
        label: "Workspace Dashboard",
        subtitle: "View and manage all workspaces",
        icon: LayoutGrid,
        action: () => navigate("/workspaces"),
      },
      {
        id: "nav-settings",
        group: "Navigation",
        label: "Account & Settings",
        subtitle: "Appearance, shortcuts, and profile",
        icon: Settings,
        action: () => navigate("/settings"),
      },
      {
        id: "nav-status",
        group: "Navigation",
        label: "System Status",
        subtitle: "Check backend API health",
        icon: Server,
        action: () => navigate("/status"),
      },
    ];

    if (onNewChat) {
      list.unshift({
        id: "studio-new-chat",
        group: "Studio Actions",
        label: "New Chat Session",
        subtitle: "Start a fresh NL-to-SQL thread",
        icon: Database,
        action: () => onNewChat(),
      });
    }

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
        id: "theme-light",
        group: "Appearance",
        label: "Switch to Light Grey Theme",
        icon: Sun,
        action: () => setPreference("light"),
      },
      {
        id: "theme-dark",
        group: "Appearance",
        label: "Switch to Dark Theme",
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
        (item.subtitle?.toLowerCase().includes(q) ?? false),
    );
  }, [workspaces, connections, onSelectConnection, onNewChat, navigate, setPreference, query]);

  if (!open) return null;

  const safeIndex = Math.min(activeIndex, Math.max(0, items.length - 1));

  const executeItem = (item: PaletteItem) => {
    onOpenChange(false);
    item.action();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-[var(--qm-backdrop)] px-4 pt-[12vh] backdrop-blur-[2px]"
      onMouseDown={() => onOpenChange(false)}
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-xl border border-[var(--qm-border)] bg-[var(--qm-surface-elevated)] shadow-[var(--qm-shadow-lg)]"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 border-b border-[var(--qm-border)] px-3.5 py-2.5">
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
                setActiveIndex((prev) => (items.length ? (prev + 1) % items.length : 0));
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
            placeholder="Jump to workspace, connection, theme, or action..."
            className="w-full bg-transparent text-sm text-[var(--qm-text)] placeholder:text-[var(--qm-text-muted)] focus:outline-none"
          />
          <kbd className="rounded border border-[var(--qm-border)] bg-[var(--qm-bg-secondary)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--qm-text-secondary)]">
            Esc
          </kbd>
        </div>

        <div className="max-h-80 overflow-y-auto p-1.5">
          {items.length === 0 ? (
            <p className="py-8 text-center text-xs text-[var(--qm-text-secondary)]">
              No matching commands.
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
                  className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left transition-colors cursor-pointer ${
                    selected
                      ? "bg-[var(--qm-accent-soft)] text-[var(--qm-text)]"
                      : "text-[var(--qm-text)] hover:bg-[var(--qm-bg-secondary)]"
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <Icon className="h-4 w-4 shrink-0 text-[var(--qm-text-secondary)]" />
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-medium">{item.label}</span>
                      {item.subtitle ? (
                        <span className="block truncate text-[11px] text-[var(--qm-text-secondary)]">
                          {item.subtitle}
                        </span>
                      ) : null}
                    </span>
                  </span>
                  <span className="shrink-0 text-[10px] font-medium uppercase tracking-wider text-[var(--qm-text-muted)]">
                    {item.group}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
