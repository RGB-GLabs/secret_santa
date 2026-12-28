import { useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "motion/react";
import {
  ArrowRight,
  CalendarClock,
  Check,
  MailOpen,
  Search,
  Wallet,
  X,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { GroupAvatar } from "@/components/groups/GroupAvatar";
import { Button, ButtonLink } from "@/components/ui/Button";
import { InvitationStatusBadge } from "@/components/groups/GroupStatusBadge";
import {
  SkeletonListRow,
  SkeletonRegion,
} from "@/components/ui/Skeleton";
import { useAuthStore } from "@/stores/authStore";
import { useGroupStore } from "@/stores/groupStore";
import { toast } from "@/stores/toastStore";
import { formatBudget, formatDate } from "@/lib/format";

export default function InvitationsInbox() {
  const user = useAuthStore((s) => s.user);
  const invitations = useGroupStore((s) => s.invitations);
  const groups = useGroupStore((s) => s.groups);
  const loading = useGroupStore((s) => s.loading);
  const acceptInvitation = useGroupStore((s) => s.acceptInvitation);
  const declineInvitation = useGroupStore((s) => s.declineInvitation);
  const navigate = useNavigate();

  const myInvites = useMemo(() => {
    if (!user) return [];
    return invitations
      .filter((i) => i.inviteeEmail.toLowerCase() === user.email.toLowerCase())
      .sort(
        (a, b) =>
          new Date(b.invitedAt).getTime() - new Date(a.invitedAt).getTime()
      );
  }, [invitations, user]);

  const handleAccept = async (code: string) => {
    try {
      const { group } = await acceptInvitation(code);
      toast.success(
        "Invitation accepted",
        `You joined “${group.name}”.`
      );
      navigate(`/groups/${group.id}`);
    } catch (err) {
      toast.error(
        "Could not accept invitation",
        err instanceof Error ? err.message : "Please try again."
      );
    }
  };

  const handleDecline = async (invitationId: string, groupName: string) => {
    try {
      await declineInvitation(invitationId);
      toast.info("Invitation declined", `Declined invitation to “${groupName}”.`);
    } catch (err) {
      toast.error(
        "Could not decline invitation",
        err instanceof Error ? err.message : "Please try again."
      );
    }
  };

  return (
    <div className="mx-auto w-full max-w-5xl space-y-7">
      <PageHeader
        title="My invitations"
        subtitle="Review invitations sent to your email or join a group using an invitation code."
        actions={
          <ButtonLink to="/join" icon={<Search size={16} />}>
            Join with code
          </ButtonLink>
        }
      />

      {loading ? (
        <SkeletonRegion label="Loading invitations" className="space-y-4">
          <SkeletonListRow lines={2} />
          <SkeletonListRow lines={2} />
          <SkeletonListRow lines={2} />
        </SkeletonRegion>
      ) : myInvites.length === 0 ? (
        <EmptyState
          icon={<MailOpen size={24} />}
          title="No invitations yet"
          description="When an organizer invites you by email, your invitations will appear here. Have a group code already?"
          action={
            <ButtonLink to="/join" size="lg">
              Enter invitation code
            </ButtonLink>
          }
        />
      ) : (
        <div className="space-y-4">
          {myInvites.map((invite, idx) => {
            const group = groups.find((g) => g.id === invite.groupId);
            const isPending =
              invite.status === "pending" &&
              new Date(invite.expiresAt).getTime() > Date.now();
            return (
              <motion.article
                key={invite.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: idx * 0.04 }}
                className="flex flex-col justify-between gap-5 rounded-2xl border border-beige-dark/60 bg-white/70 p-6 shadow-soft sm:flex-row sm:items-center"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span
                      className="h-8 w-8 shrink-0 overflow-hidden rounded-xl"
                      aria-hidden="true"
                    >
                      <GroupAvatar avatar={group?.avatar} />
                    </span>
                    <h2 className="font-display text-lg font-semibold text-charcoal">
                      {group?.name ?? "Secret Santa Group"}
                    </h2>
                    <InvitationStatusBadge status={invite.status} />
                  </div>
                  {group?.description && (
                    <p className="text-sm text-charcoal-soft">
                      {group.description}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-charcoal-soft">
                    {group && (
                      <span className="inline-flex items-center gap-1.5">
                        <Wallet size={13} className="text-forest" aria-hidden="true" />
                        {formatBudget(group.budgetMin, group.budgetMax, group.currency)}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1.5">
                      <CalendarClock size={13} className="text-wine" aria-hidden="true" />
                      Expires {formatDate(invite.expiresAt)}
                    </span>
                    <span className="font-mono text-[11px] uppercase tracking-wider text-charcoal-faint">
                      Code: {invite.code}
                    </span>
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  {isPending ? (
                    <>
                      <Button
                        variant="outline"
                        size="sm"
                        icon={<X size={15} />}
                        onClick={() =>
                          handleDecline(
                            invite.id,
                            group?.name ?? "Secret Santa Group"
                          )
                        }
                      >
                        Decline
                      </Button>
                      <Button
                        size="sm"
                        icon={<Check size={15} />}
                        onClick={() => handleAccept(invite.code)}
                      >
                        Accept & join
                      </Button>
                    </>
                  ) : group && invite.status === "accepted" ? (
                    <Link
                      to={`/groups/${group.id}`}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-forest/30 px-4 py-2 text-sm font-medium text-forest transition-colors hover:bg-forest hover:text-cream"
                    >
                      Open group
                      <ArrowRight size={14} aria-hidden="true" />
                    </Link>
                  ) : null}
                </div>
              </motion.article>
            );
          })}
        </div>
      )}
    </div>
  );
}
