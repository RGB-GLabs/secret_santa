import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "motion/react";
import {
  ArrowRight,
  Bell,
  CalendarClock,
  CheckCircle2,
  Gift,
  History,
  MailOpen,
  Plus,
  Sparkles,
  UsersRound,
  Wallet,
} from "lucide-react";
import { StatCard } from "@/components/ui/StatCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { GroupCard } from "@/components/groups/GroupCard";
import { Countdown } from "@/components/ui/Countdown";
import { useAuthStore } from "@/stores/authStore";
import { useGroupStore, selectUserGroups } from "@/stores/groupStore";
import type { MyAssignmentView } from "@/types";
import { getUpcomingEventsFromGroups } from "@/services/api/groupService";
import * as assignmentService from "@/services/api/assignmentService";
import { formatDate, relativeTime } from "@/lib/format";

export default function Dashboard() {
  const user = useAuthStore((s) => s.user);
  const participants = useGroupStore((s) => s.participants);
  const invitations = useGroupStore((s) => s.invitations);
  const activities = useGroupStore((s) => s.activities);
  const groups = useGroupStore(selectUserGroups);
  const navigate = useNavigate();
  const [myAssignments, setMyAssignments] = useState<MyAssignmentView[]>([]);

  useEffect(() => {
    if (!user) {
      setMyAssignments([]);
      return;
    }
    let cancelled = false;
    void assignmentService
      .getMyAssignments(user)
      .then((list) => {
        if (!cancelled) setMyAssignments(list);
      })
      .catch(() => {
        if (!cancelled) setMyAssignments([]);
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  if (!user) return null;

  const pendingInvites = invitations.filter(
    (i) =>
      i.inviteeEmail.toLowerCase() === user.email.toLowerCase() &&
      i.status === "pending" &&
      new Date(i.expiresAt) > new Date()
  );

  const stats = {
    totalGroups: groups.length,
    activeGroups: groups.filter(
      (g) =>
        g.status === "registration_open" ||
        g.status === "registration_closed" ||
        g.status === "draw_completed"
    ).length,
    pendingInvitations: pendingInvites.length,
    completedExchanges: groups.filter((g) => g.status === "exchange_completed").length,
  };

  const upcoming = getUpcomingEventsFromGroups(groups, 5);

  const countFor = (groupId: string) =>
    participants.filter((p) => p.groupId === groupId && p.registrationStatus !== "left").length;

  const previewGroups = groups.filter((g) => g.status !== "exchange_completed").slice(0, 3);
  const empty = groups.length === 0 && pendingInvites.length === 0;

  return (
    <div className="mx-auto w-full max-w-6xl space-y-8">
      {/* Welcome */}
      <motion.section
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between"
      >
        <div>
          <p className="flex items-center gap-1.5 text-sm text-charcoal-soft">
            <Sparkles size={14} className="text-wine" aria-hidden="true" />
            {greeting()}, {user.fullName.split(" ")[0]}
          </p>
          <h1 className="mt-1.5 font-display text-3xl font-semibold tracking-tight text-charcoal">
            Your holiday headquarters
          </h1>
          <p className="mt-2 max-w-lg text-sm leading-relaxed text-charcoal-soft">
            {empty
              ? "Create your first Secret Santa group and invite your favorite people."
              : "Here's what's happening across your gift exchanges."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => navigate("/groups/create")}
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-wine px-5 text-sm font-medium text-cream shadow-soft transition-colors hover:bg-wine-dark"
          >
            <Plus size={17} aria-hidden="true" />
            Create a group
          </button>
          <button
            type="button"
            onClick={() => navigate("/join")}
            className="inline-flex h-11 items-center gap-2 rounded-xl border border-beige-dark bg-cream px-5 text-sm font-medium text-charcoal transition-colors hover:border-wine hover:text-wine"
          >
            Join a group
          </button>
        </div>
      </motion.section>

      {/* Pending invitations nudge */}
      {pendingInvites.length > 0 && (
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.05 }}
          aria-label="Pending invitations"
        >
          <div className="flex flex-col gap-3 rounded-2xl border border-wine/25 bg-wine/5 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-wine/10 text-wine">
                <MailOpen size={18} aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-semibold text-charcoal">
                  You have {pendingInvites.length} pending{" "}
                  {pendingInvites.length === 1 ? "invitation" : "invitations"}
                </p>
                <p className="mt-0.5 text-sm text-charcoal-soft">
                  Respond before the registration deadline.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigate("/invitations")}
              className="inline-flex items-center gap-1.5 self-start rounded-lg bg-wine px-4 py-2 text-sm font-medium text-cream transition-colors hover:bg-wine-dark sm:self-auto"
            >
              Review
              <ArrowRight size={15} aria-hidden="true" />
            </button>
          </div>
        </motion.section>
      )}

      {/* Stats */}
      <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4" aria-label="Statistics">
        <StatCard
          label="Total groups"
          value={stats.totalGroups}
          icon={<UsersRound size={19} />}
          tone="wine"
          delay={0.05}
        />
        <StatCard
          label="Active groups"
          value={stats.activeGroups}
          icon={<Sparkles size={19} />}
          tone="forest"
          delay={0.1}
        />
        <StatCard
          label="Pending invitations"
          value={stats.pendingInvitations}
          icon={<MailOpen size={19} />}
          tone="beige"
          delay={0.15}
        />
        <StatCard
          label="Completed exchanges"
          value={stats.completedExchanges}
          icon={<CheckCircle2 size={19} />}
          tone="forest"
          delay={0.2}
        />
      </section>

      {empty ? (
        <EmptyState
          icon={<Gift size={26} />}
          title="No groups yet"
          description="Your Secret Santa exchanges will live here. Create your first group and invite your favorite people — it only takes a minute."
          action={
            <button
              type="button"
              onClick={() => navigate("/groups/create")}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-wine px-5 text-sm font-medium text-cream shadow-soft transition-colors hover:bg-wine-dark"
            >
              <Plus size={17} aria-hidden="true" />
              Create your first group
            </button>
          }
        />
      ) : (
        <>
          {/* Groups preview */}
          {previewGroups.length > 0 && (
            <section aria-label="My groups">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-semibold text-charcoal">My groups</h2>
                <Link
                  to="/groups"
                  className="inline-flex items-center gap-1 text-sm font-medium text-wine hover:underline"
                >
                  View all
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
              </div>
              <div className="mt-4 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {previewGroups.map((group, i) => (
                  <GroupCard
                    key={group.id}
                    group={group}
                    participantCount={countFor(group.id)}
                    isAdmin={group.ownerId === user.id}
                    index={i}
                  />
                ))}
              </div>
            </section>
          )}

          {/* My Secret Santa assignment card */}
          {myAssignments.length > 0 && (
            <section aria-label="My Secret Santa assignments">
              <div className="rounded-2xl border border-forest/30 bg-forest/5 p-5 shadow-soft">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-3.5">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-forest text-cream shadow-soft">
                      <Gift size={20} aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-charcoal">
                        {myAssignments[0].isRevealed
                          ? `You're gifting ${myAssignments[0].recipientName ?? "your match"}`
                          : "Your Secret Santa assignment is ready to unwrap"}
                      </p>
                      <p className="mt-0.5 text-xs text-charcoal-soft">
                        {groups.find((g) => g.id === myAssignments[0].groupId)?.name ??
                          "Gift exchange"}
                        {" · "}
                        {myAssignments[0].isRevealed
                          ? "Check their gift preferences or chat anonymously."
                          : "Tap reveal to open your mystery gift card."}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Link
                      to={`/groups/${myAssignments[0].groupId}/assignment`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-4 py-2 text-xs font-medium text-cream shadow-soft transition-colors hover:bg-forest-dark"
                    >
                      {myAssignments[0].isRevealed ? "View match" : "Reveal match"}
                      <ArrowRight size={14} aria-hidden="true" />
                    </Link>
                    <Link
                      to={`/groups/${myAssignments[0].groupId}/chat`}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-forest/30 bg-white/80 px-4 py-2 text-xs font-medium text-forest transition-colors hover:bg-forest/10"
                    >
                      Anonymous chat
                    </Link>
                  </div>
                </div>
              </div>
            </section>
          )}

          <div className="grid gap-6 lg:grid-cols-5">
            {/* Upcoming events */}
            <section className="lg:col-span-2" aria-label="Upcoming events">
              <div className="h-full rounded-2xl border border-beige-dark/60 bg-white/60 p-6 shadow-soft">
                <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-charcoal">
                  <CalendarClock size={18} className="text-wine" aria-hidden="true" />
                  Upcoming events
                </h2>
                {upcoming.length === 0 ? (
                  <p className="mt-4 text-sm text-charcoal-soft">
                    Nothing scheduled — your exchanges are all wrapped up.
                  </p>
                ) : (
                  <ul className="mt-5 space-y-4">
                    {upcoming.map((event, i) => (
                      <li key={`${event.groupId}-${event.label}-${i}`}>
                        <Link
                          to={`/groups/${event.groupId}`}
                          className="flex flex-wrap items-center gap-3 rounded-xl border border-beige-dark/50 bg-cream/60 p-3.5 transition-colors hover:border-wine/40 sm:flex-nowrap"
                        >
                          <span
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-beige-dark/50 bg-white text-lg"
                            aria-hidden="true"
                          >
                            {event.avatar}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-charcoal">
                              {event.groupName}
                            </p>
                            <p className="truncate text-xs text-charcoal-soft">
                              {event.label} · {formatDate(event.date)}
                            </p>
                          </div>
                          <Countdown target={event.date} className="shrink-0 text-xs sm:text-sm" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>

            {/* Recent activity */}
            <section className="lg:col-span-3" aria-label="Recent activity">
              <div className="h-full rounded-2xl border border-beige-dark/60 bg-white/60 p-6 shadow-soft">
                <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-charcoal">
                  <History size={18} className="text-wine" aria-hidden="true" />
                  Recent activity
                </h2>
                {activities.length === 0 ? (
                  <p className="mt-4 text-sm text-charcoal-soft">
                    Activity from your groups will appear here.
                  </p>
                ) : (
                  <ol className="mt-5 space-y-4">
                    {activities.slice(0, 6).map((activity) => (
                      <li
                        key={activity.id}
                        className="flex items-start gap-3 border-b border-beige-dark/40 pb-4 last:border-0 last:pb-0"
                      >
                        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-forest/10 text-forest">
                          <ActivityIcon type={activity.type} />
                        </span>
                        <div className="min-w-0">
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

          {/* Payment nudge for unpaid memberships */}
          <UnpaidNudges />
        </>
      )}
    </div>
  );
}

function UnpaidNudges() {
  const user = useAuthStore((s) => s.user);
  const groups = useGroupStore(selectUserGroups);
  const participants = useGroupStore((s) => s.participants);

  const unpaid = participants.filter(
    (p) => p.userId === user?.id && p.paymentStatus === "pending" && p.registrationStatus !== "left"
  );

  if (unpaid.length === 0) return null;
  const group = groups.find((g) => g.id === unpaid[0].groupId);
  if (!group) return null;

  return (
    <section
      aria-label="Payment reminder"
      className="rounded-2xl border border-forest/25 bg-forest/5 p-5"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-forest/10 text-forest">
            <Wallet size={18} aria-hidden="true" />
          </span>
          <div>
            <p className="text-sm font-semibold text-charcoal">
              Payment pending for “{group.name}”
            </p>
            <p className="mt-0.5 text-sm text-charcoal-soft">
              This group requires a {group.participationFee} {group.currency} participation fee via{" "}
              {group.paymentProvider === "cbe" ? "CBE" : "Telebirr"}. Submit your payment reference
              for automatic Verify.ET verification.
            </p>
          </div>
        </div>
        <Link
          to={`/groups/${group.id}/payments`}
          className="self-start rounded-lg border border-forest/40 px-4 py-2 text-sm font-medium text-forest transition-colors hover:bg-forest hover:text-cream sm:self-auto"
        >
          Pay / view status
        </Link>
      </div>
    </section>
  );
}

function ActivityIcon({ type }: { type: string }) {
  switch (type) {
    case "participant_joined":
    case "invitation_accepted":
      return <CheckCircle2 size={15} aria-hidden="true" />;
    case "invitation_sent":
      return <MailOpen size={15} aria-hidden="true" />;
    case "payment_completed":
      return <Wallet size={15} aria-hidden="true" />;
    case "group_created":
    case "bulk_imported":
      return <UsersRound size={15} aria-hidden="true" />;
    default:
      return <Bell size={15} aria-hidden="true" />;
  }
}

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}
