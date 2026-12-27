import { useCallback, useEffect, useMemo, useState } from "react";
import { RefreshCw, Search } from "lucide-react";
import {
  fetchRegistrationPayments,
  type AdminRegistrationPayment,
  type RegistrationPaymentStatus,
} from "@/lib/api";

import { SkeletonTable } from "@/components/Skeleton";

type StatusTab = "ALL" | RegistrationPaymentStatus;

const STATUS_LABELS: Record<RegistrationPaymentStatus, string> = {
  PENDING: "Unpaid",
  PENDING_VERIFICATION: "Pending verification",
  PAID: "Paid",
  REJECTED: "Rejected",
};

const STATUS_STYLES: Record<RegistrationPaymentStatus, string> = {
  PENDING: "bg-beige text-charcoal-soft",
  PENDING_VERIFICATION: "bg-wine/10 text-wine",
  PAID: "bg-forest/10 text-forest",
  REJECTED: "bg-wine/15 text-wine",
};

function methodLabel(_value: string): string {
  return "Telebirr";
}

export default function RegistrationPaymentsPage() {
  const [records, setRecords] = useState<AdminRegistrationPayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<StatusTab>("PENDING_VERIFICATION");
  const [query, setQuery] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [banner, setBanner] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchRegistrationPayments({
        status: "ALL",
        from: fromDate ? new Date(`${fromDate}T00:00:00`).toISOString() : undefined,
        to: toDate ? new Date(`${toDate}T23:59:59`).toISOString() : undefined,
        limit: 200,
      });
      setRecords(list);
    } catch (err) {
      setBanner({
        type: "err",
        text: err instanceof Error ? err.message : "Could not load payments.",
      });
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate]);

  useEffect(() => {
    void load();
  }, [load]);

  const counts = useMemo(() => {
    return {
      ALL: records.length,
      PENDING_VERIFICATION: records.filter((r) => r.status === "PENDING_VERIFICATION").length,
      PAID: records.filter((r) => r.status === "PAID").length,
      REJECTED: records.filter((r) => r.status === "REJECTED").length,
      PENDING: records.filter((r) => r.status === "PENDING").length,
    };
  }, [records]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return records.filter((r) => {
      if (tab !== "ALL" && r.status !== tab) return false;
      if (!q) return true;
      const name = `${r.user.firstName} ${r.user.lastName}`.toLowerCase();
      return (
        name.includes(q) ||
        r.user.email.toLowerCase().includes(q) ||
        (r.transactionId ?? "").toLowerCase().includes(q)
      );
    });
  }, [records, tab, query]);

  const tabs: Array<{ id: StatusTab; label: string; count: number }> = [
    {
      id: "PENDING_VERIFICATION",
      label: "Pending verification",
      count: counts.PENDING_VERIFICATION,
    },
    { id: "PAID", label: "Paid", count: counts.PAID },
    { id: "REJECTED", label: "Rejected", count: counts.REJECTED },
    { id: "PENDING", label: "Unpaid", count: counts.PENDING },
    { id: "ALL", label: "All", count: counts.ALL },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold text-charcoal sm:text-3xl">
            Registration Payments
          </h1>
          <p className="mt-1 text-sm text-charcoal-soft">
            Read-only monitoring of 30 ETB registration payments. Verify.ET automatically verifies
            Telebirr transaction IDs and activates accounts — no manual approval is needed.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="inline-flex items-center gap-2 self-start rounded-xl border border-beige-dark bg-white px-4 py-2 text-xs font-semibold text-charcoal shadow-soft hover:bg-beige/40"
        >
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
          Refresh
        </button>
      </div>

      {banner && (
        <div
          role="status"
          className={`rounded-xl border px-4 py-3 text-sm ${
            banner.type === "ok"
              ? "border-forest/30 bg-forest/10 text-forest"
              : "border-wine/30 bg-wine/10 text-wine"
          }`}
        >
          {banner.text}
        </div>
      )}

      {/* Filter bar */}
      <div className="space-y-3 rounded-2xl border border-beige-dark/60 bg-white/80 p-4 shadow-soft">
        <div className="flex flex-wrap gap-2">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                tab === t.id
                  ? "bg-wine text-cream"
                  : "bg-cream text-charcoal-soft hover:bg-beige/70"
              }`}
            >
              <span>{t.label}</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] ${
                  tab === t.id ? "bg-white/20 text-cream" : "bg-beige-dark/50"
                }`}
              >
                {loading && records.length === 0 ? "…" : t.count}
              </span>
            </button>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-4">
          <div className="relative sm:col-span-2">
            <Search
              size={15}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-charcoal-faint"
            />
            <input
              type="text"
              placeholder="Search registrant name, email, or reference…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="h-10 w-full rounded-xl border border-beige-dark bg-cream/60 pl-9 pr-3 text-xs text-charcoal placeholder:text-charcoal-faint focus:border-wine focus:outline-none"
            />
          </div>
          <input
            type="date"
            aria-label="From date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="h-10 rounded-xl border border-beige-dark bg-cream/60 px-3 text-xs text-charcoal focus:border-wine focus:outline-none"
          />
          <input
            type="date"
            aria-label="To date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="h-10 rounded-xl border border-beige-dark bg-cream/60 px-3 text-xs text-charcoal focus:border-wine focus:outline-none"
          />
        </div>
      </div>

      {/* Table */}
      {loading && records.length === 0 ? (
        <SkeletonTable rows={6} columns={6} />
      ) : (
      <div className="overflow-hidden rounded-2xl border border-beige-dark/70 bg-white/85 shadow-soft">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="border-b border-beige-dark/60 bg-cream/70 text-xs uppercase tracking-wider text-charcoal-soft">
              <tr>
                <th className="px-5 py-3.5">Registrant</th>
                <th className="px-5 py-3.5">Amount</th>
                <th className="px-5 py-3.5">Method</th>
                <th className="px-5 py-3.5">Payment reference</th>
                <th className="px-5 py-3.5">Submitted</th>
                <th className="px-5 py-3.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-beige-dark/40">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-center text-sm text-charcoal-soft">
                    {loading
                      ? "Loading registration payments…"
                      : "No payment records match the current filter."}
                  </td>
                </tr>
              ) : (
                filtered.map((r) => (
                  <tr key={r.id} className="hover:bg-cream/50">
                    <td className="px-5 py-4">
                      <p className="font-semibold text-charcoal">
                        {r.user.firstName} {r.user.lastName}
                      </p>
                      <p className="text-xs text-charcoal-soft">{r.user.email}</p>
                    </td>
                    <td className="px-5 py-4 font-semibold text-charcoal">
                      {r.amount} {r.currency}
                    </td>
                    <td className="px-5 py-4 text-xs text-charcoal-soft">
                      {methodLabel(r.paymentMethod)}
                    </td>
                    <td className="px-5 py-4 font-mono text-xs text-charcoal">
                      {r.transactionId ?? "—"}
                    </td>
                    <td className="px-5 py-4 text-xs text-charcoal-soft">
                      {r.submittedAt ? new Date(r.submittedAt).toLocaleString() : "Not submitted"}
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                          STATUS_STYLES[r.status]
                        }`}
                      >
                        {STATUS_LABELS[r.status]}
                      </span>
                      {r.status === "REJECTED" && r.rejectionReason && (
                        <p className="mt-1 max-w-[240px] text-[11px] text-wine">
                          {r.rejectionReason}
                        </p>
                      )}
                      {r.status === "PAID" && r.verifiedAt && (
                        <p className="mt-1 text-[11px] text-charcoal-faint">
                          Verified by Verify.ET {new Date(r.verifiedAt).toLocaleString()}
                        </p>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      )}
    </div>
  );
}
