import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthProvider } from "../features/auth/AuthContext";
import * as releaseService from "../services/releaseService";
import { LandingPage } from "./LandingPage";

describe("LandingPage", () => {
  beforeEach(() => {
    vi.spyOn(releaseService, "fetchLatestRelease").mockResolvedValue({
      availability: "available",
      version: "v0.1.0",
      releaseName: "QueryMind AI v0.1.0",
      publishedAt: "2026-12-23T00:00:00Z",
      releaseNotes: "Initial desktop release.",
      htmlUrl: "https://github.com/AayushSrivastava15/QueryMind-AI/releases/tag/v0.1.0",
      windows: {
        platform: "windows",
        fileName: "QueryMind-AI-Setup-0.1.0.exe",
        downloadUrl:
          "https://github.com/AayushSrivastava15/QueryMind-AI/releases/download/v0.1.0/QueryMind-AI-Setup-0.1.0.exe",
        sizeBytes: 88_080_384,
        sizeFormatted: "84.0 MB",
        architecture: "x64 (64-bit)",
        sha256: null,
      },
      macos: {
        platform: "macos",
        fileName: "QueryMind-AI-0.1.0-arm64.dmg",
        downloadUrl:
          "https://github.com/AayushSrivastava15/QueryMind-AI/releases/download/v0.1.0/QueryMind-AI-0.1.0-arm64.dmg",
        sizeBytes: 94_371_840,
        sizeFormatted: "90.0 MB",
        architecture: "arm64 (Apple Silicon)",
        sha256: null,
      },
    });
  });

  it("renders all primary Royal Black & Purple enterprise sections and platform cards", async () => {
    render(
      <MemoryRouter>
        <AuthProvider>
          <LandingPage />
        </AuthProvider>
      </MemoryRouter>,
    );

    expect(screen.getByText(/INTELLIGENCE FOR YOUR DATA/i)).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        name: /Your Database\.\s*Your Language\.\s*Your Intelligence\./i,
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Available on Windows, macOS and Web\./i)).toBeInTheDocument();
    expect(screen.getByText(/QueryMind Desktop for Windows/i)).toBeInTheDocument();
    expect(screen.getByText(/QueryMind Desktop for macOS/i)).toBeInTheDocument();
    expect(screen.getByText(/QueryMind Web Application/i)).toBeInTheDocument();
    expect(screen.getByText(/One intelligent interface\. Multiple databases\./i)).toBeInTheDocument();
    expect(screen.getByText(/Stop translating business questions into SQL\./i)).toBeInTheDocument();
    expect(screen.getByText(/From question to query in seconds\./i)).toBeInTheDocument();
    expect(screen.getByText(/Intelligence with control\./i)).toBeInTheDocument();
    expect(screen.getByText(/Built for the people who work with data\./i)).toBeInTheDocument();
    expect(screen.getByText(/Your Data Has More to Say\./i)).toBeInTheDocument();
    expect(screen.getByText(/Simulated Demo · Sample Data Only/i)).toBeInTheDocument();

    expect((await screen.findAllByText(/84\.0 MB/i)).length).toBeGreaterThanOrEqual(1);
  });

  it("updates the interactive SQL demo when selecting an example and generating SQL", async () => {
    render(
      <MemoryRouter>
        <AuthProvider>
          <LandingPage />
        </AuthProvider>
      </MemoryRouter>,
    );

    const exampleBtn = screen.getByRole("button", {
      name: /Monthly revenue by region/i,
    });
    fireEvent.click(exampleBtn);

    const input = screen.getByLabelText(/Natural Language Question/i) as HTMLTextAreaElement;
    expect(input.value).toMatch(/Summarize completed revenue by sales region/i);

    fireEvent.click(screen.getByRole("button", { name: /Generate SQL/i }));

    await waitFor(() => {
      expect(screen.getByText(/North America/i)).toBeInTheDocument();
    });
  });
});
