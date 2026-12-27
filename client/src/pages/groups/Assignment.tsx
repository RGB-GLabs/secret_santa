import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "motion/react";
import {
  ArrowLeft,
  CalendarClock,
  Gift,
  Heart,
  Lock,
  MessageCircle,
  Sparkles,
  UserRound,
  Wallet,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { Badge } from "@/components/ui/Badge";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Countdown } from "@/components/ui/Countdown";
import { Modal } from "@/components/ui/Modal";
import { GroupTabs } from "@/components/groups/GroupTabs";
import { GiftPreferencesForm } from "@/components/preferences/GiftPreferencesForm";
import { GENDER_LABELS } from "@/types/participant";
import type { MyAssignmentView } from "@/types/assignment";
import type { GiftPreferences } from "@/types/preferences";
import { useAuthStore } from "@/stores/authStore";
import { useGroupStore } from "@/stores/groupStore";
import * as assignmentService from "@/services/api/assignmentService";
import * as preferencesService from "@/services/api/preferencesService";
import { toast } from "@/stores/toastStore";
import { formatBudget, formatDate } from "@/lib/format";
import {
  Skeleton,
  SkeletonCard,
  SkeletonRegion,
} from "@/components/ui/Skeleton";
import { useGroupContext } from "./useGroup";

const CONFETTI_COLORS = ["#922F3E", "#315C49", "#D8C4A9", "#B8505F", "#4D7A63"];

export default function Assignment() {
  const { group, isAdmin, loading, notFound } = useGroupContext();
  const user = useAuthStore((s) => s.user);
  const revealAssignment = useGroupStore((s) => s.revealAssignment);

  const [assignment, setAssignment] = useState<MyAssignmentView | null>(null);
  const [assignmentLoading, setAssignmentLoading] = useState(true);
  const [prefsLoading, setPrefsLoading] = useState(false);
  const [revealing, setRevealing] = useState(false);
  const [justRevealed, setJustRevealed] = useState(false);
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [recipientPrefs, setRecipientPrefs] = useState<GiftPreferences | null>(null);

  useEffect(() => {
    if (!group || !user) {
      setAssignment(null);
      setAssignmentLoading(false);
      return;
    }

    let cancelled = false;
    setAssignmentLoading(true);
    void assignmentService
      .getMyAssignment(user, group.id)
      .then((res) => {
        if (!cancelled) setAssignment(res);
      })
      .catch(() => {
        if (!cancelled) setAssignment(null);
      })
      .finally(() => {
        if (!cancelled) setAssignmentLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [group, user, justRevealed]);

  useEffect(() => {
    if (!group || !user || !assignment?.isRevealed) {
      setRecipientPrefs(null);
      setPrefsLoading(false);
      return;
    }

    let cancelled = false;
    setPrefsLoading(true);
    void preferencesService
      .getRecipientPreferencesForGiver(user, group.id)
      .then((prefs) => {
        if (!cancelled) setRecipientPrefs(prefs);
      })
      .catch(() => {
        if (!cancelled) setRecipientPrefs(null);
      })
      .finally(() => {
        if (!cancelled) setPrefsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [group, user, assignment?.isRevealed]);

  if (loading || (assignmentLoading && !assignment)) {
    return <AssignmentSkeleton />;
  }

  if (notFound) {
    return (
      <EmptyState
        icon={<Gift size={24} />}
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
  if (!group || !user) return null;

  const drawDone =
    group.status === "draw_completed" || group.status === "exchange_completed";

  const revealLockedUntil =
    assignment &&
    !assignment.isRevealed &&
    assignment.revealAvailableAt &&
    new Date(assignment.revealAvailableAt) > new Date()
      ? assignment.revealAvailableAt
      : null;

  const handleReveal = async () => {
    setRevealing(true);
    try {
      const updated = await revealAssignment(group.id);
      if (updated) {
        setAssignment(updated);
        setJustRevealed(true);
        toast.success(
          "Your Secret Santa match is revealed!",
          `You're gifting ${updated.recipientName ?? "your match"}.`
        );
      }
    } catch (err) {
      toast.error(
        "Cannot reveal assignment yet",
        err instanceof Error ? err.message : "Please try again later."
      );
    } finally {
      setRevealing(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-5xl space-y-7">
      <Link
        to={`/groups/${group.id}`}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-charcoal-soft transition-colors hover:text-wine"
      >
        <ArrowLeft size={15} aria-hidden="true" />
        Back to {group.name}
      </Link>

      <PageHeader
        title="My Secret Santa assignment"
        subtitle={`Private match view for ${group.name}. Only you can see who you are gifting.`}
        actions={
          <Button
            variant="outline"
            size="sm"
            icon={<Heart size={15} />}
            onClick={() => setPrefsOpen(true)}
          >
            My gift preferences
          </Button>
        }
      />

      <GroupTabs isAdmin={isAdmin} />

      {/* Draw not completed yet */}
      {!drawDone || !assignment ? (
        <Card>
          <CardBody className="py-12 text-center">
            <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-wine/10 text-wine">
              <Gift size={30} aria-hidden="true" />
            </span>
            <h2 className="mt-5 font-display text-2xl font-semibold text-charcoal">
              {drawDone
                ? "No assignment for your account"
                : "Your Secret Santa hasn't been drawn yet"}
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-charcoal-soft">
              {drawDone
                ? "You were not included in this group's draw eligibility pool."
                : "Once the organizer completes the draw, return here to unwrap your mystery gift card and discover who you're gifting."}
            </p>
            {!drawDone && (
              <div className="mt-6 inline-flex items-center gap-3 rounded-xl border border-beige-dark/60 bg-cream px-5 py-3 text-sm">
                <CalendarClock size={16} className="text-wine" aria-hidden="true" />
                <span className="text-charcoal-soft">Scheduled draw:</span>
                <Countdown target={group.drawDate} className="font-semibold text-charcoal" />
              </div>
            )}
          </CardBody>
        </Card>
      ) : !assignment.isRevealed ? (
        /* Pre-reveal mystery gift card */
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative overflow-hidden rounded-3xl border border-wine/25 bg-gradient-to-br from-wine/10 via-cream to-forest/10 p-8 text-center shadow-card sm:p-12"
        >
          <motion.div
            animate={
              revealing
                ? { rotate: [-6, 6, -8, 8, 0], scale: [1, 1.12, 1.05, 1.15, 1] }
                : { y: [0, -6, 0] }
            }
            transition={{
              duration: revealing ? 0.8 : 3.2,
              repeat: revealing ? 0 : Infinity,
              ease: "easeInOut",
            }}
            className="mx-auto flex h-24 w-24 items-center justify-center rounded-3xl bg-wine text-cream shadow-card"
          >
            <Gift size={42} strokeWidth={1.6} aria-hidden="true" />
          </motion.div>

          <Badge variant="wine" className="mt-6">
            <Lock size={11} aria-hidden="true" />
            Sealed assignment
          </Badge>

          <h2 className="mt-4 font-display text-3xl font-semibold text-charcoal">
            Your match is waiting inside
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-charcoal-soft">
            Click below when you're ready to unwrap your Secret Santa recipient
            for <strong className="text-charcoal">{group.name}</strong>.
          </p>

          <div className="mt-7 flex flex-col items-center justify-center gap-3">
            {revealLockedUntil && (
              <div className="inline-flex items-center gap-2 rounded-xl border border-beige-dark/60 bg-white/80 px-4 py-2 text-xs text-charcoal-soft">
                <CalendarClock size={14} className="text-wine" aria-hidden="true" />
                <span>Opens on {formatDate(revealLockedUntil)}:</span>
                <Countdown target={revealLockedUntil} className="font-semibold text-charcoal" />
              </div>
            )}
            <Button
              size="lg"
              loading={revealing}
              disabled={Boolean(revealLockedUntil)}
              icon={<Sparkles size={17} />}
              onClick={handleReveal}
            >
              {revealLockedUntil
                ? "Scheduled reveal locked"
                : revealing
                  ? "Unwrapping…"
                  : "Reveal my recipient"}
            </Button>
          </div>
        </motion.div>
      ) : (
        /* Post-reveal recipient details */
        <AnimatePresence>
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.4 }}
            className="space-y-6"
          >
            <div className="relative overflow-hidden rounded-3xl border border-forest/30 bg-white/80 p-7 shadow-card sm:p-9">
              {justRevealed && <RevealConfetti />}
              <div className="relative z-10 flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-2">
                  <Badge variant="forest">
                    <Sparkles size={11} aria-hidden="true" />
                    You are gifting
                  </Badge>
                  <h2 className="font-display text-3xl font-semibold text-charcoal">
                    {assignment.recipientName}
                  </h2>
                  <div className="flex flex-wrap items-center gap-4 pt-1 text-sm text-charcoal-soft">
                    <span className="inline-flex items-center gap-1.5">
                      <UserRound size={15} className="text-forest" aria-hidden="true" />
                      {GENDER_LABELS[assignment.recipientGender ?? "undisclosed"]}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Wallet size={15} className="text-wine" aria-hidden="true" />
                      Budget: {formatBudget(group.budgetMin, group.budgetMax, group.currency)}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <CalendarClock size={15} className="text-forest" aria-hidden="true" />
                      Exchange: {formatDate(group.exchangeDate)}
                    </span>
                  </div>
                </div>

                <ButtonLink
                  to={`/groups/${group.id}/chat`}
                  size="lg"
                  icon={<MessageCircle size={17} />}
                >
                  Open anonymous chat
                </ButtonLink>
              </div>
            </div>

            {/* Recipient Gift Preferences */}
            <Card>
              <CardHeader>
                <h3 className="flex items-center gap-2 font-display text-lg font-semibold text-charcoal">
                  <Heart size={18} className="text-wine" aria-hidden="true" />
                  {assignment.recipientName}'s gift preferences
                </h3>
                <p className="mt-0.5 text-xs text-charcoal-soft">
                  Shared privately with you as their assigned Secret Santa.
                </p>
              </CardHeader>
              <CardBody>
                {prefsLoading ? (
                  <div className="grid gap-4 sm:grid-cols-2">
                    {Array.from({ length: 5 }).map((_, idx) => (
                      <div
                        key={idx}
                        className="space-y-2 rounded-xl border border-beige-dark/50 bg-cream/60 p-3.5"
                      >
                        <Skeleton className="h-3 w-28" />
                        <Skeleton className="h-4 w-3/4" />
                      </div>
                    ))}
                  </div>
                ) : !recipientPrefs ? (
                  <div className="flex flex-col items-start justify-between gap-4 rounded-xl border border-beige-dark/60 bg-cream/60 p-5 sm:flex-row sm:items-center">
                    <p className="text-sm text-charcoal-soft">
                      {assignment.recipientName} hasn't filled out their gift
                      preferences yet. Ask them anonymously in chat!
                    </p>
                    <ButtonLink
                      to={`/groups/${group.id}/chat`}
                      variant="outline"
                      size="sm"
                      icon={<MessageCircle size={15} />}
                    >
                      Ask anonymously
                    </ButtonLink>
                  </div>
                ) : (
                  <dl className="grid gap-4 text-sm sm:grid-cols-2">
                    <PrefField
                      label="Favorite colors"
                      value={
                        recipientPrefs.favoriteColors.length > 0
                          ? recipientPrefs.favoriteColors.join(", ")
                          : "No preference specified"
                      }
                    />
                    <PrefField
                      label="Favorite categories"
                      value={
                        recipientPrefs.favoriteCategories.length > 0
                          ? recipientPrefs.favoriteCategories.join(", ")
                          : "Open to anything"
                      }
                    />
                    <PrefField
                      label="Hobbies & interests"
                      value={recipientPrefs.hobbies || "—"}
                    />
                    <PrefField
                      label="Dietary / gift notes"
                      value={recipientPrefs.dietaryNotes || "None listed"}
                    />
                    <PrefField
                      label="Would love to receive"
                      value={recipientPrefs.loveToReceive || "—"}
                      full
                    />
                    <PrefField
                      label="Prefer not to receive"
                      value={recipientPrefs.avoidReceiving || "None listed"}
                      full
                    />
                    {recipientPrefs.additionalNotes && (
                      <PrefField
                        label="Additional notes"
                        value={recipientPrefs.additionalNotes}
                        full
                      />
                    )}
                  </dl>
                )}
              </CardBody>
            </Card>
          </motion.div>
        </AnimatePresence>
      )}

      {/* My own gift preferences modal */}
      <Modal
        open={prefsOpen}
        onClose={() => setPrefsOpen(false)}
        title="My gift preferences"
        description="Help your Secret Santa pick something you'll genuinely enjoy."
        className="max-w-2xl max-h-[90vh] overflow-y-auto"
      >
        <GiftPreferencesForm onSaved={() => setPrefsOpen(false)} />
      </Modal>
    </div>
  );
}

function PrefField({
  label,
  value,
  full,
}: {
  label: string;
  value: string;
  full?: boolean;
}) {
  return (
    <div
      className={
        full
          ? "rounded-xl border border-beige-dark/50 bg-cream/60 p-3.5 sm:col-span-2"
          : "rounded-xl border border-beige-dark/50 bg-cream/60 p-3.5"
      }
    >
      <dt className="text-xs font-medium uppercase tracking-wide text-charcoal-soft">
        {label}
      </dt>
      <dd className="mt-1 leading-relaxed text-charcoal">{value}</dd>
    </div>
  );
}

function RevealConfetti() {
  const pieces = Array.from({ length: 22 }, (_, i) => ({
    id: i,
    x: (i - 10.5) * 24,
    y: -20 - (i % 5) * 16,
    rotate: (i % 2 === 0 ? 1 : -1) * (90 + i * 22),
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
          initial={{ opacity: 1, x: "50%", y: 40, scale: 0.4, rotate: 0 }}
          animate={{
            opacity: 0,
            x: `calc(50% + ${p.x}px)`,
            y: p.y + 130,
            scale: 1,
            rotate: p.rotate,
          }}
          transition={{ duration: 1.5, ease: "easeOut" }}
          className="absolute h-2.5 w-2.5 rounded-sm"
          style={{ backgroundColor: p.color }}
        />
      ))}
    </div>
  );
}

function AssignmentSkeleton() {
  return (
    <SkeletonRegion
      label="Loading assignment"
      className="mx-auto w-full max-w-5xl space-y-7"
    >
      <Skeleton className="h-4 w-36" />
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-8 w-64 max-w-full" />
          <Skeleton className="h-4 w-80 max-w-full" />
        </div>
        <Skeleton className="h-9 w-36 rounded-xl" />
      </div>
      <Skeleton className="h-10 w-full max-w-md rounded-xl" />
      <div className="space-y-8 rounded-3xl border border-wine/20 bg-white/50 p-8 text-center shadow-card sm:p-12">
        <Skeleton className="mx-auto h-24 w-24 rounded-3xl" />
        <div className="space-y-3">
          <Skeleton className="mx-auto h-8 w-2/3 max-w-sm" />
          <Skeleton className="mx-auto h-4 w-full max-w-md" />
        </div>
        <Skeleton className="mx-auto h-12 w-48 rounded-xl" />
      </div>
      <SkeletonCard lines={4} />
    </SkeletonRegion>
  );
}
