import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { PageShellSkeleton } from "../../components/ui/skeleton";
import { useAuth } from "./AuthContext";

export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <PageShellSkeleton label="Verifying session..." />;
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  return <>{children}</>;
}
