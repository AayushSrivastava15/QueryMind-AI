import { lazy, Suspense, useEffect, useState, type ReactNode } from "react";
import { Route, Routes, useLocation } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { AppLayout } from "../components/layout/AppLayout";
import { PageShellSkeleton } from "../components/ui/skeleton";
import { RequireAuth } from "../features/auth/RequireAuth";
import { getDesktopBridge } from "../config/env";
import { useAuth } from "../features/auth/AuthContext";
import { LandingPage } from "../pages/LandingPage";
import { Navigate } from "react-router-dom";

const LoginPage = lazy(() =>
  import("../pages/LoginPage").then((m) => ({ default: m.LoginPage })),
);
const DownloadsPage = lazy(() =>
  import("../pages/DownloadsPage").then((m) => ({ default: m.DownloadsPage })),
);
const FeaturesPage = lazy(() =>
  import("../pages/FeaturesPage").then((m) => ({ default: m.FeaturesPage })),
);
const WorkspacesPage = lazy(() =>
  import("../pages/WorkspacesPage").then((m) => ({ default: m.WorkspacesPage })),
);
const WorkspaceStudioPage = lazy(() =>
  import("../pages/WorkspaceStudioPage").then((m) => ({
    default: m.WorkspaceStudioPage,
  })),
);
const SettingsPage = lazy(() =>
  import("../pages/SettingsPage").then((m) => ({
    default: m.SettingsPage,
  })),
);
const ConnectionsPage = lazy(() =>
  import("../pages/ConnectionsPage").then((m) => ({
    default: m.ConnectionsPage,
  })),
);
const SavedQueriesPage = lazy(() =>
  import("../pages/SavedQueriesPage").then((m) => ({
    default: m.SavedQueriesPage,
  })),
);
const MacrosPage = lazy(() =>
  import("../pages/MacrosPage").then((m) => ({
    default: m.MacrosPage,
  })),
);
const ModelCataloguePage = lazy(() =>
  import("../pages/ModelCataloguePage").then((m) => ({
    default: m.ModelCataloguePage,
  })),
);
const LocalAiPage = lazy(() =>
  import("../pages/LocalAiPage").then((m) => ({
    default: m.LocalAiPage,
  })),
);
const UsageCreditsPage = lazy(() =>
  import("../pages/UsageCreditsPage").then((m) => ({
    default: m.UsageCreditsPage,
  })),
);
const SecurityCenterPage = lazy(() =>
  import("../pages/SecurityCenterPage").then((m) => ({
    default: m.SecurityCenterPage,
  })),
);
const ApiKeyVaultPage = lazy(() =>
  import("../pages/ApiKeyVaultPage").then((m) => ({
    default: m.ApiKeyVaultPage,
  })),
);
const AuditLogsPage = lazy(() =>
  import("../pages/AuditLogsPage").then((m) => ({
    default: m.AuditLogsPage,
  })),
);
const NotFoundPage = lazy(() =>
  import("../features/foundation/NotFoundPage").then((m) => ({
    default: m.NotFoundPage,
  })),
);

const ORBITAL_DARK_PATHS = new Set(["/", "/downloads", "/features", "/login", "/register"]);

function RouteFallback({ dark = false }: { dark?: boolean }) {
  if (dark) {
    return (
      <div
        className="min-h-screen bg-[#08090B]"
        aria-label="Loading page..."
        aria-busy="true"
      />
    );
  }
  return <PageShellSkeleton label="Loading page..." />;
}

function PageTransition({ children }: { children: ReactNode }) {
  const prefersReducedMotion = useReducedMotion();

  if (prefersReducedMotion) {
    return <>{children}</>;
  }

  // Opacity-only crossfade avoids promoting the full viewport into a transformed GPU
  // bitmap layer, preserving crisp Windows DirectWrite ClearType subpixel text on 125%/150% DPI.
  return (
    <motion.div
      className="h-full"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

function NavigationProgressBar({ routeKey }: { routeKey: string }) {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    setVisible(true);
    const timer = window.setTimeout(() => setVisible(false), 780);
    return () => window.clearTimeout(timer);
  }, [routeKey]);

  if (!visible) return null;
  return <div key={routeKey} className="qm-reload-bar" aria-hidden="true" />;
}

function RootEntry() {
  const isDesktop = Boolean(getDesktopBridge());
  const { user, isLocalSession, loading } = useAuth();

  if (!isDesktop) {
    return <LandingPage />;
  }
  if (loading) {
    return <RouteFallback />;
  }
  return <Navigate to={user || isLocalSession ? "/workspaces" : "/login"} replace />;
}

export function AppRoutes() {
  const location = useLocation();
  const isOrbitalDark = ORBITAL_DARK_PATHS.has(location.pathname);
  // Keep /login and /register mounted under one key so toggling tabs never flashes or remounts
  const routeKey =
    location.pathname === "/login" || location.pathname === "/register"
      ? "/auth"
      : location.pathname;

  // Warm lazy workspace/auth/public chunks on idle so route transitions never flash skeletons
  useEffect(() => {
    const warm = () => {
      void import("../pages/DownloadsPage");
      void import("../pages/FeaturesPage");
      void import("../pages/LoginPage");
      void import("../pages/WorkspacesPage");
      void import("../pages/WorkspaceStudioPage");
      void import("../pages/SettingsPage");
    };
    const isDesktop = Boolean(getDesktopBridge());
    if (isDesktop) {
      warm();
      return;
    }
    const id =
      typeof window.requestIdleCallback === "function"
        ? window.requestIdleCallback(warm, { timeout: 1500 })
        : window.setTimeout(warm, 900);
    return () => {
      if (typeof window.cancelIdleCallback === "function" && typeof id === "number") {
        window.cancelIdleCallback(id);
      } else {
        window.clearTimeout(id as number);
      }
    };
  }, []);

  return (
    <div className={isOrbitalDark ? "h-full bg-[#08090B]" : "h-full bg-[var(--qm-bg)]"}>
      <Suspense fallback={<RouteFallback dark={isOrbitalDark} />}>
        <NavigationProgressBar routeKey={routeKey} />
        <AnimatePresence
          mode="wait"
        initial={false}
        onExitComplete={() => {
          const scrollContainer = document.querySelector("[data-app-scroll-container]");
          if (scrollContainer instanceof HTMLElement) {
            if (!location.hash) {
              scrollContainer.scrollTo({ top: 0, left: 0, behavior: "instant" });
            }
          } else {
            window.scrollTo({ top: 0, left: 0, behavior: "instant" });
          }
        }}
      >
        <Routes location={location} key={routeKey}>
          <Route
            path="/"
            element={
              <PageTransition>
                <RootEntry />
              </PageTransition>
            }
          />
          <Route
            path="/login"
            element={
              <PageTransition>
                <LoginPage />
              </PageTransition>
            }
          />
          <Route
            path="/register"
            element={
              <PageTransition>
                <LoginPage initialMode="signup" />
              </PageTransition>
            }
          />
          <Route
            path="/downloads"
            element={
              <PageTransition>
                <DownloadsPage />
              </PageTransition>
            }
          />
          <Route
            path="/features"
            element={
              <PageTransition>
                <FeaturesPage />
              </PageTransition>
            }
          />
          <Route
            path="/workspaces"
            element={
              <PageTransition>
                <RequireAuth>
                  <WorkspacesPage />
                </RequireAuth>
              </PageTransition>
            }
          />
          <Route
            path="/workspaces/:workspaceId"
            element={
              <PageTransition>
                <RequireAuth>
                  <WorkspaceStudioPage />
                </RequireAuth>
              </PageTransition>
            }
          />
          <Route
            path="/settings"
            element={
              <PageTransition>
                <RequireAuth>
                  <SettingsPage />
                </RequireAuth>
              </PageTransition>
            }
          />
          <Route
            path="/connections"
            element={
              <PageTransition>
                <RequireAuth>
                  <ConnectionsPage />
                </RequireAuth>
              </PageTransition>
            }
          />
          <Route
            path="/saved-queries"
            element={
              <PageTransition>
                <RequireAuth>
                  <SavedQueriesPage />
                </RequireAuth>
              </PageTransition>
            }
          />
          <Route
            path="/macros"
            element={
              <PageTransition>
                <RequireAuth>
                  <MacrosPage />
                </RequireAuth>
              </PageTransition>
            }
          />
          <Route
            path="/models"
            element={
              <PageTransition>
                <RequireAuth>
                  <ModelCataloguePage />
                </RequireAuth>
              </PageTransition>
            }
          />
          <Route
            path="/local-ai"
            element={
              <PageTransition>
                <RequireAuth>
                  <LocalAiPage />
                </RequireAuth>
              </PageTransition>
            }
          />
          <Route
            path="/usage"
            element={
              <PageTransition>
                <RequireAuth>
                  <UsageCreditsPage />
                </RequireAuth>
              </PageTransition>
            }
          />
          <Route
            path="/security"
            element={
              <PageTransition>
                <RequireAuth>
                  <SecurityCenterPage />
                </RequireAuth>
              </PageTransition>
            }
          />
          <Route
            path="/vault"
            element={
              <PageTransition>
                <RequireAuth>
                  <ApiKeyVaultPage />
                </RequireAuth>
              </PageTransition>
            }
          />
          <Route
            path="/audit"
            element={
              <PageTransition>
                <RequireAuth>
                  <AuditLogsPage />
                </RequireAuth>
              </PageTransition>
            }
          />
          <Route element={<AppLayout />}>
            <Route
              path="*"
              element={
                <PageTransition>
                  <NotFoundPage />
                </PageTransition>
              }
            />
          </Route>
        </Routes>
      </AnimatePresence>
      </Suspense>
    </div>
  );
}
