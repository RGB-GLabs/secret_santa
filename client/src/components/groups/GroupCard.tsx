import { Link, useNavigate } from "react-router-dom";
import { motion } from "motion/react";
import {
  CalendarDays,
  Link2,
  ListChecks,
  Pencil,
  UsersRound,
  Wallet,
} from "lucide-react";
import type { Group } from "@/types";
import { GroupStatusBadge } from "./GroupStatusBadge";
import { GroupAvatar } from "./GroupAvatar";
import { Badge } from "@/components/ui/Badge";
import { toast } from "@/stores/toastStore";
import { useGroupStore } from "@/stores/groupStore";
import { copyToClipboard, formatBudget, formatDate } from "@/lib/format";
import { invitationLink } from "@/services/api/invitationService";

interface GroupCardProps {
  group: Group;
  participantCount: number;
  isAdmin: boolean;
  index?: number;
}

export function GroupCard({
  group,
  participantCount,
  isAdmin,
  index = 0,
}: GroupCardProps) {
  const navigate = useNavigate();
  const ensureShareInvitationCode = useGroupStore((s) => s.ensureShareInvitationCode);

  const copyLink = async () => {
    try {
      const code = await ensureShareInvitationCode(group.id);
      const ok = await copyToClipboard(invitationLink(code));
      if (ok) {
        toast.success("Invitation link copied", "Share it with one participant (single-use).");
      } else {
        toast.error("Copy failed", "Your browser blocked clipboard access.");
      }
    } catch (err) {
      toast.error(
        "Could not create invitation",
        err instanceof Error ? err.message : "Please try again."
      );
    }
  };

  return (
    <motion.article
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: Math.min(index * 0.06, 0.3) }}
      className="group flex h-full min-w-0 flex-col rounded-2xl border border-beige-dark/60 bg-white/60 p-5 shadow-soft transition-all duration-300 hover:-translate-y-0.5 hover:shadow-card sm:p-6"
    >
      <div className="flex min-w-0 items-start justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-start gap-3 sm:gap-4">
          <span
            className="h-12 w-12 shrink-0 overflow-hidden rounded-2xl"
            aria-hidden="true"
          >
            <GroupAvatar avatar={group.avatar} />
          </span>
          <div className="min-w-0">
            <Link
              to={`/groups/${group.id}`}
              className="block truncate font-display text-lg font-semibold text-charcoal transition-colors hover:text-wine"
            >
              {group.name}
            </Link>
            <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-charcoal-soft">
              {group.description || "No description."}
            </p>
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <GroupStatusBadge status={group.status} />
        <Badge variant={isAdmin ? "wine" : "beige"}>
          {isAdmin ? "Administrator" : "Participant"}
        </Badge>
      </div>

      <dl className="mt-5 grid grid-cols-1 gap-x-4 gap-y-2.5 text-sm sm:grid-cols-2 sm:gap-y-3">
        <div className="flex items-center gap-2">
          <UsersRound size={15} className="shrink-0 text-forest" aria-hidden="true" />
          <dt className="sr-only">Participants</dt>
          <dd className="text-charcoal-soft">
            <span className="font-medium text-charcoal">{participantCount}</span>{" "}
            {participantCount === 1 ? "participant" : "participants"}
          </dd>
        </div>
        <div className="flex items-center gap-2">
          <Wallet size={15} className="shrink-0 text-forest" aria-hidden="true" />
          <dt className="sr-only">Budget</dt>
          <dd className="truncate text-charcoal-soft">
            <span className="font-medium text-charcoal">
              {formatBudget(group.budgetMin, group.budgetMax, group.currency)}
            </span>
          </dd>
        </div>
        <div className="flex items-center gap-2">
          <CalendarDays size={15} className="shrink-0 text-forest" aria-hidden="true" />
          <dt className="sr-only">Registration deadline</dt>
          <dd className="text-charcoal-soft">
            Closes <span className="font-medium text-charcoal">{formatDate(group.registrationDeadline)}</span>
          </dd>
        </div>
        <div className="flex items-center gap-2">
          <CalendarDays size={15} className="shrink-0 text-forest" aria-hidden="true" />
          <dt className="sr-only">Draw date</dt>
          <dd className="text-charcoal-soft">
            Draw <span className="font-medium text-charcoal">{formatDate(group.drawDate)}</span>
          </dd>
        </div>
      </dl>

      <div className="mt-auto flex flex-wrap gap-2 pt-5">
        <Link
          to={`/groups/${group.id}`}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-wine px-3.5 text-sm font-medium text-cream shadow-soft transition-colors hover:bg-wine-dark"
        >
          View group
        </Link>
        {isAdmin && (
          <>
            <button
              type="button"
              onClick={() => navigate(`/groups/${group.id}/participants`)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-beige-dark bg-cream px-3.5 text-sm font-medium text-charcoal transition-colors hover:border-wine hover:text-wine"
            >
              <ListChecks size={14} aria-hidden="true" />
              Participants
            </button>
            <button
              type="button"
              onClick={() => navigate(`/groups/${group.id}/settings`)}
              aria-label={`Edit settings for ${group.name}`}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-beige-dark bg-cream px-3.5 text-sm font-medium text-charcoal transition-colors hover:border-wine hover:text-wine"
            >
              <Pencil size={14} aria-hidden="true" />
              Settings
            </button>
            <button
              type="button"
              onClick={copyLink}
              aria-label={`Copy invitation link for ${group.name}`}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-beige-dark bg-cream px-3.5 text-sm font-medium text-charcoal transition-colors hover:border-wine hover:text-wine"
            >
              <Link2 size={14} aria-hidden="true" />
              Copy link
            </button>
          </>
        )}
      </div>
    </motion.article>
  );
}
