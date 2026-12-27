import { Link, useNavigate } from "react-router-dom";
import { motion } from "motion/react";
import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  Gift,
  History,
  ListChecks,
  Link2,
  Lock,
  MailOpen,
  MessageCircle,
  Share2,
  UserRound,
  UsersRound,
  Wallet,
} from "lucide-react";
import { GroupStatusBadge } from "@/components/groups/GroupStatusBadge";
import { GroupTabs } from "@/components/groups/GroupTabs";
import { GroupAvatar } from "@/components/groups/GroupAvatar";
import { Countdown } from "@/components/ui/Countdown";
import { Badge } from "@/components/ui/Badge";
import { useGroupStore } from "@/stores/groupStore";
import * as groupService from "@/services/mock/groupService";
import { isBackendGroupId } from "@/services/api/groupService";
import { invitationLink } from "@/services/api/invitationService";
import { toast } from "@/stores/toastStore";
import {
  copyToClipboard,
  formatBudget,
  formatDateTime,
  relativeTime,
} from "@/lib/format";
import { useGroupContext } from "./useGroup";
import { EmptyState } from "@/components/ui/EmptyState";
import {
  Skeleton,
  SkeletonCard,
  SkeletonRegion,
  SkeletonStatCard,
} from "@/components/ui/Skeleton";

export default function GroupDetail() {
  const { group, participants, isAdmin, loading, notFound, userId } = useGroupContext();
  const invitations = useGroupStore((s) => s.invitations);
  const ensureShareInvitationCode = useGroupStore((s) => s.ensureShareInvitationCode);
  const leaveGroup = useGroupStore((s) => s.leaveGroup);
  const navigate = useNavigate();

  if (loading) return <GroupDetailSkeleton />;

  if (notFound) {
    return (
      <EmptyState
        icon={<UsersRound size={24} />}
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

  const registered = participants.filter(
    (p) => p.registrationStatus === "registered" || p.registrationStatus === "admin"
  ).length;
  const pending = participants.filter(
    (p) => p.registrationStatus === "pending"
  ).length;
  const pendingInvites = invitations.filter(
    (i) => i.groupId === group.id && i.status === "pending"
  ).length;

  const copyLink = async () => {
    try {
      const code = await ensureShareInvitationCode(group.id);
      const ok = await copyToClipboard(invitationLink(code));
      if (ok) toast.success("Invitation link copied", "Share it with your friend.");
      else toast.error("Copy failed", "Your browser blocked clipboard access.");
    } catch (err) {
      toast.error(
        "Could not create invitation",
        err instanceof Error ? err.message : "Please try again."
      );
    }
  };

  const share = async () => {
    try {
      const code = await ensureShareInvitationCode(group.id);
      const link = invitationLink(code);
      if (navigator.share) {
        try {
          await navigator.share({
            title: group.name,
            text: `Join my Secret Santa group “${group.name}”! Code: ${code}`,
            url: link,
          });
        } catch {
          /* user dismissed the share sheet */
        }
      } else {
        const ok = await copyToClipboard(link);
        if (ok) toast.success("Invitation link copied", "Share it with your friend.");
        else toast.error("Copy failed", "Your browser blocked clipboard access.");
      }
    } catch (err) {
      toast.error(
        "Could not create invitation",
        err instanceof Error ? err.message : "Please try again."
      );
    }
  };

  const handleLeave = async () => {
    if (!userId) return;
    try {
      await leaveGroup(group.id);
      toast.info("You left the group", `You are no longer in “${group.name}”.`);
      navigate("/groups");
    } catch (err) {
      toast.error(
        "Could not leave group",
        err instanceof Error ? err.message : "Please try again."
      );
    }
  };

  const activities = isBackendGroupId(group.id)
    ? []
    : groupService.getActivitiesForGroup(group.id, 5);
  const adminParticipant = participants.find((p) => p.userId === group.ownerId);

  return (
    <div className="mx-auto w-full max-w-6xl space-y-7">
      <Link
        to="/groups"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-charcoal-soft transition-colors hover:text-wine"
      >
        <ArrowLeft size={15} aria-hidden="true" />
        All groups
      </Link>

      {/* Header */}
      <motion.section
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="rounded-2xl border border-beige-dark/70 bg-white/60 p-6 shadow-card sm:p-8"
      >
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-4">
            <span
              className="h-16 w-16 shrink-0 overflow-hidden rounded-2xl shadow-soft"
              aria-hidden="true"
            >
              <GroupAvatar avatar={group.avatar} />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-2xl font-semibold tracking-tight text-charcoal">
                  {group.name}
                </h1>
                <GroupStatusBadge status={group.status} />
                {group.visibility === "invitation_only" && (
                  <Badge variant="beige">
                    <Lock size={11} aria-hidden="true" />
                    Invite only
                  </Badge>
                )}
              </div>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-charcoal-soft">
                {group.description || "No description."}
              </p>
              <dl className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm">
                <div className="flex items-center gap-1.5">
                  <UserRound size={14} className="text-forest" aria-hidden="true" />
                  <dt className="sr-only">Administrator</dt>
                  <dd className="text-charcoal-soft">
                    Admin: <strong className="text-charcoal">{adminParticipant?.fullName ?? group.adminName ?? "—"}</strong>
                  </dd>
                </div>
                <div className="flex items-center gap-1.5">
                  <UsersRound size={14} className="text-forest" aria-hidden="true" />
                  <dt className="sr-only">Participants</dt>
                  <dd className="text-charcoal-soft">
                    <strong className="text-charcoal">{participants.length}</strong> participants
                  </dd>
                </div>
                <div className="flex items-center gap-1.5">
                  <Wallet size={14} className="text-forest" aria-hidden="true" />
                  <dt className="sr-only">Budget</dt>
                  <dd className="text-charcoal-soft">
                    <strong className="text-charcoal">
                      {formatBudget(group.budgetMin, group.budgetMax, group.currency)}
                    </strong>
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {(group.status === "draw_completed" ||
              group.status === "exchange_completed") && (
              <>
                <Link
                  to={`/groups/${group.id}/assignment`}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-forest px-4 text-sm font-medium text-cream shadow-soft transition-colors hover:bg-forest-dark"
                >
                  <Gift size={15} aria-hidden="true" />
                  My assignment
                </Link>
                <Link
                  to={`/groups/${group.id}/chat`}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-forest/40 bg-cream px-4 text-sm font-medium text-forest transition-colors hover:bg-forest/10"
                >
                  <MessageCircle size={15} aria-hidden="true" />
                  Anonymous chat
                </Link>
              </>
            )}
            {isAdmin ? (
              <>
                <button
                  type="button"
                  onClick={share}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-wine px-4 text-sm font-medium text-cream shadow-soft transition-colors hover:bg-wine-dark"
                >
                  <Share2 size={15} aria-hidden="true" />
                  Share invitation
                </button>
                <button
                  type="button"
                  onClick={copyLink}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-beige-dark bg-cream px-4 text-sm font-medium text-charcoal transition-colors hover:border-wine hover:text-wine"
                >
                  <Link2 size={15} aria-hidden="true" />
                  Copy link
                </button>
                <button
                  type="button"
                  onClick={() => navigate(`/groups/${group.id}/participants`)}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-beige-dark bg-cream px-4 text-sm font-medium text-charcoal transition-colors hover:border-wine hover:text-wine"
                >
                  <ListChecks size={15} aria-hidden="true" />
                  Manage participants
                </button>
                <button
                  type="button"
                  onClick={() => navigate(`/groups/${group.id}/settings`)}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-beige-dark bg-cream px-4 text-sm font-medium text-charcoal transition-colors hover:border-wine hover:text-wine"
                >
                  Settings
                </button>
              </>
            ) : (
              <>
                <Badge variant="beige">
                  <UserRound size={11} aria-hidden="true" />
                  You are a participant
                </Badge>
                {group.status !== "draw_completed" &&
                  group.status !== "exchange_completed" && (
                    <button
                      type="button"
                      onClick={handleLeave}
                      className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-wine/40 px-4 text-sm font-medium text-wine transition-colors hover:bg-wine hover:text-cream"
                    >
                      Leave group
                    </button>
                  )}
              </>
            )}
          </div>
        </div>
      </motion.section>

      {/* Tabs */}
      <GroupTabs isAdmin={isAdmin} />

      {/* Stats + progress */}
      <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
        <StatTile
          label="Total participants"
          value={participants.length}
          icon={<UsersRound size={18} />}
        />
        <StatTile
          label="Registered"
          value={registered}
          icon={<CheckCircle2 size={18} />}
          tone="forest"
        />
        <StatTile
          label="Pending invites"
          value={pendingInvites}
          icon={<MailOpen size={18} />}
          tone="beige"
        />
        <StatTile
          label="Visibility"
          value={group.visibility === "public" ? "Public" : "Invite only"}
          icon={<Lock size={18} />}
          tone="beige"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        {/* Dates & countdowns */}
        <section className="lg:col-span-2" aria-label="Important dates">
          <div className="h-full rounded-2xl border border-beige-dark/60 bg-white/60 p-6 shadow-soft">
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-charcoal">
              <CalendarClock size={18} className="text-wine" aria-hidden="true" />
              Important dates
            </h2>
            <ul className="mt-5 space-y-4">
              <DateRow
                label="Registration closes"
                date={group.registrationDeadline}
                target={group.registrationDeadline}
              />
              <DateRow label="Draw" date={group.drawDate} target={group.drawDate} />
              <DateRow label="Gift exchange" date={group.exchangeDate} target={group.exchangeDate} />
            </ul>

            {/* Registration progress */}
            <div className="mt-6">
              <div className="flex items-center justify-between text-xs font-medium text-charcoal-soft">
                <span>Registration progress</span>
                <span>
                  {registered + pending}/{participants.length + pendingInvites} joined
                </span>
              </div>
              <div
                className="mt-2 h-2 overflow-hidden rounded-full bg-beige"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={progressPercent(registered + pending, participants.length + pendingInvites)}
              >
                <div
                  className="h-full rounded-full bg-forest transition-all duration-500"
                  style={{
                    width: `${progressPercent(registered + pending, participants.length + pendingInvites)}%`,
                  }}
                />
              </div>
              <p className="mt-2 text-xs text-charcoal-faint">
                {pending} pending participants · {pendingInvites} pending invitations
              </p>
            </div>
          </div>
        </section>

        {/* Recent activity */}
        <section className="lg:col-span-3" aria-label="Recent group activity">
          <div className="h-full rounded-2xl border border-beige-dark/60 bg-white/60 p-6 shadow-soft">
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-charcoal">
              <History size={18} className="text-wine" aria-hidden="true" />
              Recent activity
            </h2>
            {activities.length === 0 ? (
              <p className="mt-4 text-sm text-charcoal-soft">
                Activity will appear here as participants join and respond.
              </p>
            ) : (
              <ol className="mt-5 space-y-4">
                {activities.map((activity) => (
                  <li
                    key={activity.id}
                    className="flex items-start gap-3 border-b border-beige-dark/40 pb-4 last:border-0 last:pb-0"
                  >
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-forest/10 text-forest">
                      <CheckCircle2 size={14} aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-sm leading-relaxed text-charcoal">
                        {activity.message}
                      </p>
                      <p className="mt-0.5 text-xs text-charcoal-faint">
                        {relativeTime(activity.createdAt)}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

function progressPercent(value: number, total: number): number {
  if (total <= 0) return 0;
  return Math.min(100, Math.round((value / total) * 100));
}

function StatTile({
  label,
  value,
  icon,
  tone = "wine",
}: {
  label: string;
  value: number | string;
  icon: React.ReactNode;
  tone?: "wine" | "forest" | "beige";
}) {
  const tones = {
    wine: "bg-wine/10 text-wine",
    forest: "bg-forest/10 text-forest",
    beige: "bg-beige/60 text-charcoal-soft",
  };
  return (
    <div className="min-w-0 rounded-2xl border border-beige-dark/60 bg-white/60 p-4 shadow-soft sm:p-5">
      <div className="flex items-start justify-between gap-2.5 sm:gap-3">
        <div className="min-w-0">
          <p className="truncate text-[11px] font-medium uppercase tracking-wide text-charcoal-soft sm:text-xs">
            {label}
          </p>
          <p className="mt-1.5 truncate font-display text-lg font-semibold text-charcoal sm:mt-2 sm:text-2xl">
            {value}
          </p>
        </div>
        <span
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${tones[tone]}`}
        >
          {icon}
        </span>
      </div>
    </div>
  );
}

function DateRow({ label, date, target }: { label: string; date: string; target: string }) {
  return (
    <li className="flex items-center justify-between gap-3 rounded-xl border border-beige-dark/50 bg-cream/60 p-3.5">
      <div>
        <p className="text-sm font-medium text-charcoal">{label}</p>
        <p className="text-xs text-charcoal-soft">{formatDateTime(date)}</p>
      </div>
      <Countdown target={target} className="shrink-0 text-sm" />
    </li>
  );
}

function GroupDetailSkeleton() {
  return (
    <SkeletonRegion label="Loading group details" className="mx-auto w-full max-w-6xl space-y-7">
      <Skeleton className="h-4 w-24" />
      <div className="rounded-2xl border border-beige-dark/70 bg-white/60 p-6 shadow-card sm:p-8">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex w-full items-start gap-4">
            <Skeleton className="h-16 w-16 shrink-0 rounded-2xl" />
            <div className="w-full space-y-3">
              <Skeleton className="h-7 w-1/2" />
              <Skeleton className="h-4 w-3/4" />
              <div className="flex flex-wrap gap-6 pt-1">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-4 w-24" />
              </div>
            </div>
          </div>
          <Skeleton className="h-10 w-40 shrink-0 rounded-xl" />
        </div>
      </div>
      <Skeleton className="h-10 w-full max-w-md rounded-xl" />
      <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
        <SkeletonStatCard />
        <SkeletonStatCard />
        <SkeletonStatCard />
        <SkeletonStatCard />
      </div>
      <div className="grid gap-6 lg:grid-cols-5">
        <SkeletonCard lines={4} className="lg:col-span-2" />
        <SkeletonCard lines={5} className="lg:col-span-3" />
      </div>
    </SkeletonRegion>
  );
}
