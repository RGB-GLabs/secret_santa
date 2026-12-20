import { Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAdminAuth } from "@/context/AuthContext";
import { AdminLayout } from "@/components/AdminLayout";
import LoginPage from "@/pages/LoginPage";
import OverviewPage from "@/pages/OverviewPage";
import RegistrationPaymentsPage from "@/pages/RegistrationPaymentsPage";
import GroupsMonitorPage from "@/pages/GroupsMonitorPage";
import SystemPage from "@/pages/SystemPage";

function RequireAdmin({ children }: { children: React.ReactNode }) {
  const { admin, initializing } = useAdminAuth();

  if (initializing) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-cream text-sm text-charcoal-soft">
        Checking administrator session…
      </div>
    );
  }

  if (!admin) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
}

function RedirectIfAdmin({ children }: { children: React.ReactNode }) {
  const { admin, initializing } = useAdminAuth();
  if (initializing) return null;
  if (admin) return <Navigate to="/" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route
          path="/login"
          element={
            <RedirectIfAdmin>
              <LoginPage />
            </RedirectIfAdmin>
          }
        />
        <Route
          element={
            <RequireAdmin>
              <AdminLayout />
            </RequireAdmin>
          }
        >
          <Route path="/" element={<OverviewPage />} />
          <Route
            path="/registration-payments"
            element={<RegistrationPaymentsPage />}
          />
          <Route path="/groups" element={<GroupsMonitorPage />} />
          <Route path="/system" element={<SystemPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthProvider>
  );
}
