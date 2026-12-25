import React, { useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronRight, Plus } from "lucide-react";
import { cn } from "../../lib/utils";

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
}: {
  workspaces: WorkspaceOption[];
  activeWorkspaceId?: string;
  onSelect?: (workspaceId: string) => void;
  onCreateWorkspace?: () => void;
  fallback: { name: string; subtitle: string };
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

  return (
    <div ref={containerRef} className="relative min-w-0 flex-1">
      <button
        type="button"
        onClick={() => {
          if (hasMenu) setIsOpen((prev) => !prev);
        }}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        className={cn(
          "group flex w-full items-center justify-between gap-2 rounded-lg px-2 py-2 text-left transition-colors select-none",
          hasMenu
            ? "cursor-pointer hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
            : "cursor-default",
        )}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] bg-primary text-[13px] font-semibold text-primary-foreground shadow-sm">
            {initial}
          </div>
          <div className="flex min-w-0 flex-col">
            <span className="mb-1 max-w-[140px] truncate text-[13px] font-medium leading-none text-foreground">
              {displayName}
            </span>
            <span className="truncate text-[11px] leading-none text-muted-foreground">
              {displaySubtitle}
            </span>
          </div>
        </div>
        {hasMenu ? (
          <ChevronDown
            className={cn(
              "h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200 group-hover:text-foreground",
              isOpen && "rotate-180",
            )}
            strokeWidth={1.5}
          />
        ) : null}
      </button>

      {isOpen ? (
        <div
          role="listbox"
          aria-label="Workspaces"
          className="absolute left-0 top-[52px] z-50 flex w-full flex-col gap-0.5 rounded-lg border border-border bg-card py-1 shadow-xl"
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
}: {
  item: NavItemData;
  activeId: string;
  onSelect: (id: string) => void;
  level?: number;
}) {
  const isActive = activeId === item.id;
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
    if (hasChildren) {
      setIsOpen((prev) => !prev);
    } else {
      onSelect(item.id);
    }
  };

  return (
    <div className="flex w-full flex-col">
      <button
        type="button"
        onClick={handleClick}
        aria-current={isActive ? "page" : undefined}
        aria-expanded={hasChildren ? isOpen : undefined}
        className={cn(
          "group flex w-full cursor-pointer items-center justify-between gap-2 rounded-[6px] px-2.5 py-[7px] text-left transition-all duration-200 select-none",
          isActive
            ? "bg-black/[0.06] font-medium text-foreground dark:bg-white/[0.10]"
            : "text-muted-foreground hover:bg-black/[0.04] hover:text-foreground dark:hover:bg-white/[0.06]",
        )}
        style={{ paddingLeft: `${level * 12 + 10}px` }}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <item.icon
            className={cn(
              "h-[16px] w-[16px] shrink-0 transition-colors",
              isActive
                ? "text-foreground"
                : "text-muted-foreground group-hover:text-foreground",
            )}
            strokeWidth={1.5}
          />
          <span className="truncate text-[13px] tracking-wide">
            {item.title}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {item.shortcut ? (
            <kbd className="hidden h-5 items-center justify-center rounded-[4px] border border-border bg-background/60 px-1.5 font-mono text-[10px] font-medium text-muted-foreground shadow-xs group-hover:inline-flex">
              {item.shortcut}
            </kbd>
          ) : null}
          {item.badge !== undefined && item.badge !== null && item.badge !== "" ? (
            <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-black/[0.06] px-1.5 text-[10px] font-medium text-foreground dark:bg-white/[0.10]">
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
  headerExtra,
  footer,
  ariaLabel = "Sidebar navigation",
}: DashboardSidebarProps) {
  return (
    <div
      className={cn(
        "flex h-full w-[260px] flex-col border-r border-border bg-muted p-3 font-sans",
        className,
      )}
    >
      <div className="mb-3 flex items-center gap-1">
        <WorkspaceSwitcher
          workspaces={workspaces}
          activeWorkspaceId={activeWorkspaceId}
          onSelect={onWorkspaceSelect}
          onCreateWorkspace={onCreateWorkspace}
          fallback={workspaceFallback}
        />
        {headerExtra ? <div className="shrink-0">{headerExtra}</div> : null}
      </div>

      <nav
        aria-label={ariaLabel}
        className="mt-1 flex flex-1 flex-col gap-4 overflow-y-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {navGroups.map((group, idx) => (
          <div key={group.heading ?? `group-${idx}`} className="flex flex-col gap-0.5">
            {group.heading ? (
              <span className="mb-1 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/70">
                {group.heading}
              </span>
            ) : null}
            {group.items.map((item) => (
              <NavItem
                key={item.id}
                item={item}
                activeId={activeId}
                onSelect={onSelect}
              />
            ))}
          </div>
        ))}
      </nav>

      {bottomItems && bottomItems.length > 0 ? (
        <div className="mt-auto flex flex-col gap-0.5 border-t border-border pt-3">
          {bottomItems.map((item) => (
            <NavItem
              key={item.id}
              item={item}
              activeId={activeId}
              onSelect={onSelect}
            />
          ))}
        </div>
      ) : null}

      {footer ? (
        <div className="mt-2 border-t border-border pt-2">{footer}</div>
      ) : null}
    </div>
  );
}

export const SidebarNav = DashboardSidebar;

export default DashboardSidebar;
