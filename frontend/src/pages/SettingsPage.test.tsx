import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SettingsPage } from "./SettingsPage";

const mockUseReleases = vi.fn();

vi.mock("../features/auth/AuthContext", () => ({
  useAuth: () => ({
    user: { email: "alice@example.com", uid: "uid-123" },
    profile: {
      userId: "user-123",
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

vi.mock("../hooks/useReleases", () => ({
  useReleases: () => mockUseReleases(),
}));

vi.mock("../services/workspaceApi", () => ({
  listWorkspaces: vi.fn().mockResolvedValue([]),
}));

vi.mock("../services/studioApi", () => ({
  listConnections: vi.fn().mockResolvedValue([]),
}));

describe("SettingsPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseReleases.mockReturnValue({
      release: {
        availability: "not_published",
        version: null,
        releaseName: null,
        publishedAt: null,
        releaseNotes: null,
        htmlUrl: "https://github.com/example/releases",
        windows: null,
        macos: null,
      },
      loading: false,
      error: null,
      refresh: vi.fn(),
    });
  });

  it("renders all 6 settings sections and has no duplicate Sign Out button outside account dropdown", () => {
    render(
      <MemoryRouter>
        <SettingsPage />
      </MemoryRouter>,
    );

    expect(screen.getByRole("button", { name: /Profile Information/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Appearance/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Privacy & Security/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /AI Preferences/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Database Preferences/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Keyboard Shortcuts/i })).toBeInTheDocument();

    // No Sign Out button rendered outside the closed account menu
    expect(screen.queryByRole("button", { name: /Sign Out|Log out/i })).not.toBeInTheDocument();

    // No fake Windows download button when release is not published
    expect(screen.queryByRole("link", { name: /Download for Windows/i })).not.toBeInTheDocument();
    expect(screen.getByText(/No official Windows or macOS installer has been published yet/i)).toBeInTheDocument();

    // Switching tabs works
    fireEvent.click(screen.getByRole("button", { name: /AI Preferences/i }));
    expect(screen.getByLabelText(/Default AI provider for new workspaces/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Database Preferences/i }));
    expect(screen.getByLabelText(/Default database engine/i)).toBeInTheDocument();
  });

  it("shows verified Windows download link when an official release is published", () => {
    mockUseReleases.mockReturnValue({
      release: {
        availability: "available",
        version: "v1.2.0",
        releaseName: "QueryMind v1.2.0",
        publishedAt: "2026-12-20T00:00:00Z",
        releaseNotes: null,
        htmlUrl: "https://github.com/example/releases/v1.2.0",
        windows: {
          platform: "windows",
          fileName: "QueryMind-Setup-x64.exe",
          downloadUrl: "https://github.com/example/releases/download/v1.2.0/QueryMind-Setup-x64.exe",
          sizeBytes: 94371840,
          sizeFormatted: "90.0 MB",
          architecture: "x64 (64-bit)",
          sha256: null,
        },
        macos: null,
      },
      loading: false,
      error: null,
      refresh: vi.fn(),
    });

    render(
      <MemoryRouter>
        <SettingsPage />
      </MemoryRouter>,
    );

    const winLink = screen.getByRole("link", { name: /Download for Windows/i });
    expect(winLink).toHaveAttribute(
      "href",
      "https://github.com/example/releases/download/v1.2.0/QueryMind-Setup-x64.exe",
    );
    expect(screen.queryByRole("link", { name: /Download for macOS/i })).not.toBeInTheDocument();
  });
});
