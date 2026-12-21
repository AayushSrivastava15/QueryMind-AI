import { useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useSearchParams } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Database,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { QueryMindLogo } from "../components/brand/QueryMindLogo";
import { Button } from "../components/ui/button";
import { GridBackground } from "../components/ui/GridBackground";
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
  } = useAuth();
  const prefersReducedMotion = useReducedMotion();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const redirectTo =
    (location.state as { from?: string } | null)?.from || "/workspaces";

  const [mode, setMode] = useState<"signin" | "signup">(() =>
    searchParams.get("mode") === "signup" ? "signup" : "signin",
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [authStage, setAuthStage] = useState<"idle" | "verifying" | "syncing">("idle");
  const [localError, setLocalError] = useState<string | null>(null);

  if (!loading && (user || isLocalSession)) {
    return <Navigate to={redirectTo} replace />;
  }

  const isAuthenticating = submitting || (loading && Boolean(user));

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLocalError(null);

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
      if (mode === "signin") {
        await signInWithEmail(trimmedEmail, password);
      } else {
        await signUpWithEmail(trimmedEmail, password);
      }
      setAuthStage("syncing");
    } catch (err) {
      setAuthStage("idle");
      setLocalError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGoogleSignIn() {
    setLocalError(null);
    setSubmitting(true);
    setAuthStage("verifying");
    try {
      await signInWithGoogle();
      setAuthStage("syncing");
    } catch (err) {
      setAuthStage("idle");
      setLocalError(err instanceof Error ? err.message : "Google sign-in failed.");
    } finally {
      setSubmitting(false);
    }
  }

  const displayedError = localError || authError;

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#080B12] text-[#F5F7FF]">
      <GridBackground />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 left-1/2 h-[420px] w-[720px] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(139,124,255,0.18),transparent_70%)] blur-3xl"
      />

      <div className="relative z-10 mx-auto flex min-h-screen max-w-6xl flex-col px-4 py-6 sm:px-6 lg:px-8">
        <header className="flex items-center justify-between">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#0D1220]/80 px-3 py-1.5 text-xs font-medium text-[#929CB2] backdrop-blur-sm transition-colors hover:border-white/20 hover:text-[#F5F7FF]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to home
          </Link>
          <Link to="/" className="lg:hidden">
            <QueryMindLogo />
          </Link>
        </header>

        <div className="my-auto grid items-center gap-10 py-8 lg:grid-cols-12 lg:gap-14">
          {/* Left brand & trust panel */}
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.45, ease: "easeOut" }}
            className="hidden lg:col-span-6 lg:flex lg:flex-col lg:gap-8"
          >
            <Link to="/" className="w-fit">
              <QueryMindLogo />
            </Link>

            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#39D5C8]/30 bg-[#39D5C8]/10 px-3 py-1 text-xs font-medium text-[#39D5C8]">
                <ShieldCheck className="h-3.5 w-3.5" />
                Zero-Trust Workspace Access
              </span>
              <h2 className="mt-4 font-[var(--font-display)] text-3xl font-bold tracking-tight text-[#F5F7FF] xl:text-4xl">
                Query Oracle &amp; PostgreSQL in{" "}
                <span className="bg-gradient-to-r from-[#8B7CFF] to-[#39D5C8] bg-clip-text text-transparent">
                  plain English.
                </span>
              </h2>
              <p className="mt-3 max-w-md text-sm leading-relaxed text-[#929CB2]">
                Every session runs inside your isolated workspace with schema-aware SQL generation,
                AST validation, and explicit approval before any query executes.
              </p>
            </div>

            <div className="space-y-3">
              {AUTH_STEPS.map((item, idx) => {
                const Icon = item.icon;
                return (
                  <motion.div
                    key={item.title}
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.35, delay: 0.1 + idx * 0.08 }}
                    className="flex items-start gap-3.5 rounded-xl border border-white/10 bg-[#0D1220]/70 p-3.5 backdrop-blur-sm"
                  >
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#8B7CFF]/30 bg-[#8B7CFF]/10 text-[#B8A8FF]">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-[#F5F7FF]">{item.title}</p>
                      <p className="mt-0.5 text-xs text-[#929CB2]">{item.detail}</p>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </motion.div>

          {/* Right authentication card */}
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: "easeOut" }}
            className="mx-auto w-full max-w-md lg:col-span-6"
          >
            <div className="relative overflow-hidden rounded-2xl border border-white/12 bg-[#0D1220]/90 p-6 backdrop-blur-xl shadow-[0_24px_80px_rgba(0,0,0,0.65)] sm:p-8">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#8B7CFF]/60 to-transparent"
              />

              {/* Authenticating flow overlay */}
              <AnimatePresence>
                {isAuthenticating ? (
                  <motion.div
                    key="auth-overlay"
                    initial={prefersReducedMotion ? false : { opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#0D1220]/95 px-6 text-center backdrop-blur-md"
                    role="status"
                    aria-live="polite"
                  >
                    <motion.div
                      animate={
                        prefersReducedMotion
                          ? undefined
                          : { scale: [1, 1.08, 1], opacity: [0.85, 1, 0.85] }
                      }
                      transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
                      className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#8B7CFF]/40 bg-[#8B7CFF]/15 text-[#B8A8FF] shadow-[0_0_32px_rgba(139,124,255,0.3)]"
                    >
                      <ShieldCheck className="h-7 w-7" />
                    </motion.div>

                    <p className="text-base font-semibold text-[#F5F7FF]">
                      {authStage === "syncing" || user
                        ? "Preparing your workspaces..."
                        : mode === "signin"
                          ? "Verifying credentials..."
                          : "Creating your account..."}
                    </p>
                    <p className="mt-1.5 text-xs text-[#929CB2]">
                      Establishing an isolated QueryMind session
                    </p>

                    <div className="mt-6 h-1.5 w-48 overflow-hidden rounded-full bg-white/10">
                      <motion.div
                        initial={{ x: "-100%" }}
                        animate={{ x: "100%" }}
                        transition={{ duration: 1.1, repeat: Infinity, ease: "easeInOut" }}
                        className="h-full w-1/2 rounded-full bg-gradient-to-r from-[#8B7CFF] to-[#39D5C8]"
                      />
                    </div>

                    <div className="mt-5 flex items-center gap-4 text-xs text-[#929CB2]">
                      <span className="inline-flex items-center gap-1 text-[#39D5C8]">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        TLS Secured
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#8B7CFF]" />
                        Token Check
                      </span>
                    </div>
                  </motion.div>
                ) : null}
              </AnimatePresence>

              <AnimatePresence mode="wait">
                <motion.div
                  key={mode}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
                  transition={{ duration: 0.18 }}
                  className="mb-6"
                >
                  <h1 className="text-xl font-semibold tracking-tight text-[#F5F7FF]">
                    {mode === "signin"
                      ? "Sign in to QueryMind AI"
                      : "Create your QueryMind account"}
                  </h1>
                  <p className="mt-1.5 text-sm text-[#929CB2]">
                    {mode === "signin"
                      ? "Access your isolated database workspaces and query sessions."
                      : "A default workspace will be provisioned automatically on first sign-in."}
                  </p>
                </motion.div>
              </AnimatePresence>

              {/* Animated sliding tab switcher */}
              <div
                role="tablist"
                aria-label="Authentication mode"
                className="relative mb-6 grid grid-cols-2 rounded-xl border border-white/10 bg-[#080B12] p-1"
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
                      }}
                      className={`relative z-10 rounded-lg py-2 text-xs font-semibold transition-colors cursor-pointer ${
                        active ? "text-[#080B12]" : "text-[#929CB2] hover:text-[#F5F7FF]"
                      }`}
                    >
                      {active ? (
                        <motion.span
                          layoutId="auth-tab-pill"
                          transition={
                            prefersReducedMotion
                              ? { duration: 0 }
                              : { type: "spring", stiffness: 420, damping: 32 }
                          }
                          className="absolute inset-0 -z-10 rounded-lg bg-[#8B7CFF] shadow-[0_0_20px_rgba(139,124,255,0.35)]"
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

              <AnimatePresence>
                {displayedError ? (
                  <motion.div
                    key="auth-error"
                    role="alert"
                    initial={prefersReducedMotion ? false : { opacity: 0, y: -6, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={prefersReducedMotion ? undefined : { opacity: 0, y: -4 }}
                    transition={{ duration: 0.18 }}
                    className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 p-3.5 text-xs text-red-200"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                    <span>{displayedError}</span>
                  </motion.div>
                ) : null}
              </AnimatePresence>

              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                <div>
                  <label htmlFor="auth-email" className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
                    Email address
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                    <input
                      id="auth-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@company.com"
                      className="w-full rounded-xl border border-white/10 bg-[#080B12] py-2.5 pl-9 pr-3 text-sm text-[#F5F7FF] placeholder:text-[#475569] transition-colors focus:border-[#8B7CFF] focus:outline-none focus:ring-2 focus:ring-[#8B7CFF]/20"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="auth-password" className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                    <input
                      id="auth-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete={mode === "signin" ? "current-password" : "new-password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className="w-full rounded-xl border border-white/10 bg-[#080B12] py-2.5 pl-9 pr-10 text-sm text-[#F5F7FF] placeholder:text-[#475569] transition-colors focus:border-[#8B7CFF] focus:outline-none focus:ring-2 focus:ring-[#8B7CFF]/20"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#64748B] transition-colors hover:text-[#CBD5E1] cursor-pointer"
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
                <div className="h-px flex-1 bg-white/10" />
                <span className="text-xs uppercase tracking-wider text-[#64748B]">or</span>
                <div className="h-px flex-1 bg-white/10" />
              </div>

              <Button
                type="button"
                variant="secondary"
                size="md"
                disabled={isAuthenticating || !isConfigured}
                onClick={handleGoogleSignIn}
                className="w-full rounded-xl py-2.5"
              >
                <GoogleIcon />
                Continue with Google
              </Button>

              {isDesktopLocalAvailable ? (
                <div className="mt-3 border-t border-white/10 pt-3">
                  <Button
                    type="button"
                    variant="outline"
                    size="md"
                    disabled={isAuthenticating}
                    onClick={() => {
                      setLocalError(null);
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
                  <p className="mt-1.5 text-center text-[11px] text-[#929CB2]">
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
