import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ModelCataloguePage } from "./ModelCataloguePage";
import * as studioApi from "../services/studioApi";

vi.mock("../features/auth/AuthContext", () => ({
  useAuth: () => ({
    user: { email: "alice@example.com" },
    profile: {
      userId: "user-1",
      email: "alice@example.com",
      displayName: "Alice",
      role: "APPLICATION_USER",
      workspaces: [],
    },
    isLocalSession: false,
    getIdToken: vi.fn().mockResolvedValue("mock-token"),
    signOut: vi.fn().mockResolvedValue(undefined),
  }),
}));

vi.mock("../services/workspaceApi", () => ({
  listWorkspaces: vi.fn().mockResolvedValue([
    {
      id: "ws-1",
      name: "Default Workspace",
      aiModePreference: "BYOK",
      createdAt: "2026-12-17T00:00:00Z",
      updatedAt: "2026-12-17T00:00:00Z",
    },
  ]),
}));

vi.mock("../services/studioApi", () => ({
  listConnections: vi.fn().mockResolvedValue([]),
  listByokKeys: vi.fn().mockResolvedValue([]),
  discoverLocalAiRuntimes: vi.fn(),
  createByokKey: vi.fn(),
  activateByokKey: vi.fn(),
  revokeByokKey: vi.fn(),
}));

describe("ModelCataloguePage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders all 4 hardware categories without hardware detection forms", () => {
    render(
      <MemoryRouter>
        <ModelCataloguePage />
      </MemoryRouter>,
    );

    expect(screen.getByRole("heading", { name: "Model Catalogue" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Entry-Level Systems" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Mid-Range Systems" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "High-Performance Systems" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Workstation Systems" })).toBeInTheDocument();
    expect(screen.getByText(/does/i)).toBeInTheDocument();
  });

  it("filters All Models and compares models side by side", () => {
    render(
      <MemoryRouter>
        <ModelCataloguePage />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole("tab", { name: "All Models" }));
    fireEvent.change(screen.getByLabelText("Search models"), {
      target: { value: "qwen2.5-coder" },
    });
    expect(screen.getByRole("heading", { name: "Qwen2.5-Coder 7B" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Llama 3.1 8B" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: /Compare Models/i }));
    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(screen.getByText("SQL Generation")).toBeInTheDocument();
    expect(screen.getByText("Context Window")).toBeInTheDocument();
  });

  it("shows honest offline state when no runtime is detected and real models when online", async () => {
    vi.mocked(studioApi.discoverLocalAiRuntimes).mockResolvedValue([
      { id: "ollama", name: "Ollama", baseUrl: "http://127.0.0.1:11434/v1", running: false, models: [] },
      { id: "lmstudio", name: "LM Studio", baseUrl: "http://127.0.0.1:1234/v1", running: false, models: [] },
    ]);

    const { unmount } = render(
      <MemoryRouter initialEntries={["/models?tab=installed"]}>
        <ModelCataloguePage />
      </MemoryRouter>,
    );

    expect(await screen.findByText("No local AI runtime detected")).toBeInTheDocument();
    unmount();

    vi.mocked(studioApi.discoverLocalAiRuntimes).mockResolvedValue([
      {
        id: "ollama",
        name: "Ollama",
        baseUrl: "http://127.0.0.1:11434/v1",
        running: true,
        models: ["qwen2.5-coder:7b"],
      },
      { id: "lmstudio", name: "LM Studio", baseUrl: "http://127.0.0.1:1234/v1", running: false, models: [] },
    ]);

    render(
      <MemoryRouter initialEntries={["/models?tab=installed"]}>
        <ModelCataloguePage />
      </MemoryRouter>,
    );

    expect(await screen.findByText("qwen2.5-coder")).toBeInTheDocument();
    expect(screen.getByText("7b")).toBeInTheDocument();
  });
});
