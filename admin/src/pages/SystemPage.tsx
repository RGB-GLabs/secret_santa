import { useCallback, useEffect, useState } from "react";
import { Activity, LogOut, RefreshCw, ShieldAlert } from "lucide-react";
import { API_BASE_URL, fetchApiHealth, type ApiHealth } from "@/lib/api";
import { useAdminAuth } from "@/context/AuthContext";
import { Skeleton, SkeletonRegion } from "@/components/Skeleton";

export default function SystemPage() {
  const { admin, logoutAll } = useAdminAuth();
  const [health, setHealth] = useState<{
    ok: boolean;
    message: string;
    data: ApiHealth;
  } | null>(null);
  const [loading, setLoading] = useState(true);

  const check = useCallback(async () => {
    setLoading(true);
    try {
      setHealth(await fetchApiHealth());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void check();
  }, [check]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold text-charcoal sm:text-3xl">
            System & Security Status
          </h1>
          <p className="mt-1 text-sm text-charcoal-soft">
            Backend API connectivity, deployment origin diagnostics, and admin
            session security.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void check()}
          disabled={loading}
          className="inline-flex items-center gap-2 self-start rounded-xl border border-beige-dark bg-white px-4 py-2 text-xs font-semibold text-charcoal shadow-soft hover:bg-beige/40"
        >
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
          Ping /health
        </button>
      </div>

      <div className="rounded-2xl border border-beige-dark/70 bg-white/85 p-6 shadow-soft space-y-4">
        {loading && !health ? (
          <SkeletonRegion label="Checking API health" className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <Skeleton className="h-5 w-44" />
              <Skeleton className="h-6 w-32 rounded-full" />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="space-y-2 rounded-xl bg-cream/70 p-3">
                  <Skeleton className="h-3 w-1/2" />
                  <Skeleton className="h-4 w-3/4" />
                </div>
              ))}
            </div>
          </SkeletonRegion>
        ) : (
        <>
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-charcoal">
            <Activity size={18} className="text-forest" />
            API Endpoint Health
          </h2>
          <span
            className={`rounded-full px-3 py-1 text-xs font-semibold ${
              health?.ok
                ? "bg-forest/10 text-forest"
                : "bg-wine/10 text-wine"
            }`}
          >
            {health?.ok ? "200 OK" : "Degraded / Unreachable"}
          </span>
        </div>

        <dl className="grid gap-3 text-xs sm:grid-cols-2">
          <div className="rounded-xl bg-cream/70 p-3">
            <dt className="text-charcoal-faint">Configured API Base URL</dt>
            <dd className="mt-1 font-mono font-semibold text-charcoal">
              {API_BASE_URL}
            </dd>
          </div>
          <div className="rounded-xl bg-cream/70 p-3">
            <dt className="text-charcoal-faint">Portal Origin (for ADMIN_URL)</dt>
            <dd className="mt-1 font-mono font-semibold text-charcoal">
              {typeof window !== "undefined" ? window.location.origin : "—"}
            </dd>
          </div>
          <div className="rounded-xl bg-cream/70 p-3">
            <dt className="text-charcoal-faint">Database Status</dt>
            <dd className="mt-1 font-semibold text-charcoal">
              {health?.data.database ?? "—"}
            </dd>
          </div>
          <div className="rounded-xl bg-cream/70 p-3">
            <dt className="text-charcoal-faint">Last Checked</dt>
            <dd className="mt-1 font-semibold text-charcoal">
              {health?.data.timestamp
                ? new Date(health.data.timestamp).toLocaleString()
                : "—"}
            </dd>
          </div>
        </dl>
        </>
        )}
      </div>

      <div className="rounded-2xl border border-wine/25 bg-white/85 p-6 shadow-soft">
        <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-charcoal">
          <ShieldAlert size={18} className="text-wine" />
          Admin Session Security
        </h2>
        <p className="mt-1 text-xs text-charcoal-soft">
          Signed in as <strong className="text-charcoal">{admin?.email}</strong>.
          Revoking all sessions signs you out across every device immediately.
        </p>
        <button
          type="button"
          onClick={() => void logoutAll()}
          className="mt-4 inline-flex items-center gap-2 rounded-xl border border-wine/40 px-4 py-2 text-xs font-semibold text-wine hover:bg-wine/10"
        >
          <LogOut size={14} />
          Sign out all sessions
        </button>
      </div>
    </div>
  );
}
