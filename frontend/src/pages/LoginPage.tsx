import { useState, type FormEvent } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { AlertCircle, ArrowLeft, Globe, Loader2, Lock, Mail } from "lucide-react";
import { QueryMindLogo } from "../components/brand/QueryMindLogo";
import { Button } from "../components/ui/button";
import { Card } from "../components/ui/card";
import { useAuth } from "../features/auth/AuthContext";

export function LoginPage() {
  const {
    user,
    loading,
    isConfigured,
    authError,
    signInWithEmail,
    signUpWithEmail,
    signInWithGoogle,
  } = useAuth();
  const location = useLocation();
  const redirectTo =
    (location.state as { from?: string } | null)?.from || "/workspaces";

  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  if (!loading && user) {
    return <Navigate to={redirectTo} replace />;
  }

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
    try {
      if (mode === "signin") {
        await signInWithEmail(trimmedEmail, password);
      } else {
        await signUpWithEmail(trimmedEmail, password);
      }
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGoogleSignIn() {
    setLocalError(null);
    setSubmitting(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : "Google sign-in failed.");
    } finally {
      setSubmitting(false);
    }
  }

  const displayedError = localError || authError;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#080B12] px-4 py-12 text-[#F5F7FF]">
      <div className="mb-8 flex w-full max-w-md items-center justify-between">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#929CB2] transition-colors hover:text-[#F5F7FF]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to home
        </Link>
        <QueryMindLogo />
      </div>

      <Card className="w-full max-w-md border-white/10 bg-[#0D1220] p-6 sm:p-8 shadow-[0_24px_80px_rgba(0,0,0,0.65)]">
        <div className="mb-6">
          <h1 className="text-xl font-semibold tracking-tight text-[#F5F7FF]">
            {mode === "signin" ? "Sign in to QueryMind AI" : "Create your QueryMind account"}
          </h1>
          <p className="mt-1.5 text-sm text-[#929CB2]">
            {mode === "signin"
              ? "Access your isolated database workspaces and query sessions."
              : "A default workspace will be provisioned automatically on first sign-in."}
          </p>
        </div>

        <div role="tablist" aria-label="Authentication mode" className="mb-6 grid grid-cols-2 rounded-lg border border-white/10 bg-[#080B12] p-1">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "signin"}
            onClick={() => {
              setMode("signin");
              setLocalError(null);
            }}
            className={`rounded-md py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              mode === "signin"
                ? "bg-[#8B7CFF] text-white"
                : "text-[#929CB2] hover:text-[#F5F7FF]"
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "signup"}
            onClick={() => {
              setMode("signup");
              setLocalError(null);
            }}
            className={`rounded-md py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              mode === "signup"
                ? "bg-[#8B7CFF] text-white"
                : "text-[#929CB2] hover:text-[#F5F7FF]"
            }`}
          >
            Create Account
          </button>
        </div>

        {!isConfigured ? (
          <div
            role="alert"
            className="mb-5 flex items-start gap-2.5 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200"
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

        {displayedError ? (
          <div
            role="alert"
            className="mb-5 flex items-start gap-2.5 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
            <span>{displayedError}</span>
          </div>
        ) : null}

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
                className="w-full rounded-lg border border-white/10 bg-[#080B12] py-2 pl-9 pr-3 text-sm text-[#F5F7FF] placeholder:text-[#475569] focus:border-[#8B7CFF] focus:outline-none"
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
                type="password"
                autoComplete={mode === "signin" ? "current-password" : "new-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full rounded-lg border border-white/10 bg-[#080B12] py-2 pl-9 pr-3 text-sm text-[#F5F7FF] placeholder:text-[#475569] focus:border-[#8B7CFF] focus:outline-none"
              />
            </div>
          </div>

          <Button
            type="submit"
            variant="primary"
            size="md"
            disabled={submitting || !isConfigured}
            className="w-full"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {mode === "signin" ? "Signing in..." : "Creating account..."}
              </>
            ) : mode === "signin" ? (
              "Sign In"
            ) : (
              "Create Account"
            )}
          </Button>
        </form>

        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-white/10" />
          <span className="text-[11px] uppercase tracking-wider text-[#64748B]">or</span>
          <div className="h-px flex-1 bg-white/10" />
        </div>

        <Button
          type="button"
          variant="secondary"
          size="md"
          disabled={submitting || !isConfigured}
          onClick={handleGoogleSignIn}
          className="w-full"
        >
          <Globe className="h-4 w-4" />
          Continue with Google
        </Button>
      </Card>
    </div>
  );
}
