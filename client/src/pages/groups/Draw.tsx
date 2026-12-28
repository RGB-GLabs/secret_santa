import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "motion/react";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  Gift,
  History,
  Lock,
  PartyPopper,
  ShieldCheck,
  Shuffle,
  Sparkles,
  UsersRound,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { StatCard } from "@/components/ui/StatCard";
import { Toggle } from "@/components/ui/Toggle";
import { GroupTabs } from "@/components/groups/GroupTabs";
import { GroupAvatar } from "@/components/groups/GroupAvatar";
import { GroupStatusBadge } from "@/components/groups/GroupStatusBadge";
import {
  Skeleton,
  SkeletonCard,
  SkeletonRegion,
  SkeletonStatCard,
} from "@/components/ui/Skeleton";
import {
  DEFAULT_MATCHING_POLICY,
  type DrawHistoryEntry,
  type DrawReadiness,
  type DrawRun,
  type MatchingPolicy,
  type OrganizerAssignmentEntry,
} from "@/types/assignment";
import { GENDER_LABELS, type Gender } from "@/types/participant";
import { useAuthStore } from "@/stores/authStore";
import { useGroupStore } from "@/stores/groupStore";
import * as drawService from "@/services/api/drawService";
import * as assignmentService from "@/services/api/assignmentService";
import { USE_MOCK_SERVICES } from "@/services/api/apiClient";
import { toast } from "@/stores/toastStore";
import { formatDate, formatDateTime } from "@/lib/format";
import { useGroupContext } from "./useGroup";

const CONFETTI_COLORS = ["#922F3E", "#315C49", "#D8C4A9", "#B8505F", "#4D7A63"];

export default function Draw() {
  const { group, participants, isAdmin, loading, notFound } = useGroupContext();
  const user = useAuthStore((s) => s.user);
  const executeDraw = useGroupStore((s) => s.executeDraw);

  const [policy, setPolicy] = useState<MatchingPolicy>(DEFAULT_MATCHING_POLICY);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [readiness, setReadiness] = useState<DrawReadiness | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [existingDraw, setExistingDraw] = useState<DrawRun | null>(null);
  const [organizerPairings, setOrganizerPairings] = useState<OrganizerAssignmentEntry[]>([]);
  const [pairingSearch, setPairingSearch] = useState("");
  const [drawHistory, setDrawHistory] = useState<DrawHistoryEntry[]>([]);
  const [justDrawn, setJustDrawn] = useState<{
    participantCount: number;
    crossGenderMatches: number;
    sameGenderMatches: number;
  } | null>(null);

  useEffect(() => {
    if (!group || !isAdmin) {
      setReadiness(null);
      setExistingDraw(null);
      setLoadFailed(false);
      return;
    }

    let cancelled = false;
    setLoadFailed(false);

    void Promise.all([
      drawService.getDrawReadiness(group, participants, policy).catch(() => null),
      drawService.getDrawForGroup(group.id).catch(() => null),
      user
        ? drawService.getDrawHistoryForUser(user).catch(() => [])
        : Promise.resolve([]),
      user && isAdmin
        ? assignmentService.getOrganizerAssignments(user, group.id).catch(() => [])
        : Promise.resolve([]),
    ]).then(([nextReadiness, nextDraw, nextHistory, nextPairings]) => {
      if (cancelled) return;
      setReadiness(nextReadiness);
      setLoadFailed(!nextReadiness);
      setExistingDraw(nextDraw);
      setDrawHistory(nextHistory);
      setOrganizerPairings(nextDraw ? nextPairings : []);
    });

    return () => {
      cancelled = true;
    };
  }, [group, participants, policy, user, isAdmin, justDrawn, reloadKey]);

  if (loading) return <DrawSkeleton />;

  if (notFound) {
    return (
      <EmptyState
        icon={<Shuffle size={24} />}
        title="Group not found"
        description="This group doesn't exist or you no longer have access to it."
        action={
          <Link to="/groups" className="text-sm font-medium text-wine hover:underline">
            Back to my groups
          </Link>
        }
      />
    );
  }
  if (!group) return null;

  if (!isAdmin) {
    return (
      <div className="mx-auto w-full max-w-6xl space-y-7">
        <Link
          to={`/groups/${group.id}`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-charcoal-soft transition-colors hover:text-wine"
        >
          <ArrowLeft size={15} aria-hidden="true" />
          Back to group
        </Link>
        <EmptyState
          icon={<Shuffle size={24} />}
          title="Administrator only"
          description="The Secret Santa draw is managed by the group administrator."
        />
      </div>
    );
  }
  if (!readiness) {
    if (loadFailed) {
      return (
        <EmptyState
          icon={<AlertTriangle size={24} />}
          title="Could not load draw details"
          description="We couldn't load the readiness data for this group. Please try again."
          action={
            <Button onClick={() => setReloadKey((key) => key + 1)}>Try again</Button>
          }
        />
      );
    }
    return <DrawSkeleton />;
  }

  const handleConfirmDraw = async () => {
    setProcessing(true);
    try {
      const result = await executeDraw(group.id, policy);
      setJustDrawn({
        participantCount: result.participantCount,
        crossGenderMatches: result.crossGenderMatches,
        sameGenderMatches: result.sameGenderMatches,
      });
      setExistingDraw(result.draw);
      setConfirmOpen(false);
      toast.success(
        "Secret Santa draw complete!",
        `${result.participantCount} participants have been matched.`
      );
    } catch (err) {
      toast.error(
        "Could not run draw",
        err instanceof Error ? err.message : "Please check readiness warnings."
      );
    } finally {
      setProcessing(false);
    }
  };

  const genderEntries = (Object.keys(GENDER_LABELS) as Gender[]).filter(
    (g) => readiness.genderDistribution[g] > 0 || g === "male" || g === "female"
  );

  return (
    <div className="mx-auto w-full max-w-6xl space-y-7">
      <Link
        to={`/groups/${group.id}`}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-charcoal-soft transition-colors hover:text-wine"
      >
        <ArrowLeft size={15} aria-hidden="true" />
        Back to {group.name}
      </Link>

      <PageHeader
        title="Draw management"
        subtitle="Check eligibility, configure matching preferences, and run the Secret Santa draw."
        actions={
          <div className="flex items-center gap-2.5">
            <GroupStatusBadge status={group.status} />
            {isAdmin && !existingDraw && (
              <Button
                icon={<Shuffle size={16} />}
                disabled={!readiness.ready}
                onClick={() => setConfirmOpen(true)}
              >
                Run Secret Santa draw
              </Button>
            )}
          </div>
        }
      />

      <GroupTabs isAdmin={isAdmin} />

      {/* Celebration banner after running draw */}
      <AnimatePresence>
        {(justDrawn || existingDraw) && (
          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="relative overflow-hidden rounded-2xl border border-forest/30 bg-forest/10 p-6 shadow-soft"
          >
            {justDrawn && <ConfettiBurst />}
            <div className="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3.5">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-forest text-cream shadow-soft">
                  <PartyPopper size={22} aria-hidden="true" />
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-xl font-semibold text-charcoal">
                      Draw completed
                    </h2>
                    <Badge variant="forest">Assignments locked</Badge>
                  </div>
                  <p className="mt-1 text-sm text-charcoal-soft">
                    {(justDrawn?.participantCount ?? existingDraw?.participantCount ?? 0)}{" "}
                    eligible participants were matched on{" "}
                    {existingDraw ? formatDateTime(existingDraw.executedAt) : "today"}.{" "}
                    {justDrawn?.crossGenderMatches ?? existingDraw?.crossGenderMatches ?? 0}{" "}
                    cross-gender and{" "}
                    {justDrawn?.sameGenderMatches ?? existingDraw?.sameGenderMatches ?? 0}{" "}
                    same-gender pairings.
                  </p>
                </div>
              </div>
              <Link
                to={`/groups/${group.id}`}
                className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-forest px-4 py-2.5 text-sm font-medium text-cream shadow-soft transition-colors hover:bg-forest-dark"
              >
                <Gift size={16} aria-hidden="true" />
                View group overview
              </Link>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Stats */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3" aria-label="Draw readiness metrics">
        <StatCard
          label="Registered"
          value={readiness.totalRegistered}
          icon={<UsersRound size={18} />}
          tone="wine"
        />
        <StatCard
          label="Eligible for draw"
          value={readiness.eligibleCount}
          icon={<CheckCircle2 size={18} />}
          tone="forest"
        />
        <StatCard
          label="Readiness"
          value={
            existingDraw ? "Drawn" : readiness.ready ? "Ready" : "Blocked"
          }
          icon={<Sparkles size={18} />}
          tone={existingDraw || readiness.ready ? "forest" : "wine"}
        />
      </section>

      {/* Warnings & blockers */}
      {readiness.warnings.length > 0 && (
        <section aria-label="Readiness checks" className="space-y-3">
          {readiness.warnings.map((w) => (
            <div
              key={w.code}
              role={w.severity === "blocker" ? "alert" : "status"}
              className={
                w.severity === "blocker"
                  ? "flex items-start gap-3 rounded-2xl border border-wine/30 bg-wine/5 p-4 text-sm text-wine"
                  : "flex items-start gap-3 rounded-2xl border border-beige-dark bg-beige/40 p-4 text-sm text-charcoal"
              }
            >
              <AlertTriangle
                size={18}
                className={
                  w.severity === "blocker"
                    ? "mt-0.5 shrink-0 text-wine"
                    : "mt-0.5 shrink-0 text-wine-soft"
                }
                aria-hidden="true"
              />
              <div>
                <span className="font-semibold">
                  {w.severity === "blocker" ? "Blocker: " : "Heads up: "}
                </span>
                {w.message}
              </div>
            </div>
          ))}
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-5">
        {/* Gender distribution & key dates */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <h2 className="font-display text-lg font-semibold text-charcoal">
              Eligibility & schedule
            </h2>
            <p className="mt-0.5 text-xs text-charcoal-soft">
              Distribution across eligible participants.
            </p>
          </CardHeader>
          <CardBody className="space-y-5">
            <div className="space-y-2.5">
              {genderEntries.map((genderKey) => {
                const count = readiness.genderDistribution[genderKey];
                const pct =
                  readiness.eligibleCount > 0
                    ? Math.round((count / readiness.eligibleCount) * 100)
                    : 0;
                return (
                  <div key={genderKey} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-charcoal">
                        {GENDER_LABELS[genderKey]}
                      </span>
                      <span className="text-charcoal-soft">
                        {count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-beige/60">
                      <div
                        className="h-full rounded-full bg-forest transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <dl className="space-y-2.5 border-t border-beige-dark/50 pt-4 text-sm">
              <div className="flex items-center justify-between gap-2">
                <dt className="flex items-center gap-1.5 text-charcoal-soft">
                  <CalendarClock size={14} className="text-wine" />
                  Registration deadline
                </dt>
                <dd className="font-medium text-charcoal">
                  {formatDateTime(group.registrationDeadline)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="flex items-center gap-1.5 text-charcoal-soft">
                  <Shuffle size={14} className="text-forest" />
                  Draw date & time
                </dt>
                <dd className="font-medium text-charcoal">
                  {formatDateTime(group.drawDate)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="flex items-center gap-1.5 text-charcoal-soft">
                  <Gift size={14} className="text-wine" />
                  Exchange date & time
                </dt>
                <dd className="font-medium text-charcoal">
                  {formatDateTime(group.exchangeDate)}
                </dd>
              </div>
            </dl>
          </CardBody>
        </Card>

        {/* Matching policy */}
        <Card className="lg:col-span-3">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-charcoal">
                  <ShieldCheck size={18} className="text-forest" aria-hidden="true" />
                  Matching policy
                </h2>
                <p className="mt-0.5 text-xs text-charcoal-soft">
                  Weighted bipartite matching guarantees fair, conflict-free pairings.
                </p>
              </div>
              <Badge variant="beige">
                {USE_MOCK_SERVICES ? "Simulation engine" : "Matching engine"}
              </Badge>
            </div>
          </CardHeader>
          <CardBody className="space-y-5">
            <ul className="grid gap-2.5 text-sm sm:grid-cols-2">
              <PolicyPill text="Nobody draws themselves" locked />
              <PolicyPill text="Each giver gets 1 recipient" locked />
              <PolicyPill text="Each recipient gets 1 giver" locked />
              <PolicyPill text="All eligible members matched" locked />
            </ul>

            <div className="space-y-3 rounded-xl border border-beige-dark/60 bg-cream/60 p-4">
              <Toggle
                checked={policy.maximizeCrossGender}
                disabled={!isAdmin || !!existingDraw}
                onChange={(val) =>
                  setPolicy((p) => ({ ...p, maximizeCrossGender: val }))
                }
                label="Maximize cross-gender matching"
                description="Prioritizes cross-gender pairs when assigning matches."
              />
              <div className="border-t border-beige-dark/40 pt-3">
                <Toggle
                  checked={policy.allowSameGenderFallback}
                  disabled={!isAdmin || !!existingDraw}
                  onChange={(val) =>
                    setPolicy((p) => ({ ...p, allowSameGenderFallback: val }))
                  }
                  label="Allow same-gender fallback"
                  description="Permits same-gender matches when gender counts are unequal."
                />
              </div>
            </div>

            {!isAdmin && (
              <p className="text-xs text-charcoal-soft">
                Only the group administrator can adjust matching settings or execute the draw.
              </p>
            )}
          </CardBody>
        </Card>
      </div>

      {/* Organizer Draw Pairings Monitor */}
      {isAdmin && existingDraw && (
        <Card>
          <CardHeader>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-charcoal">
                  <UsersRound size={18} className="text-forest" aria-hidden="true" />
                  Draw pairings (Organizer monitor)
                </h2>
                <p className="mt-0.5 text-xs text-charcoal-soft">
                  Who drew whom for “{group.name}” — visible only to you as group creator.{" "}
                  {organizerPairings.filter((p) => p.isRevealed).length} of{" "}
                  {organizerPairings.length} revealed.
                </p>
              </div>
              <input
                type="search"
                value={pairingSearch}
                onChange={(e) => setPairingSearch(e.target.value)}
                placeholder="Search giver or recipient…"
                aria-label="Search draw pairings"
                className="h-9 w-full rounded-xl border border-beige-dark bg-cream px-3 text-sm text-charcoal placeholder:text-charcoal-faint focus:border-wine focus:outline-none sm:w-64"
              />
            </div>
          </CardHeader>
          <CardBody>
            {organizerPairings.length === 0 ? (
              <p className="py-4 text-sm text-charcoal-soft">
                No pairings recorded for this draw yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[540px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-beige-dark/60 text-xs uppercase tracking-wide text-charcoal-soft">
                      <th className="pb-3 font-medium">Gift giver</th>
                      <th className="pb-3 font-medium">Draws for (recipient)</th>
                      <th className="pb-3 font-medium">Match</th>
                      <th className="pb-3 font-medium">Reveal status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-beige-dark/40">
                    {organizerPairings
                      .filter((pair) => {
                        const q = pairingSearch.trim().toLowerCase();
                        if (!q) return true;
                        return (
                          pair.giverName.toLowerCase().includes(q) ||
                          pair.recipientName.toLowerCase().includes(q)
                        );
                      })
                      .map((pair) => (
                        <tr key={pair.id}>
                          <td className="py-3.5">
                            <p className="font-medium text-charcoal">{pair.giverName}</p>
                            <p className="text-xs text-charcoal-soft">
                              {GENDER_LABELS[pair.giverGender]}
                            </p>
                          </td>
                          <td className="py-3.5">
                            <p className="font-medium text-wine">{pair.recipientName}</p>
                            <p className="text-xs text-charcoal-soft">
                              {GENDER_LABELS[pair.recipientGender]}
                            </p>
                          </td>
                          <td className="py-3.5">
                            <Badge variant={pair.isCrossGender ? "forest" : "beige"}>
                              {pair.isCrossGender ? "Cross-gender" : "Same-gender"}
                            </Badge>
                          </td>
                          <td className="py-3.5 text-xs text-charcoal-soft">
                            {pair.isRevealed ? (
                              <span className="font-medium text-forest">
                                Revealed
                                {pair.revealedAt ? ` · ${formatDateTime(pair.revealedAt)}` : ""}
                              </span>
                            ) : (
                              "Not revealed yet"
                            )}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardBody>
        </Card>
      )}

      {/* Draw History */}
      <Card>
        <CardHeader>
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-charcoal">
            <History size={18} className="text-wine" aria-hidden="true" />
            Draw history
          </h2>
          <p className="mt-0.5 text-xs text-charcoal-soft">
            Summary of completed draws across your groups. Individual pairings remain private.
          </p>
        </CardHeader>
        <CardBody>
          {drawHistory.length === 0 ? (
            <p className="py-4 text-sm text-charcoal-soft">
              No Secret Santa draws have been completed yet across your groups.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[540px] text-left text-sm">
                <thead>
                  <tr className="border-b border-beige-dark/60 text-xs uppercase tracking-wide text-charcoal-soft">
                    <th className="pb-3 font-medium">Group</th>
                    <th className="pb-3 font-medium">Draw date</th>
                    <th className="pb-3 font-medium">Exchange date</th>
                    <th className="pb-3 font-medium">Matched</th>
                    <th className="pb-3 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-beige-dark/40">
                  {drawHistory.map((entry) => (
                    <tr key={entry.drawId}>
                      <td className="py-3.5 font-medium text-charcoal">
                        <Link
                          to={`/groups/${entry.groupId}`}
                          className="inline-flex items-center gap-2 hover:text-wine"
                        >
                          <span className="h-6 w-6 shrink-0 overflow-hidden rounded-lg" aria-hidden="true">
                            <GroupAvatar avatar={entry.groupAvatar} />
                          </span>
                          {entry.groupName}
                        </Link>
                      </td>
                      <td className="py-3.5 text-charcoal-soft">
                        {formatDateTime(entry.executedAt)}
                      </td>
                      <td className="py-3.5 text-charcoal-soft">
                        {formatDate(entry.exchangeDate)}
                      </td>
                      <td className="py-3.5 text-charcoal">
                        {entry.participantCount} participants
                      </td>
                      <td className="py-3.5">
                        <GroupStatusBadge status={entry.groupStatus} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardBody>
      </Card>

      {/* Draw confirmation modal */}
      <Modal
        open={confirmOpen}
        onClose={() => !processing && setConfirmOpen(false)}
        title="Confirm Secret Santa draw"
        description="Please review the details below before generating assignments."
      >
        <div className="space-y-4">
          <dl className="space-y-2.5 rounded-xl border border-beige-dark/60 bg-white/70 p-4 text-sm">
            <div className="flex justify-between">
              <dt className="text-charcoal-soft">Eligible participants</dt>
              <dd className="font-semibold text-charcoal">
                {readiness.eligibleCount}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-charcoal-soft">Cross-gender priority</dt>
              <dd className="font-medium text-charcoal">
                {policy.maximizeCrossGender ? "Enabled" : "Off"}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-charcoal-soft">Same-gender fallback</dt>
              <dd className="font-medium text-charcoal">
                {policy.allowSameGenderFallback ? "Allowed" : "Strict"}
              </dd>
            </div>
          </dl>

          <div className="flex items-start gap-2.5 rounded-xl border border-wine/30 bg-wine/5 p-3.5 text-xs leading-relaxed text-wine">
            <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>
              Once confirmed, assignments are locked for this group and participants
              will be notified immediately. This action cannot easily be reversed.
            </span>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <Button
              variant="outline"
              disabled={processing}
              onClick={() => setConfirmOpen(false)}
            >
              Cancel
            </Button>
            <Button
              loading={processing}
              icon={<Shuffle size={16} />}
              onClick={handleConfirmDraw}
            >
              {processing ? "Matching participants…" : "Confirm & run draw"}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function PolicyPill({ text, locked }: { text: string; locked?: boolean }) {
  return (
    <li className="flex items-center gap-2 rounded-xl border border-beige-dark/60 bg-white/70 px-3 py-2 text-xs font-medium text-charcoal">
      {locked ? (
        <Lock size={13} className="shrink-0 text-forest" aria-hidden="true" />
      ) : (
        <CheckCircle2 size={13} className="shrink-0 text-forest" aria-hidden="true" />
      )}
      {text}
    </li>
  );
}

function ConfettiBurst() {
  const pieces = Array.from({ length: 18 }, (_, i) => ({
    id: i,
    x: (i - 8.5) * 26,
    y: -30 - (i % 4) * 18,
    rotate: (i % 2 === 0 ? 1 : -1) * (120 + i * 25),
    color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
  }));

  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-hidden"
      aria-hidden="true"
    >
      {pieces.map((p) => (
        <motion.span
          key={p.id}
          initial={{ opacity: 1, x: "50%", y: 40, scale: 0.5, rotate: 0 }}
          animate={{
            opacity: 0,
            x: `calc(50% + ${p.x}px)`,
            y: p.y + 110,
            scale: 1,
            rotate: p.rotate,
          }}
          transition={{ duration: 1.4, ease: "easeOut" }}
          className="absolute h-2.5 w-2.5 rounded-sm"
          style={{ backgroundColor: p.color }}
        />
      ))}
    </div>
  );
}

function DrawSkeleton() {
  return (
    <SkeletonRegion
      label="Loading draw management"
      className="mx-auto w-full max-w-6xl space-y-7"
    >
      <Skeleton className="h-4 w-32" />
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-4 w-80 max-w-full" />
        </div>
        <div className="flex gap-2.5">
          <Skeleton className="h-7 w-24 rounded-full" />
          <Skeleton className="h-10 w-48 rounded-xl" />
        </div>
      </div>
      <Skeleton className="h-10 w-full max-w-md rounded-xl" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <SkeletonStatCard />
        <SkeletonStatCard />
        <SkeletonStatCard />
      </div>
      <div className="grid gap-6 lg:grid-cols-5">
        <SkeletonCard lines={5} className="lg:col-span-2" />
        <SkeletonCard lines={6} className="lg:col-span-3" />
      </div>
      <SkeletonCard lines={4} />
    </SkeletonRegion>
  );
}
