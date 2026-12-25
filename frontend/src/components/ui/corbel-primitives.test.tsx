import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  CorbelBarChart,
  CorbelDonut,
  CorbelGauge,
  CorbelKpiTile,
  CorbelSegmented,
} from "./corbel-primitives";

describe("corbel-primitives", () => {
  it("CorbelSegmented switches tabs on click and arrow keys", () => {
    const onChange = vi.fn();
    render(
      <CorbelSegmented
        tabs
        label="Mode filter"
        items={[
          { id: "ALL", label: "All", count: 3 },
          { id: "MANAGED", label: "Managed", count: 2 },
          { id: "BYOK", label: "BYOK", count: 1 },
        ]}
        value="ALL"
        onChange={onChange}
      />,
    );

    const allTab = screen.getByRole("tab", { name: /All 3/i });
    const managedTab = screen.getByRole("tab", { name: /Managed 2/i });
    expect(allTab).toHaveAttribute("aria-selected", "true");

    fireEvent.click(managedTab);
    expect(onChange).toHaveBeenCalledWith("MANAGED");

    fireEvent.keyDown(allTab, { key: "ArrowRight" });
    expect(onChange).toHaveBeenCalledWith("MANAGED");

    fireEvent.keyDown(allTab, { key: "ArrowLeft" });
    expect(onChange).toHaveBeenCalledWith("BYOK");
  });

  it("CorbelKpiTile renders label, info tip, subtitle, and triggers footer click", () => {
    const onFooterClick = vi.fn();
    render(
      <CorbelKpiTile
        variant="hero"
        label="Workspaces"
        infoTip="Total isolated workspaces"
        value={4}
        subtitle="3 managed · 1 BYOK"
        footerLabel="Add new workspace"
        onFooterClick={onFooterClick}
      />,
    );

    expect(screen.getByRole("heading", { name: /Workspaces/i })).toBeInTheDocument();
    expect(screen.getByRole("note", { name: "Total isolated workspaces" })).toBeInTheDocument();
    expect(screen.getByText("3 managed · 1 BYOK")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Add new workspace/i }));
    expect(onFooterClick).toHaveBeenCalledTimes(1);
  });

  it("CorbelGauge renders accessible score label, note, and action button", () => {
    const onAction = vi.fn();
    render(
      <CorbelGauge
        score={82}
        title="Workspace readiness"
        infoTip="Readiness score"
        headline="Almost all workspaces connected"
        description="1 of 2 workspaces connected."
        actionLabel="Open active Studio"
        onAction={onAction}
      />,
    );

    expect(screen.getByRole("img", { name: "Workspace readiness 82 of 100" })).toBeInTheDocument();
    expect(screen.getByText("Almost all workspaces connected")).toBeInTheDocument();
    expect(screen.getByText("1 of 2 workspaces connected.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Open active Studio/i }));
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it("CorbelBarChart renders bars, calls onSelectItem on click, and handles empty state", () => {
    const onSelectItem = vi.fn();
    const { rerender } = render(
      <CorbelBarChart
        title="Connections by workspace"
        infoTip="Connections count"
        subtitle="3 total"
        items={[
          { id: "ws-1", label: "Alpha", value: 2, detail: "2 PG · 0 Oracle" },
          { id: "ws-2", label: "Beta", value: 1, detail: "0 PG · 1 Oracle" },
        ]}
        onSelectItem={onSelectItem}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Alpha: 2/i }));
    expect(onSelectItem).toHaveBeenCalledWith("ws-1");

    rerender(
      <CorbelBarChart
        title="Connections by workspace"
        infoTip="Connections count"
        subtitle="0 total"
        items={[]}
        emptyText="No workspaces available."
      />,
    );

    expect(screen.getByText("No workspaces available.")).toBeInTheDocument();
  });

  it("CorbelDonut renders slices, toggles legend focus, and handles empty state", () => {
    const { rerender } = render(
      <CorbelDonut
        title="Database engines"
        infoTip="Engine breakdown"
        totalLabel="Configured connections"
        parts={[
          { id: "pg", label: "PostgreSQL", value: 3, shade: "var(--qm-accent)" },
          { id: "ora", label: "Oracle", value: 1, shade: "var(--qm-text-muted)" },
        ]}
      />,
    );

    const oracleBtn = screen.getByRole("button", { name: /Oracle: 1 \(25%\)/i });
    expect(oracleBtn).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(oracleBtn);
    expect(oracleBtn).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(oracleBtn);
    expect(oracleBtn).toHaveAttribute("aria-pressed", "false");

    rerender(
      <CorbelDonut
        title="Database engines"
        infoTip="Engine breakdown"
        totalLabel="Configured connections"
        parts={[{ id: "pg", label: "PostgreSQL", value: 0, shade: "var(--qm-accent)" }]}
        emptyText="No connections yet."
      />,
    );

    expect(screen.getByText("No connections yet.")).toBeInTheDocument();
  });
});
