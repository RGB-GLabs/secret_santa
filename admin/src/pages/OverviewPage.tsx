import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Clock,
  RefreshCw,
  Smartphone,
  UsersRound,
  Wallet,
} from "lucide-react";
import { fetchAdminOverview, fetchApiHealth, type AdminOverview, type ApiHealth } from "@/lib/api";
import {
  Skeleton,
  SkeletonKpiCard,
  SkeletonPanel,
  SkeletonRegion,
} from "@/components/Skeleton";

export default function OverviewPage() {
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [health, setHealth] = useState<{ ok: boolean; data: ApiHealth } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ov, hl] = await Promise.all([
        fetchAdminOverview(),
        fetchApiHealth().catch(() => null),
      ]);
      setOverview(ov);
      if (hl) setHealth({ ok: hl.ok, data: hl.data });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load platform overview.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold text-charcoal sm:text-3xl">
            Platform Overview
          </h1>
          <p className="mt-1 text-sm text-charcoal-soft">
            Live registration payments, user activations, groups, and Telebirr revenue monitoring.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="inline-flex items-center gap-2 self-start rounded-xl border border-beige-dark bg-white px-4 py-2 text-xs font-semibold text-charcoal shadow-soft hover:bg-beige/40 disabled:opacity-60"
        >
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
          Refresh metrics
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-wine/30 bg-wine/10 px-4 py-3 text-sm text-wine"
        >
          {error}
        </div>
      )}

      {loading && !overview ? (
        <OverviewSkeleton />
      ) : overview ? (
        <>
          {/* Receiving accounts & health strip */}
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-2xl border border-beige-dark/70 bg-white/85 p-5 shadow-soft">
              <div className="flex items-center justify-between">
                <p className="flex items-center gap-2 text-sm font-semibold text-charcoal">
                  <Smartphone size={16} className="text-wine" />
                  Active Telebirr Receiving Account
                </p>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    overview.telebirrConfig.requireRegistrationPayment
                      ? "bg-forest/10 text-forest"
                      : "bg-beige text-charcoal-soft"
                  }`}
                >
                  {overview.telebirrConfig.requireRegistrationPayment
                    ? `${overview.telebirrConfig.registrationFeeEtb} ETB Required`
                    : "Registration Fee Disabled"}
                </span>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3 rounded-xl border border-beige-dark/50 bg-cream/70 p-3 text-xs">
                <div>
                  <span className="text-charcoal-faint">Account Name</span>
                  <p className="mt-0.5 font-semibold text-charcoal">
                    {overview.telebirrConfig.accountName}
                  </p>
                </div>
                <div>
                  <span className="text-charcoal-faint">Telebirr Number</span>
                  <p className="mt-0.5 font-mono font-semibold text-charcoal">
                    {overview.telebirrConfig.accountNumber}
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-beige-dark/70 bg-white/85 p-5 shadow-soft">
              <div className="flex items-center justify-between">
                <p className="flex items-center gap-2 text-sm font-semibold text-charcoal">
                  <Activity size={16} className="text-forest" />
                  Backend API & Database
                </p>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    health?.ok ? "bg-forest/10 text-forest" : "bg-wine/10 text-wine"
                  }`}
                >
                  {health?.ok ? "Healthy" : "Check Required"}
                </span>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3 rounded-xl border border-beige-dark/50 bg-cream/70 p-3 text-xs">
                <div>
                  <span className="text-charcoal-faint">Database</span>
                  <p className="mt-0.5 font-semibold text-charcoal">
                    {health?.data.database ?? "connected"}
                  </p>
                </div>
                <div>
                  <span className="text-charcoal-faint">Environment</span>
                  <p className="mt-0.5 font-semibold text-charcoal">
                    {health?.data.environment ?? "server"}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* KPI Grid */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <KpiCard
              label="Pending 30 ETB Verification"
              value={overview.registrationPayments.pendingVerification}
              sub={`${overview.registrationPayments.pending} awaiting reference submission`}
              icon={<Clock size={18} />}
              tone="wine"
            />
            <KpiCard
              label="Registration Revenue"
              value={`${overview.registrationPayments.collectedEtb} ETB`}
              sub={`${overview.registrationPayments.paid} verified · ${overview.registrationPayments.rejected} rejected`}
              icon={<CheckCircle2 size={18} />}
              tone="forest"
            />
            <KpiCard
              label="Platform Users"
              value={overview.users.total}
              sub={`${overview.users.active} active · ${overview.users.emailVerified} email verified`}
              icon={<UsersRound size={18} />}
              tone="beige"
            />
            <KpiCard
              label="Groups & Draws"
              value={`${overview.groups.total} groups`}
              sub={`${overview.groups.totalParticipants} participants · ${overview.groups.completedDraws} draws`}
              icon={<Wallet size={18} />}
              tone="beige"
            />
          </div>

          {/* Action Banner */}
          <div className="flex flex-col justify-between gap-4 rounded-2xl border border-wine/25 bg-wine/5 p-5 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-display text-lg font-semibold text-charcoal">
                {overview.registrationPayments.pendingVerification > 0
                  ? `${overview.registrationPayments.pendingVerification} payment(s) awaiting Verify.ET verification`
                  : "Verify.ET verification queue is up to date"}
              </h2>
              <p className="mt-0.5 text-xs text-charcoal-soft">
                Verify.ET automatically checks each submitted Telebirr transaction ID and activates
                accounts. This console is read-only monitoring.
              </p>
            </div>
            <Link
              to="/registration-payments"
              className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-wine px-4 py-2.5 text-xs font-semibold text-cream shadow-soft hover:bg-wine-dark"
            >
              Open payment monitor
              <ArrowRight size={14} />
            </Link>
          </div>
        </>
      ) : null}
    </div>
  );
}

function OverviewSkeleton() {
  return (
    <SkeletonRegion label="Loading platform overview" className="space-y-6">
      <div className="grid gap-4 lg:grid-cols-2">
        <SkeletonPanel lines={2} />
        <SkeletonPanel lines={2} />
      </div>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <SkeletonKpiCard />
        <SkeletonKpiCard />
        <SkeletonKpiCard />
        <SkeletonKpiCard />
      </div>
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-wine/25 bg-wine/5 p-5 sm:flex-row sm:items-center">
        <div className="w-full space-y-2">
          <Skeleton className="h-5 w-1/2" />
          <Skeleton className="h-3.5 w-3/4" />
        </div>
        <Skeleton className="h-9 w-40 shrink-0 rounded-xl" />
      </div>
    </SkeletonRegion>
  );
}

function KpiCard({
  label,
  value,
  sub,
  icon,
  tone,
}: {
  label: string;
  value: string | number;
  sub: string;
  icon: React.ReactNode;
  tone: "wine" | "forest" | "beige";
}) {
  const badgeTone =
    tone === "wine"
      ? "bg-wine/10 text-wine"
      : tone === "forest"
      ? "bg-forest/10 text-forest"
      : "bg-beige text-charcoal";

  return (
    <div className="rounded-2xl border border-beige-dark/60 bg-white/85 p-5 shadow-soft">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-charcoal-soft">{label}</span>
        <span className={`flex h-8 w-8 items-center justify-center rounded-xl ${badgeTone}`}>
          {icon}
        </span>
      </div>
      <p className="mt-3 font-display text-2xl font-semibold text-charcoal">{value}</p>
      <p className="mt-1 text-[11px] text-charcoal-faint">{sub}</p>
    </div>
  );
}
