import { lazy, Suspense, type ReactNode } from "react";
import { Route, Routes, useLocation } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { AppLayout } from "../components/layout/AppLayout";
import { PageShellSkeleton } from "../components/ui/skeleton";
import { RequireAuth } from "../features/auth/RequireAuth";
import { LandingPage } from "../pages/LandingPage";

const LoginPage = lazy(() =>
  import("../pages/LoginPage").then((m) => ({ default: m.LoginPage })),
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
const FoundationHomePage = lazy(() =>
  import("../features/foundation/FoundationHomePage").then((m) => ({
    default: m.FoundationHomePage,
  })),
);
const NotFoundPage = lazy(() =>
  import("../features/foundation/NotFoundPage").then((m) => ({
    default: m.NotFoundPage,
  })),
);

function RouteFallback() {
  return <PageShellSkeleton label="Loading page..." />;
}

function PageTransition({ children }: { children: ReactNode }) {
  const prefersReducedMotion = useReducedMotion();

  if (prefersReducedMotion) {
    return <>{children}</>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
    >
      {children}
    </motion.div>
  );
}

export function AppRoutes() {
  const location = useLocation();

  return (
    <Suspense fallback={<RouteFallback />}>
      <AnimatePresence
        mode="wait"
        initial={false}
        onExitComplete={() => {
          window.scrollTo({ top: 0, left: 0, behavior: "instant" });
        }}
      >
        <Routes location={location} key={location.pathname}>
          <Route
            path="/"
            element={
              <PageTransition>
                <LandingPage />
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
          <Route element={<AppLayout />}>
            <Route
              path="/status"
              element={
                <PageTransition>
                  <FoundationHomePage />
                </PageTransition>
              }
            />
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
  );
}
