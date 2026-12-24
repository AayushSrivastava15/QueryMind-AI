import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { AuthProvider } from "../features/auth/AuthContext";
import { LandingPage } from "./LandingPage";

describe("LandingPage", () => {
  it("renders all primary orbital landing sections and navigation", () => {
    render(
      <MemoryRouter>
        <AuthProvider>
          <LandingPage />
        </AuthProvider>
      </MemoryRouter>,
    );

    expect(screen.getByText(/The Intelligent Database Workspace/i)).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /Query\. Analyze\. Execute\./i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /One workspace\. Complete control\./i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /From question to query\./i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /Security is not an afterthought\./i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /Run where your data lives\./i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /Dialect-aware by design\./i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /Your database workspace\. Everywhere\./i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /Flexible access across deployments\./i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /Your database\. Your intelligence\. Your control\./i }),
    ).toBeInTheDocument();
  });

  it("switches SQL dialect and inspector tabs in the workspace preview", () => {
    render(
      <MemoryRouter>
        <AuthProvider>
          <LandingPage />
        </AuthProvider>
      </MemoryRouter>,
    );

    expect(screen.getByText(/Generated SQL \(Oracle\)/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Oracle \(Prod\)/i }));
    expect(screen.getByText(/PostgreSQL \(Analytics\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Generated SQL \(PostgreSQL\)/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: /Validation \(AST\)/i }));
    expect(screen.getByText(/Statement: SELECT/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: /Activity \(SSE\)/i }));
    expect(screen.getAllByText(/sql\.generated/i).length).toBeGreaterThanOrEqual(1);
  });
});
