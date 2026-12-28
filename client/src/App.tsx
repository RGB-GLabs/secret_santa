import { useEffect } from "react";
import { Route, Routes } from "react-router-dom";
import { RequireAuth, RedirectIfAuthenticated } from "@/components/routing/guards";
import { AppLayout } from "@/components/layout/AppLayout";
import { Toaster } from "@/components/ui/Toast";
import { useAuthStore } from "@/stores/authStore";

import Landing from "@/pages/Landing";
import Login from "@/pages/auth/Login";
import Register from "@/pages/auth/Register";
import RegistrationPayment from "@/pages/auth/RegistrationPayment";
import ForgotPassword from "@/pages/auth/ForgotPassword";
import ResetPassword from "@/pages/auth/ResetPassword";
import VerifyEmail from "@/pages/auth/VerifyEmail";
import Dashboard from "@/pages/Dashboard";
import Groups from "@/pages/groups/Groups";
import CreateGroup from "@/pages/groups/CreateGroup";
import GroupDetail from "@/pages/groups/GroupDetail";
import Participants from "@/pages/groups/Participants";
import Invitations from "@/pages/groups/Invitations";
import Draw from "@/pages/groups/Draw";
import Assignment from "@/pages/groups/Assignment";
import GroupSettings from "@/pages/groups/GroupSettings";
import Chat from "@/pages/chat/Chat";
import Join from "@/pages/Join";
import InvitationsInbox from "@/pages/InvitationsInbox";
import Profile from "@/pages/protected/Profile";
import Settings from "@/pages/Settings";
import Notifications from "@/pages/protected/Notifications";
import AdminRegistrationPayments from "@/pages/protected/AdminRegistrationPayments";
import PrivacyPolicy from "@/pages/PrivacyPolicy";
import TermsOfService from "@/pages/TermsOfService";
import NotFound from "@/pages/NotFound";

export default function App() {
  const initialize = useAuthStore((s) => s.initialize);

  // Restore the mock session once on startup.
  useEffect(() => {
    void initialize();
  }, [initialize]);

  // The inline splash in index.html covers the blank page while the bundle
  // loads. Fade it away once React has committed its first screen so the
  // in-app loading spinner (or the page itself) takes over seamlessly.
  useEffect(() => {
    const splash = document.getElementById("app-splash");
    if (!splash) return;

    let fadeTimer: number | undefined;
    let removeTimer: number | undefined;
    const frame = window.requestAnimationFrame(() => {
      fadeTimer = window.setTimeout(() => {
        splash.classList.add("app-splash--hidden");
        splash.setAttribute("aria-hidden", "true");
        removeTimer = window.setTimeout(() => splash.remove(), 380);
      }, 130);
    });

    return () => {
      window.cancelAnimationFrame(frame);
      if (fadeTimer) window.clearTimeout(fadeTimer);
      if (removeTimer) window.clearTimeout(removeTimer);
    };
  }, []);

  return (
    <>
      <Routes>
        {/* Public */}
        <Route path="/" element={<Landing />} />
        <Route
          path="/login"
          element={
            <RedirectIfAuthenticated>
              <Login />
            </RedirectIfAuthenticated>
          }
        />
        <Route
          path="/register"
          element={
            <RedirectIfAuthenticated>
              <Register />
            </RedirectIfAuthenticated>
          }
        />
        <Route
          path="/register/payment"
          element={
            <RedirectIfAuthenticated>
              <RegistrationPayment />
            </RedirectIfAuthenticated>
          }
        />
        <Route
          path="/forgot-password"
          element={
            <RedirectIfAuthenticated>
              <ForgotPassword />
            </RedirectIfAuthenticated>
          }
        />
        <Route
          path="/reset-password"
          element={
            <RedirectIfAuthenticated>
              <ResetPassword />
            </RedirectIfAuthenticated>
          }
        />
        <Route path="/verify-email" element={<VerifyEmail />} />
        <Route path="/privacy-policy" element={<PrivacyPolicy />} />
        <Route path="/terms-of-service" element={<TermsOfService />} />

        {/* Protected */}
        <Route
          element={
            <RequireAuth>
              <AppLayout />
            </RequireAuth>
          }
        >
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/groups" element={<Groups />} />
          <Route path="/groups/create" element={<CreateGroup />} />
          <Route path="/groups/:groupId" element={<GroupDetail />} />
          <Route path="/groups/:groupId/participants" element={<Participants />} />
          <Route path="/groups/:groupId/invitations" element={<Invitations />} />
          <Route path="/groups/:groupId/draw" element={<Draw />} />
          <Route path="/groups/:groupId/assignment" element={<Assignment />} />
          <Route path="/groups/:groupId/chat" element={<Chat />} />
          <Route path="/groups/:groupId/settings" element={<GroupSettings />} />
          <Route path="/chat" element={<Chat />} />
          <Route path="/invitations" element={<InvitationsInbox />} />
          <Route path="/join" element={<Join />} />
          <Route path="/join/:invitationCode" element={<Join />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/notifications" element={<Notifications />} />
          <Route path="/admin/payments" element={<AdminRegistrationPayments />} />
        </Route>

        <Route path="*" element={<NotFound />} />
      </Routes>
      <Toaster />
    </>
  );
}
