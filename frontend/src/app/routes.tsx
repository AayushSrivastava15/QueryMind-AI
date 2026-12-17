import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { AppLayout } from "../components/layout/AppLayout";
import { RequireAuth } from "../features/auth/RequireAuth";
import { LandingPage } from "../pages/LandingPage";

const LoginPage = lazy(() =>
  import("../pages/LoginPage").then((m) => ({ default: m.LoginPage })),
);
const WorkspacesPage = lazy(() =>
  import("../pages/WorkspacesPage").then((m) => ({ default: m.WorkspacesPage })),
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
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#080B12] text-[#929CB2]">
      <Loader2 className="h-5 w-5 animate-spin text-[#8B7CFF]" />
    </div>
  );
}

export function AppRoutes() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route
          path="/workspaces"
          element={
            <RequireAuth>
              <WorkspacesPage />
            </RequireAuth>
          }
        />
        <Route element={<AppLayout />}>
          <Route path="/status" element={<FoundationHomePage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
