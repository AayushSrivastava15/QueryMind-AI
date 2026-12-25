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

  it("opens directly in Create Account mode on /register and switches smoothly to Sign In", async () => {
    mockUseAuth.mockReturnValue({
      user: null,
      loading: false,
      isConfigured: true,
      authError: null,
      signInWithEmail: vi.fn(),
      signUpWithEmail: vi.fn(),
      signInWithGoogle: vi.fn(),
    });

    render(
      <MemoryRouter initialEntries={["/register"]}>
        <LoginPage initialMode="signup" />
      </MemoryRouter>,
    );

    expect(
      screen.getByRole("heading", { name: /Create your QueryMind account/i }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: /^Sign In$/i }));
    expect(
      await screen.findByRole("heading", { name: /Sign in to QueryMind AI/i }),
    ).toBeInTheDocument();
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

    expect(screen.getByRole("main")).toBeInTheDocument();
    expect(screen.getByLabelText(/Email address/i)).toHaveAttribute("name", "email");
    expect(screen.getByLabelText(/^Password$/i)).toHaveAttribute("name", "password");

    fireEvent.click(screen.getByRole("button", { name: /^Sign In$/i }));
    expect(await screen.findByText(/Please enter a valid email address/i)).toBeInTheDocument();
    expect(signInWithEmail).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/Email address/i), {
      target: { value: "alice@example.com" },
    });
    fireEvent.change(screen.getByLabelText(/^Password$/i), {
      target: { value: "secret123" },
    });
    expect(screen.getByRole("main")).toBeInTheDocument();
    expect(screen.getByLabelText(/Email address/i)).toHaveAttribute("name", "email");
    expect(screen.getByLabelText(/^Password$/i)).toHaveAttribute("name", "password");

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
    expect(screen.getByRole("main")).toBeInTheDocument();
    expect(screen.getByLabelText(/Email address/i)).toHaveAttribute("name", "email");
    expect(screen.getByLabelText(/^Password$/i)).toHaveAttribute("name", "password");

    fireEvent.click(screen.getByRole("button", { name: /^Sign In$/i }));

    expect(await screen.findByText(/Verifying credentials/i)).toBeInTheDocument();
    resolveSignIn();
  });

  it("redirects Google sign-in to system default browser on Windows Desktop and shows waiting & success messages", async () => {
    const listenerBox: {
      fn: ((payload: {
        status: "success" | "cancelled" | "error";
        googleIdToken?: string | null;
        email?: string | null;
      }) => void) | null;
    } = { fn: null };

    const startExternalAuth = vi.fn().mockResolvedValue({
      authUrl: "http://localhost:59999/login?desktop_browser_auth=1&nonce=abc",
    });
    const signInWithGoogleCredential = vi.fn().mockResolvedValue(undefined);

    window.querymindDesktop = {
      isDesktop: true,
      apiBaseUrl: "http://127.0.0.1:59998/api/v1",
      sessionToken: "desktop-session",
      platform: "win32",
      startExternalAuth,
      cancelExternalAuth: vi.fn().mockResolvedValue({ ok: true }),
      onExternalAuthResult: (cb) => {
        listenerBox.fn = cb;
        return () => {
          listenerBox.fn = null;
        };
      },
    };

    try {
      mockUseAuth.mockReturnValue({
        user: null,
        loading: false,
        isConfigured: true,
        isDesktopLocalAvailable: true,
        authError: null,
        signInWithEmail: vi.fn(),
        signUpWithEmail: vi.fn(),
        signInWithGoogle: vi.fn(),
        signInWithGoogleCredential,
      });

      render(
        <MemoryRouter>
          <LoginPage />
        </MemoryRouter>,
      );

      fireEvent.click(screen.getByRole("button", { name: /Continue with Google \(Browser\)/i }));

      expect(await screen.findByText(/Complete sign-in in your browser/i)).toBeInTheDocument();
      expect(startExternalAuth).toHaveBeenCalledWith("signin");

      listenerBox.fn?.({
        status: "success",
        googleIdToken: "mock-google-id-token",
        email: "alice@company.com",
      });

      await waitFor(() => {
        expect(signInWithGoogleCredential).toHaveBeenCalledWith("mock-google-id-token", null);
      });
      expect(await screen.findByText(/Sign-in successful!/i)).toBeInTheDocument();
      expect(screen.getByText(/alice@company\.com/i)).toBeInTheDocument();
    } finally {
      delete window.querymindDesktop;
    }
  });

  it("renders system browser callback view and posts OAuth credentials back to Desktop", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 }));
    const authenticateGoogleForDesktopCallback = vi.fn().mockResolvedValue({
      googleIdToken: "id-tok-123",
      googleAccessToken: "acc-tok-456",
      email: "dev@querymind.ai",
      displayName: "Dev User",
    });

    mockUseAuth.mockReturnValue({
      user: null,
      loading: false,
      isConfigured: true,
      authError: null,
      signInWithEmail: vi.fn(),
      signUpWithEmail: vi.fn(),
      signInWithGoogle: vi.fn(),
      authenticateGoogleForDesktopCallback,
    });

    render(
      <MemoryRouter initialEntries={["/login?desktop_browser_auth=1&nonce=nonce-xyz"]}>
        <LoginPage />
      </MemoryRouter>,
    );

    expect(screen.getByText(/Connect QueryMind AI Desktop/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Continue with Google/i }));

    expect(await screen.findByText(/Sign-In Successful/i)).toBeInTheDocument();
    expect(screen.getByText(/dev@querymind\.ai/i)).toBeInTheDocument();
    expect(fetchSpy).toHaveBeenCalledWith(
      "/__qm_desktop_auth_callback",
      expect.objectContaining({ method: "POST" }),
    );
    fetchSpy.mockRestore();
  });
});
