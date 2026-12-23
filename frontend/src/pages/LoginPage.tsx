import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useSearchParams } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Database,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { QueryMindLogo } from "../components/brand/QueryMindLogo";
import { Button } from "../components/ui/button";
import { GridBackground } from "../components/ui/GridBackground";
import { getDesktopBridge } from "../config/env";
import { useAuth } from "../features/auth/AuthContext";

const AUTH_STEPS = [
  {
    icon: ShieldCheck,
    title: "Fail-Closed Identity",
    detail: "Firebase ID tokens verified with revocation checks",
  },
  {
    icon: Database,
    title: "Isolated Workspaces",
    detail: "Strict per-owner tenant boundaries for Oracle & PostgreSQL",
  },
  {
    icon: Sparkles,
    title: "Deterministic SQL Gate",
    detail: "AST validation and explicit approval before execution",
  },
] as const;

function GoogleIcon() {
  return (
    <svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 24 24">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

/**
 * Dedicated browser handoff screen rendered in the user's system default browser
 * (`http://localhost:<uiPort>/login?desktop_browser_auth=1&nonce=...`) when launched from Windows/macOS Desktop.
 */
function DesktopBrowserAuthHandoff({ nonce }: { nonce: string }) {
  const { authenticateGoogleForDesktopCallback } = useAuth();
  const [phase, setPhase] = useState<"ready" | "authenticating" | "succeeded" | "cancelled" | "error">("ready");
  const [signedInIdentity, setSignedInIdentity] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const startBrowserGoogleFlow = useCallback(async () => {
    if (! authenticateGoogleForDesktopCallback) {
      setPhase("error");
      setErrorMessage("Authentication provider is unavailable.");
      return;
    }
    setPhase("authenticating");
    setErrorMessage(null);
    try {
      const tokens = await authenticateGoogleForDesktopCallback();
      const res = await fetch("/__qm_desktop_auth_callback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nonce,
          status: "success",
          googleIdToken: tokens.googleIdToken,
          googleAccessToken: tokens.googleAccessToken,
          email: tokens.email,
          displayName: tokens.displayName,
        }),
      });
      if (!res.ok) {
        const errJson = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(
          errJson?.error || "Desktop sign-in session expired. Start sign-in again from QueryMind Desktop.",
        );
      }
      setSignedInIdentity(tokens.email || tokens.displayName || "your Google account");
      setPhase("succeeded");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Google sign-in could not be completed.";
      setErrorMessage(msg);
      setPhase("error");
    }
  }, [authenticateGoogleForDesktopCallback, nonce]);

  const handleCancel = async () => {
    try {
      await fetch("/__qm_desktop_auth_callback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nonce, status: "cancelled" }),
      });
    } catch {
      // ignore network error if desktop app closed
    }
    setPhase("cancelled");
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#050507] px-4 text-[#F5F3FF]">
      <GridBackground />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 left-1/2 h-[380px] w-[620px] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(139,92,246,0.22),transparent_72%)] blur-3xl"
      />

      <div className="relative z-10 w-full max-w-md rounded-2xl border border-[#252230] bg-[#111019] p-7 shadow-[0_24px_80px_rgba(0,0,0,0.75)]">
        <div className="flex items-center justify-between border-b border-[#252230] pb-4">
          <QueryMindLogo />
          <span className="rounded-full border border-[#8B5CF6]/40 bg-[#8B5CF6]/15 px-2.5 py-0.5 font-[var(--font-mono)] text-[11px] text-[#E9A5FF]">
            Desktop Sign-In
          </span>
        </div>

        {phase === "succeeded" ? (
          <div className="mt-6 space-y-4 text-center" role="status" aria-live="polite">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-400/35 bg-emerald-400/15 text-emerald-300">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <div>
              <h1 className="text-lg font-semibold text-[#F5F3FF]">
                Sign-In Successful
              </h1>
              <p className="mt-1.5 text-sm text-[#A1A1AA]">
                Signed in as <strong className="text-[#F5F3FF]">{signedInIdentity}</strong>.
              </p>
              <p className="mt-2 text-xs leading-relaxed text-[#A1A1AA]">
                QueryMind AI Desktop has been brought to the foreground and is loading your
                workspaces. You can safely close this browser tab now.
              </p>
            </div>
          </div>
        ) : phase === "cancelled" ? (
          <div className="mt-6 space-y-4 text-center">
            <h1 className="text-lg font-semibold text-[#F5F3FF]">Sign-In Cancelled</h1>
            <p className="text-xs leading-relaxed text-[#A1A1AA]">
              You cancelled Desktop sign-in. Return to the QueryMind AI Desktop app anytime to sign
              in or continue in Local Mode.
            </p>
          </div>
        ) : (
          <div className="mt-6 space-y-5">
            <div>
              <h1 className="text-lg font-semibold text-[#F5F3FF]">
                Connect QueryMind AI Desktop
              </h1>
              <p className="mt-1.5 text-xs leading-relaxed text-[#A1A1AA]">
                Continue with Google in your default browser to authenticate your QueryMind AI
                Desktop session securely.
              </p>
            </div>

            {errorMessage ? (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-200"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                <span>{errorMessage}</span>
              </div>
            ) : null}

            <button
              type="button"
              disabled={phase === "authenticating"}
              onClick={() => void startBrowserGoogleFlow()}
              className="inline-flex h-11 w-full items-center justify-center gap-2.5 rounded-xl bg-white px-4 text-sm font-semibold text-[#0B0F16] shadow-sm transition-opacity hover:opacity-95 disabled:opacity-60 cursor-pointer"
            >
              {phase === "authenticating" ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin text-[#5B21B6]" />
                  <span>Completing Google Sign-In…</span>
                </>
              ) : (
                <>
                  <GoogleIcon />
                  <span>Continue with Google</span>
                </>
              )}
            </button>

            <button
              type="button"
              disabled={phase === "authenticating"}
              onClick={() => void handleCancel()}
              className="inline-flex h-10 w-full items-center justify-center rounded-xl border border-[#252230] bg-[#0B0A10] text-xs font-medium text-[#A1A1AA] transition-colors hover:border-[#8B5CF6]/45 hover:text-[#F5F3FF] cursor-pointer"
            >
              Cancel &amp; Return to Desktop App
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function LoginPage() {
  const {
    user,
    isLocalSession,
    loading,
    isConfigured,
    isDesktopLocalAvailable,
    authError,
    continueInLocalMode,
    signInWithEmail,
    signUpWithEmail,
    signInWithGoogle,
    signInWithGoogleCredential,
  } = useAuth();
  const prefersReducedMotion = useReducedMotion();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const desktopBridge = getDesktopBridge();
  const isDesktopApp = Boolean(desktopBridge?.isDesktop);

  const callbackNonce = searchParams.get("nonce");
  const isDesktopBrowserCallback =
    !isDesktopApp && searchParams.get("desktop_browser_auth") === "1" && Boolean(callbackNonce);

  const redirectTo =
    (location.state as { from?: string } | null)?.from || "/workspaces";

  const [mode, setMode] = useState<"signin" | "signup">(() =>
    searchParams.get("mode") === "signup" ? "signup" : "signin",
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [authStage, setAuthStage] = useState<"idle" | "verifying" | "syncing" | "success">("idle");
  const [browserAuthState, setBrowserAuthState] = useState<"idle" | "waiting" | "completing" | "succeeded">("idle");
  const [browserAuthUrl, setBrowserAuthUrl] = useState<string | null>(null);
  const [welcomeIdentity, setWelcomeIdentity] = useState<string | null>(null);
  const [infoNotice, setInfoNotice] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [holdSuccessBanner, setHoldSuccessBanner] = useState(false);

  // Listen for system-browser OAuth completion inside the Electron Desktop app
  useEffect(() => {
    if (!desktopBridge?.onExternalAuthResult) return;
    const unsubscribe = desktopBridge.onExternalAuthResult((payload) => {
      if (payload.status === "cancelled") {
        setBrowserAuthState("idle");
        setSubmitting(false);
        setAuthStage("idle");
        setInfoNotice("Browser sign-in was cancelled. You can try again or use Local Mode.");
        return;
      }

      if (payload.status === "error") {
        setBrowserAuthState("idle");
        setSubmitting(false);
        setAuthStage("idle");
        setLocalError(payload.message || "Browser sign-in failed.");
        return;
      }

      if (payload.status === "success" && signInWithGoogleCredential) {
        setLocalError(null);
        setInfoNotice(null);
        setWelcomeIdentity(payload.email || payload.displayName || "your Google account");
        setBrowserAuthState("completing");
        setHoldSuccessBanner(true);

        void signInWithGoogleCredential(
          payload.googleIdToken ?? null,
          payload.googleAccessToken ?? null,
        )
          .then(() => {
            setBrowserAuthState("succeeded");
            window.setTimeout(() => {
              setHoldSuccessBanner(false);
            }, 850);
          })
          .catch((err) => {
            setHoldSuccessBanner(false);
            setBrowserAuthState("idle");
            setLocalError(
              err instanceof Error ? err.message : "Could not finalize Desktop sign-in.",
            );
          });
      }
    });
    return unsubscribe;
  }, [desktopBridge, signInWithGoogleCredential]);

  if (isDesktopBrowserCallback && callbackNonce) {
    return <DesktopBrowserAuthHandoff nonce={callbackNonce} />;
  }

  if (!loading && !holdSuccessBanner && (user || isLocalSession)) {
    return <Navigate to={redirectTo} replace />;
  }

  const isAuthenticating =
    submitting ||
    browserAuthState !== "idle" ||
    holdSuccessBanner ||
    (loading && Boolean(user));

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLocalError(null);
    setInfoNotice(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setLocalError("Please enter a valid email address.");
      return;
    }
    if (password.length < 6) {
      setLocalError("Password must be at least 6 characters.");
      return;
    }

    setSubmitting(true);
    setAuthStage("verifying");
    try {
      setHoldSuccessBanner(true);
      if (mode === "signin") {
        await signInWithEmail(trimmedEmail, password);
      } else {
        await signUpWithEmail(trimmedEmail, password);
      }
      setWelcomeIdentity(trimmedEmail);
      setAuthStage("success");
      window.setTimeout(() => {
        setHoldSuccessBanner(false);
      }, 650);
    } catch (err) {
      setHoldSuccessBanner(false);
      setAuthStage("idle");
      setLocalError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGoogleSignIn() {
    setLocalError(null);
    setInfoNotice(null);

    // On Windows/macOS Desktop (.exe / .dmg), launch the user's system default browser
    if (desktopBridge?.startExternalAuth) {
      try {
        setBrowserAuthState("waiting");
        const { authUrl } = await desktopBridge.startExternalAuth(mode);
        setBrowserAuthUrl(authUrl);
      } catch (err) {
        setBrowserAuthState("idle");
        setLocalError(
          err instanceof Error
            ? err.message
            : "Unable to launch your default web browser for sign-in.",
        );
      }
      return;
    }

    setSubmitting(true);
    setAuthStage("verifying");
    try {
      setHoldSuccessBanner(true);
      await signInWithGoogle();
      setAuthStage("success");
      window.setTimeout(() => {
        setHoldSuccessBanner(false);
      }, 550);
    } catch (err) {
      setHoldSuccessBanner(false);
      setAuthStage("idle");
      setLocalError(err instanceof Error ? err.message : "Google sign-in failed.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCancelBrowserWait() {
    await desktopBridge?.cancelExternalAuth?.().catch(() => undefined);
    setBrowserAuthState("idle");
    setBrowserAuthUrl(null);
    setInfoNotice("Browser sign-in cancelled.");
  }

  const displayedError = localError || authError;

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#050507] text-[#F5F3FF]">
      <GridBackground />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 left-1/2 h-[420px] w-[720px] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(139,92,246,0.18),transparent_70%)] blur-3xl"
      />

      <div className="relative z-10 mx-auto flex min-h-screen max-w-6xl flex-col px-4 py-6 sm:px-6 lg:px-8">
        <header className="flex items-center justify-between">
          {!isDesktopApp ? (
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#252230] bg-[#111019]/90 px-3 py-1.5 text-xs font-medium text-[#A1A1AA] transition-colors hover:border-[#8B5CF6]/50 hover:text-[#F5F3FF]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to home
            </Link>
          ) : (
            <div />
          )}
          <div className="lg:hidden">
            <QueryMindLogo />
          </div>
        </header>

        <div className="my-auto grid items-center gap-10 py-8 lg:grid-cols-12 lg:gap-14">
          {/* Left brand & trust panel */}
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, x: -12 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.35, ease: "easeOut" }}
            className="hidden lg:col-span-6 lg:flex lg:flex-col lg:gap-8"
          >
            <div className="w-fit">
              <QueryMindLogo />
            </div>

            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#8B5CF6]/35 bg-[#8B5CF6]/12 px-3 py-1 text-xs font-medium text-[#E9A5FF]">
                <ShieldCheck className="h-3.5 w-3.5" />
                Zero-Trust Workspace Access
              </span>
              <h2 className="mt-4 font-[var(--font-display)] text-3xl font-bold tracking-tight text-[#F5F3FF] xl:text-4xl">
                Query Oracle &amp; PostgreSQL in{" "}
                <span className="bg-gradient-to-r from-[#E9A5FF] to-[#8B5CF6] bg-clip-text text-transparent">
                  plain English.
                </span>
              </h2>
              <p className="mt-3 max-w-md text-sm leading-relaxed text-[#A1A1AA]">
                Every session runs inside your isolated workspace with schema-aware SQL generation,
                AST validation, and explicit approval before any query executes.
              </p>
            </div>

            <div className="space-y-3">
              {AUTH_STEPS.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="flex items-start gap-3.5 rounded-xl border border-[#252230] bg-[#111019] p-3.5"
                  >
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#8B5CF6]/30 bg-[#8B5CF6]/12 text-[#A78BFA]">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-[#F5F3FF]">{item.title}</p>
                      <p className="mt-0.5 text-xs text-[#A1A1AA]">{item.detail}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </motion.div>

          {/* Right authentication card */}
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.32, ease: "easeOut" }}
            className="mx-auto w-full max-w-md lg:col-span-6"
          >
            <div className="relative overflow-hidden rounded-2xl border border-[#252230] bg-[#111019] p-6 shadow-[0_24px_80px_rgba(0,0,0,0.75)] sm:p-8">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#A78BFA]/70 to-transparent"
              />

              {/* Authenticating / Waiting for Browser / Success flow overlay */}
              <AnimatePresence>
                {isAuthenticating ? (
                  <motion.div
                    key="auth-overlay"
                    initial={prefersReducedMotion ? false : { opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.16 }}
                    className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#111019]/97 px-6 text-center"
                    role="status"
                    aria-live="polite"
                  >
                    {browserAuthState === "waiting" ? (
                      <>
                        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#8B5CF6]/45 bg-[#8B5CF6]/15 text-[#E9A5FF]">
                          <ExternalLink className="h-6 w-6" />
                        </div>
                        <p className="text-base font-semibold text-[#F5F3FF]">
                          Complete sign-in in your browser
                        </p>
                        <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-[#A1A1AA]">
                          We opened your system default browser to authenticate securely with
                          Google. This window will sign you in automatically once finished.
                        </p>
                        <div className="mt-6 flex items-center gap-2.5">
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => {
                              if (browserAuthUrl) {
                                void desktopBridge?.startExternalAuth?.(mode).then((r) =>
                                  setBrowserAuthUrl(r.authUrl),
                                );
                              }
                            }}
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            Re-open Browser
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => void handleCancelBrowserWait()}
                          >
                            Cancel
                          </Button>
                        </div>
                      </>
                    ) : browserAuthState === "succeeded" || authStage === "success" ? (
                      <>
                        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-400/40 bg-emerald-400/15 text-emerald-300">
                          <CheckCircle2 className="h-7 w-7" />
                        </div>
                        <p className="text-base font-semibold text-[#F5F3FF]">
                          Sign-in successful!
                        </p>
                        <p className="mt-1.5 text-xs text-[#A1A1AA]">
                          {welcomeIdentity
                            ? `Signed in as ${welcomeIdentity} — opening your workspaces…`
                            : "Authenticated — opening your isolated workspaces…"}
                        </p>
                      </>
                    ) : (
                      <>
                        <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#8B5CF6]/45 bg-[#8B5CF6]/15 text-[#E9A5FF]">
                          <ShieldCheck className="h-7 w-7" />
                        </div>
                        <p className="text-base font-semibold text-[#F5F3FF]">
                          {browserAuthState === "completing"
                            ? "Finalizing browser sign-in..."
                            : authStage === "syncing" || user
                              ? "Preparing your workspaces..."
                              : mode === "signin"
                                ? "Verifying credentials..."
                                : "Creating your account..."}
                        </p>
                        <p className="mt-1.5 text-xs text-[#A1A1AA]">
                          Establishing an isolated QueryMind session
                        </p>
                        <div className="mt-6 h-1.5 w-48 overflow-hidden rounded-full bg-white/10">
                          <motion.div
                            initial={{ x: "-100%" }}
                            animate={{ x: "100%" }}
                            transition={{ duration: 1.05, repeat: Infinity, ease: "easeInOut" }}
                            className="h-full w-1/2 rounded-full bg-gradient-to-r from-[#8B5CF6] to-[#E9A5FF]"
                          />
                        </div>
                      </>
                    )}
                  </motion.div>
                ) : null}
              </AnimatePresence>

              <div className="mb-6">
                <h1 className="text-xl font-semibold tracking-tight text-[#F5F3FF]">
                  {mode === "signin"
                    ? "Sign in to QueryMind AI"
                    : "Create your QueryMind account"}
                </h1>
                <p className="mt-1.5 text-sm text-[#A1A1AA]">
                  {mode === "signin"
                    ? "Access your isolated database workspaces and query sessions."
                    : "A default workspace will be provisioned automatically on first sign-in."}
                </p>
              </div>

              {/* Tab switcher */}
              <div
                role="tablist"
                aria-label="Authentication mode"
                className="relative mb-6 grid grid-cols-2 rounded-xl border border-[#252230] bg-[#050507] p-1"
              >
                {(["signin", "signup"] as const).map((tab) => {
                  const active = mode === tab;
                  return (
                    <button
                      key={tab}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => {
                        setMode(tab);
                        setLocalError(null);
                        setInfoNotice(null);
                      }}
                      className={`relative z-10 rounded-lg py-2 text-xs font-semibold transition-colors cursor-pointer ${
                        active ? "bg-[#8B5CF6] text-white" : "text-[#A1A1AA] hover:text-[#F5F3FF]"
                      }`}
                    >
                      {tab === "signin" ? "Sign In" : "Create Account"}
                    </button>
                  );
                })}
              </div>

              {!isConfigured ? (
                <div
                  role="alert"
                  className="mb-5 flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-200"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                  <div>
                    <p className="font-medium">Firebase Web configuration is missing</p>
                    <p className="mt-0.5 text-amber-200/80">
                      Add <code className="font-mono">VITE_FIREBASE_API_KEY</code>,{" "}
                      <code className="font-mono">VITE_FIREBASE_AUTH_DOMAIN</code>,{" "}
                      <code className="font-mono">VITE_FIREBASE_PROJECT_ID</code>, and{" "}
                      <code className="font-mono">VITE_FIREBASE_APP_ID</code> to{" "}
                      <code className="font-mono">frontend/.env</code>.
                    </p>
                  </div>
                </div>
              ) : null}

              {infoNotice && !displayedError ? (
                <div
                  role="status"
                  className="mb-5 flex items-start gap-2.5 rounded-xl border border-[#8B5CF6]/35 bg-[#8B5CF6]/12 p-3.5 text-xs text-[#E9A5FF]"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#A78BFA]" />
                  <span>{infoNotice}</span>
                </div>
              ) : null}

              {displayedError ? (
                <div
                  role="alert"
                  className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 p-3.5 text-xs text-red-200"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                  <span>{displayedError}</span>
                </div>
              ) : null}

              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                <div>
                  <label htmlFor="auth-email" className="mb-1.5 block text-xs font-medium text-[#F5F3FF]">
                    Email address
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A1A1AA]" />
                    <input
                      id="auth-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@company.com"
                      className="w-full rounded-xl border border-[#252230] bg-[#050507] py-2.5 pl-9 pr-3 text-sm text-[#F5F3FF] placeholder:text-[#A1A1AA]/45 transition-colors focus:border-[#8B5CF6] focus:outline-none focus:ring-2 focus:ring-[#8B5CF6]/25"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="auth-password" className="mb-1.5 block text-xs font-medium text-[#F5F3FF]">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A1A1AA]" />
                    <input
                      id="auth-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete={mode === "signin" ? "current-password" : "new-password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className="w-full rounded-xl border border-[#252230] bg-[#050507] py-2.5 pl-9 pr-10 text-sm text-[#F5F3FF] placeholder:text-[#A1A1AA]/45 transition-colors focus:border-[#8B5CF6] focus:outline-none focus:ring-2 focus:ring-[#8B5CF6]/25"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#A1A1AA] transition-colors hover:text-[#F5F3FF] cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  disabled={isAuthenticating || !isConfigured}
                  className="w-full rounded-xl py-2.5"
                >
                  {mode === "signin" ? "Sign In" : "Create Account"}
                </Button>
              </form>

              <div className="my-5 flex items-center gap-3">
                <div className="h-px flex-1 bg-[#252230]" />
                <span className="text-xs uppercase tracking-wider text-[#A1A1AA]">or</span>
                <div className="h-px flex-1 bg-[#252230]" />
              </div>

              <button
                type="button"
                disabled={isAuthenticating || !isConfigured}
                onClick={() => void handleGoogleSignIn()}
                className="inline-flex h-11 w-full items-center justify-center gap-2.5 rounded-xl bg-white px-4 text-sm font-semibold text-[#0B0F16] transition-opacity hover:opacity-95 disabled:opacity-60 cursor-pointer"
              >
                <GoogleIcon />
                <span>
                  {isDesktopApp ? "Continue with Google (Browser)" : "Continue with Google"}
                </span>
                {isDesktopApp ? <ExternalLink className="h-3.5 w-3.5 text-[#475569]" /> : null}
              </button>

              {isDesktopLocalAvailable ? (
                <div className="mt-3 border-t border-[#252230] pt-3">
                  <Button
                    type="button"
                    variant="outline"
                    size="md"
                    disabled={isAuthenticating}
                    onClick={() => {
                      setLocalError(null);
                      setInfoNotice(null);
                      setSubmitting(true);
                      void continueInLocalMode()
                        .catch((err) => {
                          setLocalError(
                            err instanceof Error ? err.message : "Failed to enter local mode.",
                          );
                        })
                        .finally(() => setSubmitting(false));
                    }}
                    className="w-full rounded-xl py-2.5"
                  >
                    Continue without signing in (Local Mode)
                  </Button>
                  <p className="mt-1.5 text-center text-[11px] text-[#A1A1AA]">
                    All workspaces, chats &amp; keys stay encrypted on this PC.
                  </p>
                </div>
              ) : null}
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
