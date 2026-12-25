import React, { useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { cn } from "../../lib/utils";
import { Tooltip } from "./tooltip";

export type NavItemData = {
  id: string;
  title: string;
  icon: React.ElementType;
  badge?: number | string;
  shortcut?: string;
  children?: NavItemData[];
  defaultOpen?: boolean;
};

export type NavGroupData = {
  heading?: string;
  items: NavItemData[];
};

export type WorkspaceOption = {
  id: string;
  name: string;
  subtitle?: string;
};

export interface DashboardSidebarProps {
  className?: string;
  workspaces: WorkspaceOption[];
  activeWorkspaceId?: string;
  onWorkspaceSelect?: (workspaceId: string) => void;
  onCreateWorkspace?: () => void;
  workspaceFallback?: { name: string; subtitle: string };
  navGroups: NavGroupData[];
  bottomItems?: NavItemData[];
  activeId: string;
  onSelect: (id: string) => void;
  brand?: React.ReactNode;
  brandCollapsed?: React.ReactNode;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  headerExtra?: React.ReactNode;
  footer?: React.ReactNode;
  ariaLabel?: string;
}

function hasActiveDescendant(item: NavItemData, activeId: string): boolean {
  if (!item.children || item.children.length === 0) return false;
  return item.children.some(
    (child) => child.id === activeId || hasActiveDescendant(child, activeId),
  );
}

function WorkspaceSwitcher({
  workspaces,
  activeWorkspaceId,
  onSelect,
  onCreateWorkspace,
  fallback,
  collapsed = false,
}: {
  workspaces: WorkspaceOption[];
  activeWorkspaceId?: string;
  onSelect?: (workspaceId: string) => void;
  onCreateWorkspace?: () => void;
  fallback: { name: string; subtitle: string };
  collapsed?: boolean;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const active =
    workspaces.find((ws) => ws.id === activeWorkspaceId) ?? workspaces[0];
  const displayName = active?.name ?? fallback.name;
  const displaySubtitle = active?.subtitle ?? fallback.subtitle;
  const initial = (displayName.trim().charAt(0) || "Q").toUpperCase();
  const hasMenu = workspaces.length > 0 || Boolean(onCreateWorkspace);

  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const trigger = (
    <button
      type="button"
      onClick={() => {
        if (hasMenu) setIsOpen((prev) => !prev);
      }}
      aria-haspopup="listbox"
      aria-expanded={isOpen}
      aria-label={collapsed ? `${displayName} — switch workspace` : undefined}
      className={cn(
        "group flex items-center rounded-lg text-left transition-colors select-none",
        collapsed
          ? "mx-auto h-10 w-10 justify-center p-0"
          : "w-full justify-between gap-2 px-2 py-2",
        hasMenu
          ? "cursor-pointer hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
          : "cursor-default",
      )}
    >
      <div className={cn("flex min-w-0 items-center", collapsed ? "" : "gap-2.5")}>
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] bg-primary text-[13px] font-semibold text-primary-foreground shadow-sm">
          {initial}
        </div>
        {!collapsed ? (
          <div className="flex min-w-0 flex-col">
            <span className="mb-1 max-w-[140px] truncate text-[13px] font-medium leading-none text-foreground">
              {displayName}
            </span>
            <span className="truncate text-[11px] leading-none text-muted-foreground">
              {displaySubtitle}
            </span>
          </div>
        ) : null}
      </div>
      {!collapsed && hasMenu ? (
        <ChevronDown
          className={cn(
            "h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200 group-hover:text-foreground",
            isOpen && "rotate-180",
          )}
          strokeWidth={1.5}
        />
      ) : null}
    </button>
  );

  return (
    <div ref={containerRef} className={cn("relative min-w-0", collapsed ? "flex w-full justify-center" : "flex-1")}>
      {collapsed ? (
        <Tooltip side="right" content={`${displayName} (${displaySubtitle})`}>
          {trigger}
        </Tooltip>
      ) : (
        trigger
      )}

      {isOpen ? (
        <div
          role="listbox"
          aria-label="Workspaces"
          className={cn(
            "absolute z-50 flex flex-col gap-0.5 rounded-lg border border-border bg-card py-1 shadow-xl",
            collapsed ? "left-full top-0 ml-2 w-56" : "left-0 top-[52px] w-full",
          )}
        >
          {workspaces.map((ws) => {
            const isSelected = active?.id === ws.id;
            return (
              <button
                key={ws.id}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => {
                  onSelect?.(ws.id);
                  setIsOpen(false);
                }}
                className={cn(
                  "mx-1 flex cursor-pointer flex-col rounded-md px-3 py-2 text-left text-[13px] transition-colors",
                  isSelected
                    ? "bg-black/[0.06] font-medium text-foreground dark:bg-white/[0.10]"
                    : "text-foreground/80 hover:bg-black/[0.04] dark:hover:bg-white/[0.06]",
                )}
              >
                <span className="truncate">{ws.name}</span>
                {ws.subtitle ? (
                  <span className="mt-0.5 truncate text-[11px] font-normal text-muted-foreground">
                    {ws.subtitle}
                  </span>
                ) : null}
              </button>
            );
          })}
          {onCreateWorkspace ? (
            <>
              {workspaces.length > 0 ? (
                <div className="mx-2 my-1 h-px bg-border" />
              ) : null}
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  onCreateWorkspace();
                }}
                className="mx-1 flex cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-left text-[13px] text-muted-foreground transition-colors hover:bg-black/[0.04] hover:text-foreground dark:hover:bg-white/[0.06]"
              >
                <Plus className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                <span>Create Workspace</span>
              </button>
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function NavItem({
  item,
  activeId,
  onSelect,
  level = 0,
  collapsed = false,
}: {
  item: NavItemData;
  activeId: string;
  onSelect: (id: string) => void;
  level?: number;
  collapsed?: boolean;
}) {
  const isActive =
    activeId === item.id || (collapsed && hasActiveDescendant(item, activeId));
  const hasChildren = Boolean(item.children && item.children.length > 0);
  const [isOpen, setIsOpen] = useState(
    () => Boolean(item.defaultOpen) || hasActiveDescendant(item, activeId),
  );

  useEffect(() => {
    if (hasActiveDescendant(item, activeId)) {
      setIsOpen(true);
    }
  }, [item, activeId]);

  const handleClick = () => {
    if (collapsed) {
      onSelect(item.id);
      return;
    }
    if (hasChildren) {
      setIsOpen((prev) => !prev);
    } else {
      onSelect(item.id);
    }
  };

  if (collapsed && level === 0) {
    const iconButton = (
      <button
        type="button"
        onClick={handleClick}
        aria-label={item.title}
        aria-current={isActive ? "page" : undefined}
        className={cn(
          "mx-auto flex h-9 w-9 cursor-pointer items-center justify-center rounded-[6px] transition-colors select-none",
          isActive
            ? "bg-black/[0.08] text-foreground dark:bg-white/[0.12]"
            : "text-muted-foreground hover:bg-black/[0.04] hover:text-foreground dark:hover:bg-white/[0.06]",
        )}
      >
        <item.icon className="h-[17px] w-[17px] shrink-0" strokeWidth={1.6} />
      </button>
    );

    return (
      <div className="flex w-full justify-center">
        <Tooltip side="right" content={item.title}>
          {iconButton}
        </Tooltip>
      </div>
    );
  }

  return (
    <div className="flex w-full flex-col">
      <button
        type="button"
        onClick={handleClick}
        aria-current={isActive ? "page" : undefined}
        aria-expanded={hasChildren ? isOpen : undefined}
        className={cn(
          "group flex w-full cursor-pointer items-center justify-between gap-2 rounded-[6px] px-2.5 py-[6.5px] text-left transition-all duration-200 select-none",
          isActive
            ? "bg-black/[0.06] font-medium text-foreground dark:bg-white/[0.10]"
            : "text-muted-foreground hover:bg-black/[0.04] hover:text-foreground dark:hover:bg-white/[0.06]",
        )}
        style={{ paddingLeft: `${level * 12 + 10}px` }}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <item.icon
            className={cn(
              "h-[15px] w-[15px] shrink-0 transition-colors",
              isActive
                ? "text-foreground"
                : "text-muted-foreground group-hover:text-foreground",
            )}
            strokeWidth={1.55}
          />
          <span className="truncate text-[13px] tracking-wide">
            {item.title}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {item.shortcut ? (
            <kbd className="hidden h-5 items-center justify-center rounded-[4px] border border-border bg-background/60 px-1.5 font-mono text-[10px] font-medium text-muted-foreground shadow-xs group-hover:inline-flex">
              {item.shortcut}
            </kbd>
          ) : null}
          {item.badge !== undefined && item.badge !== null && item.badge !== "" ? (
            <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-black/[0.06] px-1.5 text-[10px] font-medium text-foreground tabular-nums dark:bg-white/[0.10]">
              {item.badge}
            </span>
          ) : null}
          {hasChildren ? (
            <ChevronRight
              className={cn(
                "h-3.5 w-3.5 text-muted-foreground transition-transform duration-200",
                isOpen && "rotate-90",
              )}
              strokeWidth={2}
            />
          ) : null}
        </div>
      </button>

      {hasChildren ? (
        <div
          className={cn(
            "grid transition-[grid-template-rows,opacity] duration-300 ease-in-out",
            isOpen
              ? "grid-rows-[1fr] opacity-100"
              : "grid-rows-[0fr] opacity-0",
          )}
        >
          <div className="relative mt-0.5 flex min-h-0 flex-col gap-0.5 overflow-hidden">
            <div
              className="absolute bottom-0 top-0 border-l border-black/10 dark:border-white/10"
              style={{ left: `${level * 12 + 17.5}px` }}
            />
            {item.children!.map((child) => (
              <NavItem
                key={child.id}
                item={child}
                activeId={activeId}
                onSelect={onSelect}
                level={level + 1}
              />
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function DashboardSidebar({
  className,
  workspaces,
  activeWorkspaceId,
  onWorkspaceSelect,
  onCreateWorkspace,
  workspaceFallback = { name: "QueryMind AI", subtitle: "Workspace" },
  navGroups,
  bottomItems,
  activeId,
  onSelect,
  brand,
  brandCollapsed,
  collapsed = false,
  onToggleCollapse,
  headerExtra,
  footer,
  ariaLabel = "Sidebar navigation",
}: DashboardSidebarProps) {
  return (
    <div
      className={cn(
        "relative flex h-full flex-col border-r border-border bg-muted font-sans transition-[width] duration-200 ease-out",
        collapsed ? "w-[68px] p-2" : "w-[256px] p-3",
        className,
      )}
    >
      {/* Right-edge collapse/expand handle */}
      {onToggleCollapse ? (
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="absolute -right-3 top-6 z-30 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-[var(--qm-border-strong)] bg-[var(--qm-surface-elevated)] text-[var(--qm-text-secondary)] shadow-[var(--qm-shadow-sm)] transition-colors hover:border-[var(--qm-accent)] hover:text-[var(--qm-text)]"
        >
          {collapsed ? (
            <ChevronRight className="h-3.5 w-3.5" strokeWidth={2} />
          ) : (
            <ChevronLeft className="h-3.5 w-3.5" strokeWidth={2} />
          )}
        </button>
      ) : null}

      {/* Optional Brand Slot */}
      {brand || brandCollapsed ? (
        <div
          className={cn(
            "mb-2 flex shrink-0 items-center",
            collapsed ? "justify-center py-1.5" : "justify-between px-1.5 py-1",
          )}
        >
          <div className="min-w-0">
            {collapsed ? brandCollapsed ?? brand : brand}
          </div>
          {!collapsed && headerExtra ? (
            <div className="shrink-0">{headerExtra}</div>
          ) : null}
        </div>
      ) : null}

      {/* Workspace Switcher */}
      <div
        className={cn(
          "mb-2 flex shrink-0 items-center gap-1",
          collapsed ? "justify-center" : "",
        )}
      >
        <WorkspaceSwitcher
          workspaces={workspaces}
          activeWorkspaceId={activeWorkspaceId}
          onSelect={onWorkspaceSelect}
          onCreateWorkspace={onCreateWorkspace}
          fallback={workspaceFallback}
          collapsed={collapsed}
        />
        {!brand && !brandCollapsed && !collapsed && headerExtra ? (
          <div className="shrink-0">{headerExtra}</div>
        ) : null}
      </div>

      {/* Navigation Groups */}
      <nav
        aria-label={ariaLabel}
        className={cn(
          "mt-1 flex flex-1 flex-col overflow-y-auto overflow-x-hidden [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
          collapsed ? "gap-2" : "gap-3.5",
        )}
      >
        {navGroups.map((group, idx) => (
          <div key={group.heading ?? `group-${idx}`} className="flex flex-col gap-0.5">
            {group.heading ? (
              collapsed ? (
                <div className="mx-2 my-1 h-px bg-border" aria-hidden="true" />
              ) : (
                <span className="mb-1 px-2.5 text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground/75">
                  {group.heading}
                </span>
              )
            ) : null}
            {group.items.map((item) => (
              <NavItem
                key={item.id}
                item={item}
                activeId={activeId}
                onSelect={onSelect}
                collapsed={collapsed}
              />
            ))}
          </div>
        ))}
      </nav>

      {/* Bottom Items (only when explicitly supplied) */}
      {bottomItems && bottomItems.length > 0 ? (
        <div className="mt-auto flex flex-col gap-0.5 border-t border-border pt-2.5">
          {bottomItems.map((item) => (
            <NavItem
              key={item.id}
              item={item}
              activeId={activeId}
              onSelect={onSelect}
              collapsed={collapsed}
            />
          ))}
        </div>
      ) : null}

      {/* Footer (Account dropdown) */}
      {footer ? (
        <div className={cn("mt-2 border-t border-border pt-2", collapsed ? "flex justify-center" : "")}>
          {footer}
        </div>
      ) : null}
    </div>
  );
}

export const SidebarNav = DashboardSidebar;

export default DashboardSidebar;
