import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FoundationHomePage } from "./FoundationHomePage";

describe("FoundationHomePage", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders backend health status on success", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          success: true,
          traceId: "trace-abc",
          timestamp: "2026-12-16T00:00:00Z",
          data: {
            status: "UP",
            service: "querymind-backend",
            version: "0.1.0-SNAPSHOT",
            environment: "development",
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    render(
      <MemoryRouter>
        <FoundationHomePage />
      </MemoryRouter>,
    );

    expect(screen.getByText(/Checking backend connectivity/i)).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText(/Backend status: UP/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/Trace ID: trace-abc/i)).toBeInTheDocument();
  });

  it("renders error banner when backend is unreachable", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(new TypeError("Failed to fetch"));

    render(
      <MemoryRouter>
        <FoundationHomePage />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(/NETWORK_ERROR/i);
    });
  });
});
