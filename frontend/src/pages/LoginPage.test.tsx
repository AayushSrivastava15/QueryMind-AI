import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LoginPage } from "./LoginPage";

const mockUseAuth = vi.fn();

vi.mock("../features/auth/AuthContext", () => ({
  useAuth: () => mockUseAuth(),
}));

describe("LoginPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows configuration warning when Firebase env vars are missing", () => {
    mockUseAuth.mockReturnValue({
      user: null,
      loading: false,
      isConfigured: false,
      authError: null,
      signInWithEmail: vi.fn(),
      signUpWithEmail: vi.fn(),
      signInWithGoogle: vi.fn(),
    });

    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>,
    );

    expect(screen.getByText(/Firebase Web configuration is missing/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Sign In$/i })).toBeDisabled();
  });

  it("validates email and password and submits sign-in when configured", async () => {
    const signInWithEmail = vi.fn().mockResolvedValue(undefined);
    mockUseAuth.mockReturnValue({
      user: null,
      loading: false,
      isConfigured: true,
      authError: null,
      signInWithEmail,
      signUpWithEmail: vi.fn(),
      signInWithGoogle: vi.fn(),
    });

    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole("button", { name: /^Sign In$/i }));
    expect(await screen.findByText(/Please enter a valid email address/i)).toBeInTheDocument();
    expect(signInWithEmail).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/Email address/i), {
      target: { value: "alice@example.com" },
    });
    fireEvent.change(screen.getByLabelText(/^Password$/i), {
      target: { value: "secret123" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^Sign In$/i }));

    await waitFor(() => {
      expect(signInWithEmail).toHaveBeenCalledWith("alice@example.com", "secret123");
    });
  });

  it("toggles password visibility and shows verifying overlay while submitting", async () => {
    let resolveSignIn!: () => void;
    const signInWithEmail = vi.fn(
      () => new Promise<void>((resolve) => {
        resolveSignIn = resolve;
      }),
    );
    mockUseAuth.mockReturnValue({
      user: null,
      loading: false,
      isConfigured: true,
      authError: null,
      signInWithEmail,
      signUpWithEmail: vi.fn(),
      signInWithGoogle: vi.fn(),
    });

    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>,
    );

    const passwordInput = screen.getByLabelText(/^Password$/i) as HTMLInputElement;
    expect(passwordInput.type).toBe("password");
    fireEvent.click(screen.getByRole("button", { name: /Show password/i }));
    expect(passwordInput.type).toBe("text");

    fireEvent.change(screen.getByLabelText(/Email address/i), {
      target: { value: "alice@example.com" },
    });
    fireEvent.change(passwordInput, {
      target: { value: "secret123" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^Sign In$/i }));

    expect(await screen.findByText(/Verifying credentials/i)).toBeInTheDocument();
    resolveSignIn();
  });
});
