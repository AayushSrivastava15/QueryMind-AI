import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { WorkspacesPage } from "./WorkspacesPage";
import * as workspaceApi from "../services/workspaceApi";

const mockUseAuth = vi.fn();

vi.mock("../features/auth/AuthContext", () => ({
  useAuth: () => mockUseAuth(),
}));

vi.mock("../services/workspaceApi", () => ({
  listWorkspaces: vi.fn(),
  createWorkspace: vi.fn(),
  updateWorkspace: vi.fn(),
  deleteWorkspace: vi.fn(),
}));

vi.mock("../services/studioApi", () => ({
  listConnections: vi.fn().mockResolvedValue([]),
}));

describe("WorkspacesPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseAuth.mockReturnValue({
      user: { email: "alice@example.com" },
      profile: {
        userId: "user-1",
        email: "alice@example.com",
        displayName: "Alice",
        role: "APPLICATION_USER",
        workspaces: [],
      },
      authError: null,
      getIdToken: vi.fn().mockResolvedValue("mock-id-token"),
      signOut: vi.fn().mockResolvedValue(undefined),
    });
  });

  it("loads and displays workspaces and allows creating a new workspace", async () => {
    vi.mocked(workspaceApi.listWorkspaces).mockResolvedValue([
      {
        id: "ws-1",
        name: "Default Workspace",
        aiModePreference: "QUERYMIND_API",
        createdAt: "2026-12-17T00:00:00Z",
        updatedAt: "2026-12-17T00:00:00Z",
      },
    ]);
    vi.mocked(workspaceApi.createWorkspace).mockResolvedValue({
      id: "ws-2",
      name: "Analytics Prod",
      aiModePreference: "BYOK",
      createdAt: "2026-12-17T01:00:00Z",
      updatedAt: "2026-12-17T01:00:00Z",
    });

    render(
      <MemoryRouter>
        <WorkspacesPage />
      </MemoryRouter>,
    );

    expect(screen.getByRole("status", { name: /Loading workspaces/i })).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Default Workspace" })).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole("button", { name: /New Workspace/i })[0]);
    fireEvent.change(screen.getByLabelText(/Workspace name/i), {
      target: { value: "Analytics Prod" },
    });
    fireEvent.pointerDown(screen.getByLabelText(/AI provider mode/i));
    fireEvent.click(screen.getByLabelText(/AI provider mode/i));
    const byokOption = await screen.findByRole("option", { name: /BYOK \(Bring Your Own Key\)/i });
    fireEvent.pointerDown(byokOption);
    fireEvent.pointerUp(byokOption);
    fireEvent.click(byokOption);
    fireEvent.click(screen.getByRole("button", { name: /Create Workspace/i }));

    await waitFor(() => {
      expect(workspaceApi.createWorkspace).toHaveBeenCalledWith("mock-id-token", {
        name: "Analytics Prod",
        aiModePreference: "BYOK",
      });
    });
    expect(await screen.findByRole("heading", { name: "Analytics Prod" })).toBeInTheDocument();
  });

  it("deletes a workspace after confirmation", async () => {
    vi.mocked(workspaceApi.listWorkspaces).mockResolvedValue([
      {
        id: "ws-1",
        name: "Temp Workspace",
        aiModePreference: "QUERYMIND_API",
        createdAt: "2026-12-17T00:00:00Z",
        updatedAt: "2026-12-17T00:00:00Z",
      },
    ]);
    vi.mocked(workspaceApi.deleteWorkspace).mockResolvedValue(undefined);

    render(
      <MemoryRouter>
        <WorkspacesPage />
      </MemoryRouter>,
    );

    expect(await screen.findByRole("heading", { name: "Temp Workspace" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Delete Temp Workspace/i }));
    fireEvent.click(screen.getByRole("button", { name: /^Delete Workspace$/i }));

    await waitFor(() => {
      expect(workspaceApi.deleteWorkspace).toHaveBeenCalledWith("mock-id-token", "ws-1");
    });
    expect(screen.queryByRole("heading", { name: "Temp Workspace" })).not.toBeInTheDocument();
  });

  it("filters workspaces from sidebar items and opens command palette from Search", async () => {
    vi.mocked(workspaceApi.listWorkspaces).mockResolvedValue([
      {
        id: "ws-1",
        name: "Alpha Workspace",
        aiModePreference: "QUERYMIND_API",
        createdAt: "2026-12-17T00:00:00Z",
        updatedAt: "2026-12-17T00:00:00Z",
      },
      {
        id: "ws-2",
        name: "Beta Workspace",
        aiModePreference: "BYOK",
        createdAt: "2026-12-17T01:00:00Z",
        updatedAt: "2026-12-17T01:00:00Z",
      },
    ]);

    render(
      <MemoryRouter>
        <WorkspacesPage />
      </MemoryRouter>,
    );

    expect(await screen.findByRole("heading", { name: "Alpha Workspace" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Beta Workspace" })).toBeInTheDocument();

    const sidebarNav = within(screen.getByRole("navigation", { name: /Workspace navigation/i }));

    fireEvent.click(sidebarNav.getByRole("button", { name: /^Managed API/i }));
    expect(screen.getByRole("heading", { name: "Alpha Workspace" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Beta Workspace" })).not.toBeInTheDocument();

    fireEvent.click(sidebarNav.getByRole("button", { name: /^BYOK\b/i }));
    expect(screen.queryByRole("heading", { name: "Alpha Workspace" })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Beta Workspace" })).toBeInTheDocument();

    fireEvent.click(sidebarNav.getByRole("button", { name: /^All Workspaces/i }));
    expect(screen.getByRole("heading", { name: "Alpha Workspace" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Beta Workspace" })).toBeInTheDocument();

    fireEvent.click(sidebarNav.getByRole("button", { name: /^Search/i }));
    expect(await screen.findByRole("dialog", { name: /Command palette/i })).toBeInTheDocument();
  });

  it("renders real Corbel monochrome analytics widgets and toggles donut view", async () => {
    const studioApi = await import("../services/studioApi");
    vi.mocked(workspaceApi.listWorkspaces).mockResolvedValue([
      {
        id: "ws-1",
        name: "Analytics DB",
        aiModePreference: "QUERYMIND_API",
        createdAt: "2026-12-17T00:00:00Z",
        updatedAt: "2026-12-17T00:00:00Z",
      },
      {
        id: "ws-2",
        name: "Billing BYOK",
        aiModePreference: "BYOK",
        createdAt: "2026-12-17T01:00:00Z",
        updatedAt: "2026-12-17T01:00:00Z",
      },
    ]);
    vi.mocked(studioApi.listConnections).mockImplementation(async (_token, workspaceId) => {
      if (workspaceId === "ws-1") {
        return [
          {
            id: "c-1",
            workspaceId: "ws-1",
            label: "Primary PG",
            engine: "POSTGRESQL",
            host: "db.local",
            port: 5432,
            databaseOrService: "analytics",
            oracleServiceMode: null,
            sslMode: "REQUIRE",
            defaultSchema: "public",
            username: "reader",
            configVersion: 1,
            targetFingerprint: "fp-1",
            createdAt: "2026-12-17T00:00:00Z",
            updatedAt: "2026-12-17T00:00:00Z",
          },
        ];
      }
      return [];
    });

    render(
      <MemoryRouter>
        <WorkspacesPage />
      </MemoryRouter>,
    );

    expect(await screen.findByRole("heading", { name: "Analytics DB" })).toBeInTheDocument();
    expect(await screen.findByRole("img", { name: "Workspace readiness 75 of 100" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Connections by workspace" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Database engines" })).toBeInTheDocument();
    expect(screen.queryByText(/Corbel Supply/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "AI Mode" }));
    expect(await screen.findByRole("region", { name: "AI provider modes" })).toBeInTheDocument();
  });
});
