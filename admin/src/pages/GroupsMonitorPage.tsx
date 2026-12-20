import { useCallback, useEffect, useState } from "react";
import { RefreshCw, UsersRound, Wallet } from "lucide-react";
import { fetchAdminOverview, type AdminOverview } from "@/lib/api";

export default function GroupsMonitorPage() {
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setOverview(await fetchAdminOverview());
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load groups monitor."
      );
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
            Groups & Group Fee Monitor
          </h1>
          <p className="mt-1 text-sm text-charcoal-soft">
            Read-only platform-wide visibility into Secret Santa groups, draws,
            and group participation fees.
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

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-wine/30 bg-wine/10 px-4 py-3 text-sm text-wine"
        >
          {error}
        </div>
      )}

      {overview && (
        <>
          <section className="space-y-3">
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-charcoal">
              <UsersRound size={18} className="text-wine" />
              Recent Groups ({overview.groups.total} total)
            </h2>
            <div className="overflow-hidden rounded-2xl border border-beige-dark/70 bg-white/85 shadow-soft">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] text-left text-sm">
                  <thead className="border-b border-beige-dark/60 bg-cream/70 text-xs uppercase tracking-wider text-charcoal-soft">
                    <tr>
                      <th className="px-5 py-3">Group</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3">Participants</th>
                      <th className="px-5 py-3">Fee</th>
                      <th className="px-5 py-3">Draw</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-beige-dark/40">
                    {overview.recentGroups.length === 0 ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="px-5 py-8 text-center text-sm text-charcoal-soft"
                        >
                          No groups created yet.
                        </td>
                      </tr>
                    ) : (
                      overview.recentGroups.map((g) => (
                        <tr key={g.id} className="hover:bg-cream/50">
                          <td className="px-5 py-3.5">
                            <p className="font-semibold text-charcoal">
                              {g.name}
                            </p>
                            <p className="font-mono text-[11px] text-charcoal-faint">
                              {g.id}
                            </p>
                          </td>
                          <td className="px-5 py-3.5 text-xs font-medium text-charcoal-soft">
                            {g.status} · {g.visibility}
                          </td>
                          <td className="px-5 py-3.5 font-medium">
                            {g.participantCount}
                          </td>
                          <td className="px-5 py-3.5 text-xs font-semibold">
                            {g.participationFee > 0
                              ? `${g.participationFee} ${g.currency}`
                              : "Free"}
                          </td>
                          <td className="px-5 py-3.5">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                g.drawCompleted
                                  ? "bg-forest/10 text-forest"
                                  : "bg-beige text-charcoal-soft"
                              }`}
                            >
                              {g.drawCompleted ? "Completed" : "Pending"}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-charcoal">
              <Wallet size={18} className="text-forest" />
              Recent Group Participation Payments (
              {overview.groupPayments.total} total ·{" "}
              {overview.groupPayments.collectedEtb} ETB verified)
            </h2>
            <div className="overflow-hidden rounded-2xl border border-beige-dark/70 bg-white/85 shadow-soft">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] text-left text-sm">
                  <thead className="border-b border-beige-dark/60 bg-cream/70 text-xs uppercase tracking-wider text-charcoal-soft">
                    <tr>
                      <th className="px-5 py-3">Group</th>
                      <th className="px-5 py-3">Participant</th>
                      <th className="px-5 py-3">Amount</th>
                      <th className="px-5 py-3">TXN Reference</th>
                      <th className="px-5 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-beige-dark/40">
                    {overview.recentGroupPayments.length === 0 ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="px-5 py-8 text-center text-sm text-charcoal-soft"
                        >
                          No group participation payment records yet.
                        </td>
                      </tr>
                    ) : (
                      overview.recentGroupPayments.map((p) => (
                        <tr key={p.id} className="hover:bg-cream/50">
                          <td className="px-5 py-3.5 font-medium text-charcoal">
                            {p.groupName}
                          </td>
                          <td className="px-5 py-3.5 text-charcoal-soft">
                            {p.participantName}
                          </td>
                          <td className="px-5 py-3.5 font-semibold">
                            {p.amount} {p.currency}
                          </td>
                          <td className="px-5 py-3.5 font-mono text-xs text-charcoal">
                            {p.transactionReference ?? "—"}
                          </td>
                          <td className="px-5 py-3.5 text-xs font-semibold">
                            {p.status}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
