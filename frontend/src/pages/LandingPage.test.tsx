import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { AuthProvider } from "../features/auth/AuthContext";
import { LandingPage } from "./LandingPage";

describe("LandingPage", () => {
  it("renders all primary marketing sections", () => {
    render(
      <MemoryRouter>
        <AuthProvider>
          <LandingPage />
        </AuthProvider>
      </MemoryRouter>,
    );

    expect(screen.getByRole("heading", { name: /Your Database\.\s*Your Language\./i })).toBeInTheDocument();
    expect(screen.getByText(/One intelligent interface\. Multiple databases\./i)).toBeInTheDocument();
    expect(screen.getByText(/Stop translating business questions into SQL\./i)).toBeInTheDocument();
    expect(screen.getByText(/From question to query in seconds\./i)).toBeInTheDocument();
    expect(screen.getByText(/Intelligence with control\./i)).toBeInTheDocument();
    expect(screen.getByText(/Built for the people who work with data\./i)).toBeInTheDocument();
    expect(screen.getByText(/Your data has answers\./i)).toBeInTheDocument();
    expect(screen.getByText(/Simulated Demo · Sample Data Only/i)).toBeInTheDocument();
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
