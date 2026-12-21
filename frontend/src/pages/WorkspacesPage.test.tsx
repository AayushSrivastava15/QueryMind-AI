import { fireEvent, render, screen, waitFor } from "@testing-library/react";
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
});
