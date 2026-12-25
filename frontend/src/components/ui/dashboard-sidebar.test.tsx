import { fireEvent, render, screen } from "@testing-library/react";
import { FolderKanban, Hash, LayoutDashboard, LogOut, Search, Settings } from "lucide-react";
import { describe, expect, it, vi } from "vitest";
import { DashboardSidebar, type NavGroupData, type WorkspaceOption } from "./dashboard-sidebar";

const workspaces: WorkspaceOption[] = [
  { id: "ws-1", name: "Default Workspace", subtitle: "QueryMind API" },
  { id: "ws-2", name: "Analytics Prod", subtitle: "BYOK" },
];

const navGroups: NavGroupData[] = [
  {
    items: [
      { id: "search", title: "Search", icon: Search, shortcut: "Ctrl+K" },
      { id: "all", title: "All Workspaces", icon: LayoutDashboard, badge: 2 },
    ],
  },
  {
    heading: "Workspaces",
    items: [
      {
        id: "studio",
        title: "Query Studio",
        icon: FolderKanban,
        children: [
          { id: "open-ws:ws-1", title: "Default Workspace", icon: Hash, badge: 3 },
          { id: "open-ws:ws-2", title: "Analytics Prod", icon: Hash },
        ],
      },
    ],
  },
];

describe("DashboardSidebar", () => {
  it("renders workspace switcher, switches workspace, triggers create, and closes on Escape", () => {
    const onWorkspaceSelect = vi.fn();
    const onCreateWorkspace = vi.fn();

    render(
      <DashboardSidebar
        workspaces={workspaces}
        activeWorkspaceId="ws-1"
        onWorkspaceSelect={onWorkspaceSelect}
        onCreateWorkspace={onCreateWorkspace}
        navGroups={navGroups}
        activeId="all"
        onSelect={vi.fn()}
      />,
    );

    const switcher = screen.getByRole("button", { name: /Default Workspace.*QueryMind API/i });
    expect(switcher).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(switcher);
    expect(switcher).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("listbox", { name: /Workspaces/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("option", { name: /Analytics Prod/i }));
    expect(onWorkspaceSelect).toHaveBeenCalledWith("ws-2");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();

    // Open again and trigger Create Workspace
    fireEvent.click(switcher);
    fireEvent.click(screen.getByRole("button", { name: /Create Workspace/i }));
    expect(onCreateWorkspace).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();

    // Open again and close on Escape
    fireEvent.click(switcher);
    expect(screen.getByRole("listbox")).toBeInTheDocument();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("renders groups, badges, shortcuts, active state, bottomItems, and footer", () => {
    const onSelect = vi.fn();

    render(
      <DashboardSidebar
        workspaces={workspaces}
        activeWorkspaceId="ws-1"
        navGroups={navGroups}
        bottomItems={[
          { id: "settings", title: "Settings", icon: Settings, shortcut: "Alt+," },
          { id: "logout", title: "Log out", icon: LogOut },
        ]}
        activeId="all"
        onSelect={onSelect}
        footer={<div data-testid="sidebar-footer">Account Footer</div>}
      />,
    );

    expect(screen.getByText("Ctrl+K")).toBeInTheDocument();
    expect(screen.getByText("2")).toBeInTheDocument();
    expect(screen.getByText("Workspaces")).toBeInTheDocument();
    expect(screen.getByTestId("sidebar-footer")).toBeInTheDocument();

    const activeBtn = screen.getByRole("button", { name: /All Workspaces/i });
    expect(activeBtn).toHaveAttribute("aria-current", "page");

    fireEvent.click(screen.getByRole("button", { name: /Settings/i }));
    expect(onSelect).toHaveBeenCalledWith("settings");

    fireEvent.click(screen.getByRole("button", { name: /Log out/i }));
    expect(onSelect).toHaveBeenCalledWith("logout");
  });

  it("expands and collapses nested child items and selects a child", () => {
    const onSelect = vi.fn();

    render(
      <DashboardSidebar
        workspaces={workspaces}
        activeWorkspaceId="ws-1"
        navGroups={navGroups}
        activeId="all"
        onSelect={onSelect}
      />,
    );

    const parentBtn = screen.getByRole("button", { name: /Query Studio/i });
    expect(parentBtn).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(parentBtn);
    expect(parentBtn).toHaveAttribute("aria-expanded", "true");

    fireEvent.click(screen.getByRole("button", { name: /Analytics Prod/i }));
    expect(onSelect).toHaveBeenCalledWith("open-ws:ws-2");

    fireEvent.click(parentBtn);
    expect(parentBtn).toHaveAttribute("aria-expanded", "false");
  });

  it("supports collapsed icon-only rail mode and right-edge toggle button", () => {
    const onToggleCollapse = vi.fn();
    const onSelect = vi.fn();

    render(
      <DashboardSidebar
        workspaces={workspaces}
        activeWorkspaceId="ws-1"
        navGroups={navGroups}
        activeId="all"
        onSelect={onSelect}
        collapsed
        onToggleCollapse={onToggleCollapse}
      />,
    );

    const expandBtn = screen.getByRole("button", { name: "Expand sidebar" });
    fireEvent.click(expandBtn);
    expect(onToggleCollapse).toHaveBeenCalledTimes(1);

    // Parent item with children triggers onSelect directly while collapsed
    const studioBtn = screen.getByRole("button", { name: "Query Studio" });
    fireEvent.click(studioBtn);
    expect(onSelect).toHaveBeenCalledWith("studio");

    // Section headings are replaced with separators in collapsed mode
    expect(screen.queryByText("Workspaces")).not.toBeInTheDocument();
  });
});
