import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Bell,
  CheckCircle2,
  Download,
  Lock,
  RefreshCw,
  Shield,
  Smartphone,
  UserRound,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Toggle } from "@/components/ui/Toggle";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import {
  DEFAULT_USER_PREFERENCES,
  type UserPreferences,
} from "@/types/user";
import { useAuthStore } from "@/stores/authStore";
import { usePwaInstall } from "@/hooks/usePwaInstall";
import { resetAllMockData } from "@/services/mock/persistence";
import { toast } from "@/stores/toastStore";

export default function Settings() {
  const user = useAuthStore((s) => s.user);
  const updateProfile = useAuthStore((s) => s.updateProfile);
  const { canInstall, installed, promptInstall } = usePwaInstall();

  const [prefs, setPrefs] = useState<UserPreferences>({
    ...DEFAULT_USER_PREFERENCES,
    ...(user?.preferences ?? {}),
  });
  const [saving, setSaving] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  if (!user) return null;

  const togglePref = async (key: keyof UserPreferences, value: boolean) => {
    const next = { ...prefs, [key]: value };
    setPrefs(next);
    setSaving(true);
    try {
      await updateProfile({ preferences: next });
      toast.success("Preference saved", "Your settings were updated.");
    } catch (err) {
      toast.error(
        "Failed to save",
        err instanceof Error ? err.message : "Please try again."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleInstall = async () => {
    const accepted = await promptInstall();
    if (accepted) {
      toast.success("App installed", "Secret Santa is ready on your device.");
    }
  };

  const handleResetDemo = () => {
    resetAllMockData();
    setConfirmReset(false);
    toast.info("Demo data reset", "Reloading fresh mock data…");
    window.setTimeout(() => window.location.reload(), 500);
  };

  return (
    <div className="mx-auto w-full max-w-4xl space-y-7">
      <PageHeader
        title="Settings"
        subtitle="Control notifications, privacy rules, and app installation preferences."
        actions={
          <Link
            to="/profile"
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-beige-dark bg-white/70 px-4 text-sm font-medium text-charcoal transition-colors hover:bg-beige/50"
          >
            <UserRound size={15} aria-hidden="true" />
            Edit profile
          </Link>
        }
      />

      {/* Account summary */}
      <Card>
        <CardHeader>
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-charcoal">
            <Shield size={18} className="text-wine" aria-hidden="true" />
            Account settings
          </h2>
        </CardHeader>
        <CardBody className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-charcoal">{user.fullName}</p>
            <p className="text-xs text-charcoal-soft">{user.email}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={user.emailVerified ? "forest" : "beige"}>
              {user.emailVerified ? "Email verified" : "Email unverified"}
            </Badge>
            <Link
              to="/profile"
              className="rounded-xl border border-beige-dark px-3.5 py-2 text-xs font-medium text-charcoal transition-colors hover:bg-beige/50"
            >
              Manage profile & password
            </Link>
          </div>
        </CardBody>
      </Card>

      {/* Notification preferences */}
      <Card>
        <CardHeader>
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-charcoal">
            <Bell size={18} className="text-forest" aria-hidden="true" />
            Notification preferences
          </h2>
          <p className="mt-0.5 text-xs text-charcoal-soft">
            Choose which alerts appear in your notification center.
          </p>
        </CardHeader>
        <CardBody className="space-y-4">
          <Toggle
            checked={prefs.emailNotifications}
            disabled={saving}
            onChange={(v) => void togglePref("emailNotifications", v)}
            label="Email summaries"
            description="Receive simulated summary updates for major group events."
          />
          <div className="border-t border-beige-dark/40 pt-4">
            <Toggle
              checked={prefs.drawReminders}
              disabled={saving}
              onChange={(v) => void togglePref("drawReminders", v)}
              label="Draw & deadline reminders"
              description="Notify when registration deadlines or Secret Santa draws approach."
            />
          </div>
          <div className="border-t border-beige-dark/40 pt-4">
            <Toggle
              checked={prefs.anonymousChatAlerts}
              disabled={saving}
              onChange={(v) => void togglePref("anonymousChatAlerts", v)}
              label="Anonymous chat alerts"
              description="Alert when your Secret Santa or recipient sends a message."
            />
          </div>
          <div className="border-t border-beige-dark/40 pt-4">
            <Toggle
              checked={prefs.paymentReminders}
              disabled={saving}
              onChange={(v) => void togglePref("paymentReminders", v)}
              label="Payment verification updates"
              description="Alert when participation fees are pending or verified."
            />
          </div>
        </CardBody>
      </Card>

      {/* Privacy settings */}
      <Card>
        <CardHeader>
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-charcoal">
            <Lock size={18} className="text-wine" aria-hidden="true" />
            Privacy settings
          </h2>
          <p className="mt-0.5 text-xs text-charcoal-soft">
            Keep Secret Santa identities protected before gift exchange day.
          </p>
        </CardHeader>
        <CardBody className="space-y-4">
          <Toggle
            checked={prefs.strictAnonymousProfile}
            disabled={saving}
            onChange={(v) => void togglePref("strictAnonymousProfile", v)}
            label="Enforce strict anonymous chat identity"
            description="Hide your name, ID, and account details when messaging your recipient."
          />
          <div className="border-t border-beige-dark/40 pt-4">
            <Toggle
              checked={prefs.hideActivityStatus}
              disabled={saving}
              onChange={(v) => void togglePref("hideActivityStatus", v)}
              label="Hide online / typing presence"
              description="Prevent showing live typing status in anonymous chat threads."
            />
          </div>
        </CardBody>
      </Card>

      {/* PWA Installation */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-charcoal">
                <Smartphone size={18} className="text-forest" aria-hidden="true" />
                Install Secret Santa app (PWA)
              </h2>
              <p className="mt-0.5 text-xs text-charcoal-soft">
                Install on Android, desktop, or iOS for an app-like experience and offline access.
              </p>
            </div>
            {installed ? (
              <Badge variant="forest">
                <CheckCircle2 size={12} aria-hidden="true" />
                Installed
              </Badge>
            ) : canInstall ? (
              <Button
                size="sm"
                icon={<Download size={15} />}
                onClick={() => void handleInstall()}
              >
                Install app
              </Button>
            ) : null}
          </div>
        </CardHeader>
        <CardBody className="grid gap-4 text-xs leading-relaxed text-charcoal-soft sm:grid-cols-3">
          <div className="rounded-xl border border-beige-dark/60 bg-cream/60 p-4">
            <p className="font-semibold text-charcoal">Android (Chrome / Edge)</p>
            <p className="mt-1">
              Tap the browser menu (three dots) and choose{" "}
              <span className="font-medium text-charcoal">Install app</span> or{" "}
              <span className="font-medium text-charcoal">Add to Home screen</span>.
            </p>
          </div>
          <div className="rounded-xl border border-beige-dark/60 bg-cream/60 p-4">
            <p className="font-semibold text-charcoal">Desktop (Chrome / Edge)</p>
            <p className="mt-1">
              Click the install icon in the address bar, or open the browser menu
              and click <span className="font-medium text-charcoal">Install Secret Santa</span>.
            </p>
          </div>
          <div className="rounded-xl border border-beige-dark/60 bg-cream/60 p-4">
            <p className="font-semibold text-charcoal">iPhone / iPad (Safari)</p>
            <p className="mt-1">
              Tap the <span className="font-medium text-charcoal">Share</span> button,
              scroll down, and tap{" "}
              <span className="font-medium text-charcoal">Add to Home Screen</span>.
            </p>
          </div>
        </CardBody>
      </Card>

      {/* Mock QA Reset */}
      <Card>
        <CardBody className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-charcoal">
              Reset local mock data
            </p>
            <p className="text-xs text-charcoal-soft">
              Clears localStorage changes and restores the default seeded groups and accounts.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            icon={<RefreshCw size={15} />}
            onClick={() => setConfirmReset(true)}
          >
            Reset demo data
          </Button>
        </CardBody>
      </Card>

      <ConfirmDialog
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        onConfirm={handleResetDemo}
        title="Reset all mock data?"
        message="This restores the initial seeded groups, participants, draws, and notifications in localStorage."
        confirmLabel="Reset data"
        destructive
      />
    </div>
  );
}
