import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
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
import { QueryMindLogo } from "../components/landing/BrandLogo";
import { getDesktopBridge } from "../config/env";
import { useAuth } from "../features/auth/AuthContext";
import "../styles/landing.css";

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const AUTH_HIGHLIGHTS = [
  {
    icon: ShieldCheck,
    title: "Fail-Closed Identity",
    detail: "Firebase ID tokens verified with revocation checks on every request",
  },
  {
    icon: Database,
    title: "Isolated Workspaces",
    detail: "Strict per-owner tenant boundaries for Oracle & PostgreSQL",
  },
  {
    icon: Sparkles,
    title: "Deterministic SQL Gate",
    detail: "AST validation and explicit user approval before any execution",
  },
] as const;

/**
 * Flowing orbital neon arches hugging the viewport edges to match the dark orbital landing theme.
 */
function NeonEdgeArches() {
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
      {/* Starfield texture matching the landing hero */}
      <div className="starfield-layer absolute inset-0 opacity-75" />

      {/* Subtle corner neon ambient blooms anchored at the edges */}
      <div
        className="auth-arch-glow absolute -left-32 -top-32 h-[420px] w-[420px] rounded-full blur-3xl"
        style={{
          background:
            "radial-gradient(circle, rgba(125,211,252,0.16) 0%, rgba(165,180,252,0.08) 45%, transparent 72%)",
        }}
      />
      <div
        className="auth-arch-glow absolute -bottom-36 -right-36 h-[480px] w-[480px] rounded-full blur-3xl"
        style={{
          animationDelay: "2.4s",
          background:
            "radial-gradient(circle, rgba(165,180,252,0.17) 0%, rgba(125,211,252,0.09) 45%, transparent 72%)",
        }}
      />

      {/* Top-left flowing neon edge arch */}
      <svg
        viewBox="0 0 680 680"
        fill="none"
        className="absolute -left-[220px] -top-[220px] h-[640px] w-[640px] opacity-95 sm:h-[760px] sm:w-[760px]"
      >
        <defs>
          <linearGradient id="qm-neon-arch-tl" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="rgba(226,236,255,0.05)" />
            <stop offset="40%" stopColor="rgba(125,211,252,0.55)" />
            <stop offset="72%" stopColor="rgba(226,236,255,0.85)" />
            <stop offset="100%" stopColor="rgba(165,180,252,0.15)" />
          </linearGradient>
          <filter id="qm-arch-blur-tl" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Faint static orbital guide rings */}
        <circle
          cx="340"
          cy="340"
          r="280"
          stroke="rgba(226,236,255,0.08)"
          strokeWidth="1"
        />
        <circle
          cx="340"
          cy="340"
          r="320"
          stroke="rgba(125,211,252,0.06)"
          strokeWidth="1"
        />

        {/* Animated flowing neon pulse along edge */}
        <circle
          cx="340"
          cy="340"
          r="280"
          stroke="url(#qm-neon-arch-tl)"
          strokeWidth="2"
          strokeLinecap="round"
          filter="url(#qm-arch-blur-tl)"
          className="auth-arch-flow"
        />
        <circle
          cx="340"
          cy="340"
          r="320"
          stroke="url(#qm-neon-arch-tl)"
          strokeWidth="1.25"
          strokeLinecap="round"
          opacity="0.65"
          className="auth-arch-flow-reverse"
        />
      </svg>

      {/* Bottom-right flowing neon edge arch */}
      <svg
        viewBox="0 0 680 680"
        fill="none"
        className="absolute -bottom-[240px] -right-[240px] h-[660px] w-[660px] opacity-95 sm:h-[780px] sm:w-[780px]"
      >
        <defs>
          <linearGradient id="qm-neon-arch-br" x1="100%" y1="100%" x2="0%" y2="0%">
            <stop offset="0%" stopColor="rgba(165,180,252,0.08)" />
            <stop offset="45%" stopColor="rgba(165,180,252,0.65)" />
            <stop offset="75%" stopColor="rgba(125,211,252,0.85)" />
            <stop offset="100%" stopColor="rgba(226,236,255,0.12)" />
          </linearGradient>
          <filter id="qm-arch-blur-br" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <circle
          cx="340"
          cy="340"
          r="275"
          stroke="rgba(226,236,255,0.08)"
          strokeWidth="1"
        />
        <circle
          cx="340"
          cy="340"
          r="318"
          stroke="rgba(165,180,252,0.06)"
          strokeWidth="1"
        />

        <circle
          cx="340"
          cy="340"
          r="275"
          stroke="url(#qm-neon-arch-br)"
          strokeWidth="2"
          strokeLinecap="round"
          filter="url(#qm-arch-blur-br)"
          className="auth-arch-flow-reverse"
        />
        <circle
          cx="340"
          cy="340"
          r="318"
          stroke="url(#qm-neon-arch-br)"
          strokeWidth="1.25"
          strokeLinecap="round"
          opacity="0.65"
          className="auth-arch-flow"
        />
      </svg>

      {/* Hairline silver horizon glow across very top edge */}
      <div
        className="absolute inset-x-0 top-0 h-px"
        style={{
          background:
            "linear-gradient(90deg, transparent 0%, rgba(125,211,252,0.35) 30%, rgba(226,236,255,0.55) 50%, rgba(165,180,252,0.35) 70%, transparent 100%)",
        }}
      />
    </div>
  );
}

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

function getPasswordStrength(password: string): { score: number; label: string; color: string } {
  if (!password) return { score: 0, label: "", color: "bg-white/10" };
  let score = 0;
  if (password.length >= 6) score += 1;
  if (password.length >= 10) score += 1;
  if (/[A-Z]/.test(password) && /[0-9]/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;

  if (score <= 1) return { score: 1, label: "Weak", color: "bg-rose-400/85" };
  if (score === 2) return { score: 2, label: "Fair", color: "bg-amber-300/85" };
  if (score === 3) return { score: 3, label: "Good", color: "bg-sky-300/90" };
  return { score: 4, label: "Strong", color: "bg-emerald-300/95" };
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
    if (!authenticateGoogleForDesktopCallback) {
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
    <div className="qm-landing relative flex min-h-screen items-center justify-center overflow-hidden bg-[#08090B] px-4 text-[#F5F6F7] selection:bg-white/20 selection:text-white">
      <NeonEdgeArches />

      <div className="surface-card relative z-10 w-full max-w-md overflow-hidden rounded-3xl p-7 backdrop-blur-xl">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-sky-300/70 to-transparent"
        />

        <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
          <QueryMindLogo />
          <span className="rounded-full border border-white/[0.14] bg-white/[0.05] px-2.5 py-0.5 font-[var(--font-mono)] text-[11px] text-[#DCE6FF]">
            Desktop Sign-In
          </span>
        </div>

        {phase === "succeeded" ? (
          <div className="mt-6 space-y-4 text-center" role="status" aria-live="polite">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-400/35 bg-emerald-400/12 text-emerald-300">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <div>
              <h1 className="text-lg font-medium tracking-[-0.02em] text-[#F5F6F7]">
                Sign-In Successful
              </h1>
              <p className="mt-1.5 text-sm text-[#A0A4AA]">
                Signed in as <strong className="text-[#F5F6F7]">{signedInIdentity}</strong>.
              </p>
              <p className="mt-2 text-xs leading-relaxed text-[#737982]">
                QueryMind AI Desktop has been brought to the foreground and is loading your
                workspaces. You can safely close this browser tab now.
              </p>
            </div>
          </div>
        ) : phase === "cancelled" ? (
          <div className="mt-6 space-y-4 text-center">
            <h1 className="text-lg font-medium tracking-[-0.02em] text-[#F5F6F7]">
              Sign-In Cancelled
            </h1>
            <p className="text-xs leading-relaxed text-[#A0A4AA]">
              You cancelled Desktop sign-in. Return to the QueryMind AI Desktop app anytime to sign
              in or continue in Local Mode.
            </p>
          </div>
        ) : (
          <div className="mt-6 space-y-5">
            <div>
              <h1 className="text-lg font-medium tracking-[-0.02em] text-[#F5F6F7]">
                Connect QueryMind AI Desktop
              </h1>
              <p className="mt-1.5 text-xs leading-relaxed text-[#A0A4AA]">
                Continue with Google in your default browser to authenticate your QueryMind AI
                Desktop session securely.
              </p>
            </div>

            {errorMessage ? (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-2xl border border-red-400/30 bg-red-500/10 p-3 text-xs text-red-200"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-300" />
                <span>{errorMessage}</span>
              </div>
            ) : null}

            <button
              type="button"
              disabled={phase === "authenticating"}
              onClick={() => void startBrowserGoogleFlow()}
              className="inline-flex h-11 w-full items-center justify-center gap-2.5 rounded-full bg-[#F5F6F7] px-5 text-sm font-medium text-[#08090B] transition-all hover:bg-white disabled:opacity-60 cursor-pointer"
            >
              {phase === "authenticating" ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin text-[#08090B]" />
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
              className="inline-flex h-10 w-full items-center justify-center rounded-full border border-white/[0.12] bg-white/[0.02] text-xs font-medium text-[#A0A4AA] transition-colors hover:border-white/[0.24] hover:text-[#F5F6F7] cursor-pointer"
            >
              Cancel &amp; Return to Desktop App
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export interface LoginPageProps {
  initialMode?: "signin" | "signup";
}

export function LoginPage({ initialMode }: LoginPageProps = {}) {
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
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const desktopBridge = getDesktopBridge();
  const isDesktopApp = Boolean(desktopBridge?.isDesktop);

  const callbackNonce = searchParams.get("nonce");
  const isDesktopBrowserCallback =
    !isDesktopApp && searchParams.get("desktop_browser_auth") === "1" && Boolean(callbackNonce);

  const redirectTo =
    (location.state as { from?: string } | null)?.from || "/workspaces";

  const derivedMode: "signin" | "signup" =
    initialMode ??
    (location.pathname === "/register" || searchParams.get("mode") === "signup"
      ? "signup"
      : "signin");

  const [mode, setMode] = useState<"signin" | "signup">(derivedMode);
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

  useEffect(() => {
    setMode(derivedMode);
  }, [derivedMode]);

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

  function switchMode(nextMode: "signin" | "signup") {
    if (nextMode === mode) return;
    setMode(nextMode);
    setLocalError(null);
    setInfoNotice(null);
    const targetPath = nextMode === "signup" ? "/register" : "/login";
    if (location.pathname !== targetPath) {
      navigate(targetPath, { replace: true, state: location.state });
    }
  }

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
  const strength = mode === "signup" ? getPasswordStrength(password) : null;

  return (
    <div className="qm-landing relative h-full overflow-hidden bg-[#08090B] text-[#F5F6F7] selection:bg-white/20 selection:text-white">
      <NeonEdgeArches />

      <div className="relative z-10 mx-auto flex h-full max-w-6xl flex-col px-4 py-3 sm:px-6 sm:py-4 lg:px-8">
        <header className="flex items-center justify-between">
          {!isDesktopApp ? (
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.12] bg-[#101216]/80 px-3.5 py-1.5 text-xs font-medium text-[#A0A4AA] backdrop-blur-md transition-colors hover:border-white/[0.26] hover:text-[#F5F6F7]"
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
          <div className="hidden items-center gap-1.5 rounded-full border border-white/[0.1] bg-[#101216]/75 px-3 py-1 text-[11px] text-[#A0A4AA] backdrop-blur-md sm:flex">
            <span className="h-1.5 w-1.5 rounded-full bg-sky-300 shadow-[0_0_8px_rgba(125,211,252,0.85)]" />
            <span>Encrypted Session</span>
          </div>
        </header>

        <main className="my-auto grid items-center gap-6 py-2 lg:grid-cols-12 lg:gap-12 lg:py-3">
          {/* Left brand & orbital value panel */}
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5, ease: EASE }}
            className="hidden lg:col-span-6 lg:flex lg:flex-col lg:gap-5"
          >
            <div className="w-fit">
              <QueryMindLogo />
            </div>

            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.14] bg-white/[0.04] px-3.5 py-1 text-xs font-medium text-[#DCE6FF] backdrop-blur-sm">
                <Sparkles className="h-3 w-3 text-sky-300" />
                Zero-Trust Database Workspace
              </span>
              <h2 className="mt-5 font-[var(--font-display)] text-4xl font-medium leading-[1.08] tracking-[-0.035em] text-[#F5F6F7] xl:text-[2.85rem]">
                Query Oracle &amp; PostgreSQL in{" "}
                <span className="bg-gradient-to-r from-[#F5F6F7] via-[#BAE6FD] to-[#C7D2FE] bg-clip-text text-transparent">
                  plain English.
                </span>
              </h2>
              <p className="mt-3.5 max-w-md text-[14.5px] font-light leading-relaxed text-[#A0A4AA]">
                Every session runs inside your isolated workspace with schema-aware SQL generation,
                deterministic AST validation, and explicit approval before execution.
              </p>
            </div>

            <div className="space-y-2.5">
              {AUTH_HIGHLIGHTS.map((item, idx) => {
                const Icon = item.icon;
                return (
                  <motion.div
                    key={item.title}
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.45, delay: 0.1 + idx * 0.08, ease: EASE }}
                    className="glass-chip flex items-start gap-3 rounded-2xl p-3.5"
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/[0.14] bg-white/[0.05] text-sky-200">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-[#F5F6F7]">{item.title}</p>
                      <p className="mt-0.5 text-xs leading-relaxed text-[#A0A4AA]">
                        {item.detail}
                      </p>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </motion.div>

          {/* Right authentication card with subtle animated neon edge sheen */}
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.46, ease: EASE }}
            className="mx-auto w-full max-w-md lg:col-span-6"
          >
            <div className="relative rounded-[26px] p-px shadow-[0_32px_90px_rgba(0,0,0,0.85)]"
              style={{
                background:
                  "linear-gradient(155deg, rgba(125,211,252,0.34) 0%, rgba(255,255,255,0.12) 32%, rgba(255,255,255,0.05) 68%, rgba(165,180,252,0.32) 100%)",
              }}
            >
              <div className="relative overflow-hidden rounded-[25px] bg-[#0D0F14]/95 p-5 backdrop-blur-2xl sm:p-6">
                {/* Animated top neon sheen sweeping smoothly across the edge */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-px overflow-hidden"
                >
                  <div className="auth-edge-sweep h-full w-1/2 bg-gradient-to-r from-transparent via-sky-300/85 to-transparent" />
                </div>

                {/* Authenticating / Waiting for Browser / Success overlay */}
                <AnimatePresence>
                  {isAuthenticating ? (
                    <motion.div
                      key="auth-overlay"
                      initial={prefersReducedMotion ? false : { opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.18 }}
                      className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#0D0F14]/96 px-6 text-center backdrop-blur-xl"
                      role="status"
                      aria-live="polite"
                    >
                      {browserAuthState === "waiting" ? (
                        <>
                          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-sky-300/35 bg-sky-300/10 text-sky-200">
                            <ExternalLink className="h-6 w-6" />
                          </div>
                          <p className="text-base font-medium text-[#F5F6F7]">
                            Complete sign-in in your browser
                          </p>
                          <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-[#A0A4AA]">
                            We opened your system default browser to authenticate securely with
                            Google. This window will sign you in automatically once finished.
                          </p>
                          <div className="mt-6 flex items-center gap-2.5">
                            <button
                              type="button"
                              onClick={() => {
                                if (browserAuthUrl) {
                                  void desktopBridge?.startExternalAuth?.(mode).then((r) =>
                                    setBrowserAuthUrl(r.authUrl),
                                  );
                                }
                              }}
                              className="inline-flex items-center gap-1.5 rounded-full bg-[#F5F6F7] px-4 py-2 text-xs font-medium text-[#08090B] transition-colors hover:bg-white cursor-pointer"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                              Re-open Browser
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleCancelBrowserWait()}
                              className="inline-flex items-center rounded-full border border-white/[0.14] bg-white/[0.03] px-4 py-2 text-xs font-medium text-[#A0A4AA] transition-colors hover:border-white/[0.28] hover:text-[#F5F6F7] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        </>
                      ) : browserAuthState === "succeeded" || authStage === "success" ? (
                        <>
                          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-400/35 bg-emerald-400/12 text-emerald-300">
                            <CheckCircle2 className="h-7 w-7" />
                          </div>
                          <p className="text-base font-medium text-[#F5F6F7]">
                            Sign-in successful!
                          </p>
                          <p className="mt-1.5 text-xs text-[#A0A4AA]">
                            {welcomeIdentity
                              ? `Signed in as ${welcomeIdentity} — opening your workspaces…`
                              : "Authenticated — opening your isolated workspaces…"}
                          </p>
                        </>
                      ) : (
                        <>
                          <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-white/[0.16] bg-white/[0.05] text-sky-200">
                            <ShieldCheck className="h-7 w-7" />
                          </div>
                          <p className="text-base font-medium text-[#F5F6F7]">
                            {browserAuthState === "completing"
                              ? "Finalizing browser sign-in..."
                              : authStage === "syncing" || user
                                ? "Preparing your workspaces..."
                                : mode === "signin"
                                  ? "Verifying credentials..."
                                  : "Creating your account..."}
                          </p>
                          <p className="mt-1.5 text-xs text-[#A0A4AA]">
                            Establishing an isolated QueryMind session
                          </p>
                          <div className="mt-6 h-1 w-48 overflow-hidden rounded-full bg-white/10">
                            <motion.div
                              initial={{ x: "-100%" }}
                              animate={{ x: "100%" }}
                              transition={{ duration: 1.05, repeat: Infinity, ease: "easeInOut" }}
                              className="h-full w-1/2 rounded-full bg-gradient-to-r from-sky-300 via-white to-indigo-300"
                            />
                          </div>
                        </>
                      )}
                    </motion.div>
                  ) : null}
                </AnimatePresence>

                {/* Animated heading crossfade with locked height so toggling never resizes card */}
                <div className="mb-6 h-[78px] overflow-hidden">
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      key={mode}
                      initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                      transition={{ duration: 0.2, ease: EASE }}
                    >
                      <h1 className="text-[1.35rem] font-medium tracking-[-0.025em] text-[#F5F6F7]">
                        {mode === "signin"
                          ? "Sign in to QueryMind AI"
                          : "Create your QueryMind account"}
                      </h1>
                      <p className="mt-1.5 text-[13.5px] font-light text-[#A0A4AA]">
                        {mode === "signin"
                          ? "Access your isolated database workspaces and query sessions."
                          : "A default workspace is provisioned automatically on first sign-in."}
                      </p>
                    </motion.div>
                  </AnimatePresence>
                </div>

                {/* Segmented pill tab switcher with sliding indicator */}
                <div
                  role="tablist"
                  aria-label="Authentication mode"
                  className="relative mb-6 grid grid-cols-2 rounded-full border border-white/[0.1] bg-[#08090B]/90 p-1"
                >
                  {(["signin", "signup"] as const).map((tab) => {
                    const active = mode === tab;
                    return (
                      <button
                        key={tab}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => switchMode(tab)}
                        className={`relative z-10 rounded-full py-2 text-xs font-medium transition-colors cursor-pointer ${
                          active ? "text-[#08090B]" : "text-[#A0A4AA] hover:text-[#F5F6F7]"
                        }`}
                      >
                        {active ? (
                          <motion.span
                            layoutId="auth-mode-pill"
                            transition={
                              prefersReducedMotion
                                ? { duration: 0 }
                                : { type: "spring", stiffness: 420, damping: 34 }
                            }
                            className="absolute inset-0 -z-10 rounded-full bg-[#F5F6F7] shadow-[0_2px_12px_rgba(226,236,255,0.22)]"
                          />
                        ) : null}
                        {tab === "signin" ? "Sign In" : "Create Account"}
                      </button>
                    );
                  })}
                </div>

                {!isConfigured ? (
                  <div
                    role="alert"
                    className="mb-5 flex items-start gap-2.5 rounded-2xl border border-amber-400/25 bg-amber-400/10 p-3.5 text-xs text-amber-100"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                    <div>
                      <p className="font-medium">Firebase Web configuration is missing</p>
                      <p className="mt-0.5 text-amber-100/80">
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
                    className="mb-5 flex items-start gap-2.5 rounded-2xl border border-sky-300/30 bg-sky-300/10 p-3.5 text-xs text-sky-100"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-sky-300" />
                    <span>{infoNotice}</span>
                  </div>
                ) : null}

                {displayedError ? (
                  <div
                    role="alert"
                    className="mb-5 flex items-start gap-2.5 rounded-2xl border border-red-400/30 bg-red-500/10 p-3.5 text-xs text-red-200"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-300" />
                    <span>{displayedError}</span>
                  </div>
                ) : null}

                <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                  <div>
                    <label htmlFor="auth-email" className="mb-1.5 block text-xs font-medium text-[#DCE0E6]">
                      Email address
                    </label>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#737982]" />
                      <input
                        id="auth-email"
                        name="email"
                        type="email"
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@company.com"
                        className="w-full rounded-xl border border-white/[0.11] bg-[#08090B]/80 py-2.5 pl-10 pr-3.5 text-sm text-[#F5F6F7] placeholder:text-[#737982] transition-all focus:border-sky-300/60 focus:outline-none focus:ring-2 focus:ring-sky-300/15"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="auth-password" className="mb-1.5 block text-xs font-medium text-[#DCE0E6]">
                      Password
                    </label>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#737982]" />
                      <input
                        id="auth-password"
                        name="password"
                        type={showPassword ? "text" : "password"}
                        autoComplete={mode === "signin" ? "current-password" : "new-password"}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Minimum 6 characters"
                        className="w-full rounded-xl border border-white/[0.11] bg-[#08090B]/80 py-2.5 pl-10 pr-10 text-sm text-[#F5F6F7] placeholder:text-[#737982] transition-all focus:border-sky-300/60 focus:outline-none focus:ring-2 focus:ring-sky-300/15"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#737982] transition-colors hover:text-[#F5F6F7] cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>

                    {/* Reserved slot prevents card height jump when typing or switching modes */}
                    <div
                      className={`mt-2 flex h-4 items-center gap-2 transition-opacity duration-150 ${
                        strength && password ? "opacity-100" : "pointer-events-none opacity-0"
                      }`}
                      aria-hidden={!(strength && password)}
                    >
                      <div className="grid flex-1 grid-cols-4 gap-1">
                        {[1, 2, 3, 4].map((level) => (
                          <div
                            key={level}
                            className={`h-1 rounded-full transition-colors ${
                              strength && strength.score >= level
                                ? strength.color
                                : "bg-white/[0.08]"
                            }`}
                          />
                        ))}
                      </div>
                      <span className="w-10 text-right text-[11px] text-[#A0A4AA]">
                        {strength?.label || ""}
                      </span>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isAuthenticating || !isConfigured}
                    className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#F5F6F7] px-5 text-sm font-medium text-[#08090B] transition-all duration-200 hover:bg-white disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                  >
                    <span>{mode === "signin" ? "Sign In" : "Create Account"}</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </form>

                <div className="my-5 flex items-center gap-3">
                  <div className="h-px flex-1 bg-white/[0.08]" />
                  <span className="text-[11px] uppercase tracking-wider text-[#737982]">or</span>
                  <div className="h-px flex-1 bg-white/[0.08]" />
                </div>

                <button
                  type="button"
                  disabled={isAuthenticating || !isConfigured}
                  onClick={() => void handleGoogleSignIn()}
                  className="inline-flex h-11 w-full items-center justify-center gap-2.5 rounded-full border border-white/[0.14] bg-white/[0.04] px-4 text-sm font-medium text-[#F5F6F7] transition-all hover:border-white/[0.28] hover:bg-white/[0.08] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                >
                  <GoogleIcon />
                  <span>
                    {isDesktopApp ? "Continue with Google (Browser)" : "Continue with Google"}
                  </span>
                  {isDesktopApp ? <ExternalLink className="h-3.5 w-3.5 text-[#A0A4AA]" /> : null}
                </button>

                {isDesktopLocalAvailable ? (
                  <div className="mt-4 border-t border-white/[0.08] pt-4">
                    <button
                      type="button"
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
                      className="inline-flex h-10 w-full items-center justify-center rounded-full border border-white/[0.1] bg-transparent px-4 text-xs font-medium text-[#A0A4AA] transition-colors hover:border-white/[0.22] hover:text-[#F5F6F7] cursor-pointer"
                    >
                      Continue without signing in (Local Mode)
                    </button>
                    <p className="mt-1.5 text-center text-[11px] text-[#737982]">
                      All workspaces, chats &amp; keys stay encrypted on this PC.
                    </p>
                  </div>
                ) : null}
              </div>
            </div>
          </motion.div>
        </main>
      </div>
    </div>
  );
}
