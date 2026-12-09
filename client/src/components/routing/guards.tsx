import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuthStore } from "@/stores/authStore";
import { FullScreenSpinner } from "@/components/ui/Spinner";

/** Blocks access unless the user is authenticated. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const status = useAuthStore((s) => s.status);
  const initializing = useAuthStore((s) => s.initializing);
  const location = useLocation();

  if (initializing) return <FullScreenSpinner />;

  if (status !== "authenticated") {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }
  return <>{children}</>;
}

/** Keeps signed-in users away from login/register-style pages. */
export function RedirectIfAuthenticated({ children }: { children: ReactNode }) {
  const status = useAuthStore((s) => s.status);
  const initializing = useAuthStore((s) => s.initializing);

  if (initializing) return <FullScreenSpinner />;

  if (status === "authenticated") {
    return <Navigate to="/dashboard" replace />;
  }
  return <>{children}</>;
}
