import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Check, RefreshCw, Search, X } from "lucide-react";
import {
  approveRegistrationPayment,
  fetchRegistrationPayments,
  rejectRegistrationPayment,
  type AdminRegistrationPayment,
  type RegistrationPaymentStatus,
} from "@/lib/api";

type StatusTab = "ALL" | RegistrationPaymentStatus;

const STATUS_LABELS: Record<RegistrationPaymentStatus, string> = {
  PENDING: "Unpaid",
  PENDING_VERIFICATION: "Pending review",
  PAID: "Approved",
  REJECTED: "Rejected",
};

const STATUS_STYLES: Record<RegistrationPaymentStatus, string> = {
  PENDING: "bg-beige text-charcoal-soft",
  PENDING_VERIFICATION: "bg-wine/10 text-wine",
  PAID: "bg-forest/10 text-forest",
  REJECTED: "bg-wine/15 text-wine",
};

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

  const [approveTarget, setApproveTarget] =
    useState<AdminRegistrationPayment | null>(null);
  const [approveNotes, setApproveNotes] = useState("");
  const [rejectTarget, setRejectTarget] =
    useState<AdminRegistrationPayment | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [acting, setActing] = useState(false);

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
      PENDING_VERIFICATION: records.filter(
        (r) => r.status === "PENDING_VERIFICATION"
      ).length,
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

  const handleApprove = async (e: FormEvent) => {
    e.preventDefault();
    if (!approveTarget) return;
    setActing(true);
    setBanner(null);
    try {
      await approveRegistrationPayment(approveTarget.id, approveNotes);
      setBanner({
        type: "ok",
        text: `Approved ${approveTarget.user.email} — account activated and email verification sent.`,
      });
      setApproveTarget(null);
      setApproveNotes("");
      await load();
    } catch (err) {
      setBanner({
        type: "err",
        text: err instanceof Error ? err.message : "Approval failed.",
      });
    } finally {
      setActing(false);
    }
  };

  const handleReject = async (e: FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    setActing(true);
    setBanner(null);
    try {
      await rejectRegistrationPayment(rejectTarget.id, rejectReason);
      setBanner({
        type: "ok",
        text: `Rejected TXN ID for ${rejectTarget.user.email}. They can now resubmit.`,
      });
      setRejectTarget(null);
      setRejectReason("");
      await load();
    } catch (err) {
      setBanner({
        type: "err",
        text: err instanceof Error ? err.message : "Rejection failed.",
      });
    } finally {
      setActing(false);
    }
  };

  const tabs: Array<{ id: StatusTab; label: string; count: number }> = [
    {
      id: "PENDING_VERIFICATION",
      label: "Pending review",
      count: counts.PENDING_VERIFICATION,
    },
    { id: "PAID", label: "Approved", count: counts.PAID },
    { id: "REJECTED", label: "Rejected", count: counts.REJECTED },
    { id: "PENDING", label: "Unpaid", count: counts.PENDING },
    { id: "ALL", label: "All", count: counts.ALL },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold text-charcoal sm:text-3xl">
            30 ETB Telebirr Verifications
          </h1>
          <p className="mt-1 text-sm text-charcoal-soft">
            Verify submitted Telebirr transaction IDs against your Telebirr
            statement before activating user accounts.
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
                {t.count}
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
              placeholder="Search registrant name, email, or Telebirr TXN ID…"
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
      <div className="overflow-hidden rounded-2xl border border-beige-dark/70 bg-white/85 shadow-soft">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-beige-dark/60 bg-cream/70 text-xs uppercase tracking-wider text-charcoal-soft">
              <tr>
                <th className="px-5 py-3.5">Registrant</th>
                <th className="px-5 py-3.5">Amount</th>
                <th className="px-5 py-3.5">Telebirr TXN ID</th>
                <th className="px-5 py-3.5">Submitted</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-beige-dark/40">
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-12 text-center text-sm text-charcoal-soft"
                  >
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
                      <p className="text-xs text-charcoal-soft">
                        {r.user.email}
                      </p>
                    </td>
                    <td className="px-5 py-4 font-semibold text-charcoal">
                      {r.amount} {r.currency}
                    </td>
                    <td className="px-5 py-4 font-mono text-xs text-charcoal">
                      {r.transactionId ?? "—"}
                    </td>
                    <td className="px-5 py-4 text-xs text-charcoal-soft">
                      {r.submittedAt
                        ? new Date(r.submittedAt).toLocaleString()
                        : "Not submitted"}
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
                        <p className="mt-1 max-w-[210px] text-[11px] text-wine">
                          {r.rejectionReason}
                        </p>
                      )}
                      {r.status === "PAID" && r.reviewedByAdmin && (
                        <p className="mt-1 text-[11px] text-charcoal-faint">
                          By {r.reviewedByAdmin.email}
                        </p>
                      )}
                    </td>
                    <td className="px-5 py-4 text-right">
                      {r.status === "PENDING_VERIFICATION" ? (
                        <div className="inline-flex gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setApproveTarget(r);
                              setApproveNotes("");
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-forest px-3 py-1.5 text-xs font-semibold text-cream hover:bg-forest-dark"
                          >
                            <Check size={13} />
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setRejectTarget(r);
                              setRejectReason("");
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-wine/40 px-3 py-1.5 text-xs font-semibold text-wine hover:bg-wine/10"
                          >
                            <X size={13} />
                            Reject
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-charcoal-faint">
                          {r.verifiedAt
                            ? new Date(r.verifiedAt).toLocaleDateString()
                            : "—"}
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Approve modal */}
      {approveTarget && (
        <Modal
          title="Approve 30 ETB Telebirr payment"
          onClose={() => setApproveTarget(null)}
        >
          <p className="text-xs leading-relaxed text-charcoal-soft">
            Confirm you received{" "}
            <strong className="text-charcoal">
              {approveTarget.amount} {approveTarget.currency}
            </strong>{" "}
            in Telebirr with TXN ID{" "}
            <strong className="font-mono text-charcoal">
              {approveTarget.transactionId}
            </strong>{" "}
            for <strong className="text-charcoal">{approveTarget.user.email}</strong>.
          </p>
          <form onSubmit={handleApprove} className="mt-4 space-y-4">
            <div>
              <label className="block text-xs font-medium text-charcoal">
                Verification notes (optional)
              </label>
              <input
                type="text"
                placeholder="e.g. Checked in Telebirr statement"
                value={approveNotes}
                onChange={(e) => setApproveNotes(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-beige-dark bg-cream/60 px-3 text-sm focus:border-wine focus:outline-none"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setApproveTarget(null)}
                className="rounded-xl border border-beige-dark px-4 py-2 text-xs font-semibold text-charcoal"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={acting}
                className="rounded-xl bg-forest px-4 py-2 text-xs font-semibold text-cream hover:bg-forest-dark disabled:opacity-60"
              >
                {acting ? "Approving…" : "Approve & activate user"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Reject modal */}
      {rejectTarget && (
        <Modal
          title="Reject Telebirr transaction ID"
          onClose={() => setRejectTarget(null)}
        >
          <p className="text-xs leading-relaxed text-charcoal-soft">
            Tell{" "}
            <strong className="text-charcoal">{rejectTarget.user.email}</strong>{" "}
            why TXN ID{" "}
            <strong className="font-mono text-charcoal">
              {rejectTarget.transactionId}
            </strong>{" "}
            could not be verified so they can resubmit a valid ID.
          </p>
          <form onSubmit={handleReject} className="mt-4 space-y-4">
            <div>
              <label className="block text-xs font-medium text-charcoal">
                Rejection reason (required)
              </label>
              <input
                type="text"
                required
                minLength={3}
                placeholder="e.g. Transaction ID not found or amount less than 30 ETB"
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-beige-dark bg-cream/60 px-3 text-sm focus:border-wine focus:outline-none"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="rounded-xl border border-beige-dark px-4 py-2 text-xs font-semibold text-charcoal"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={acting}
                className="rounded-xl bg-wine px-4 py-2 text-xs font-semibold text-cream hover:bg-wine-dark disabled:opacity-60"
              >
                {acting ? "Rejecting…" : "Confirm rejection"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/40 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-beige-dark bg-white p-6 shadow-card">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-charcoal">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1 text-charcoal-faint hover:bg-beige/60"
          >
            <X size={16} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
