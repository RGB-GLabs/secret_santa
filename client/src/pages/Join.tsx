import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { motion } from "motion/react";
import {
  ArrowRight,
  CalendarClock,
  Gift,
  PartyPopper,
  Search,
  UserRound,
  UsersRound,
  Wallet,
} from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { GroupAvatar } from "@/components/groups/GroupAvatar";
import {
  Skeleton,
  SkeletonRegion,
} from "@/components/ui/Skeleton";
import { useAuthStore } from "@/stores/authStore";
import { useGroupStore } from "@/stores/groupStore";
import * as invitationService from "@/services/mock/invitationService";
import * as invitationApiService from "@/services/api/invitationService";
import { toast } from "@/stores/toastStore";
import { formatBudget, formatDate } from "@/lib/format";
import type { Group, Invitation } from "@/types";

type Verdict =
  | { state: "idle" }
  | { state: "invalid"; reason: string }
  | { state: "valid"; group: Group | null; invitation?: Invitation | null; code: string };

const REASON_MESSAGES: Record<string, string> = {
  not_found: "We couldn't find that invitation code. Double-check and try again.",
  revoked: "This invitation has been revoked and can no longer be accepted.",
  expired: "This invitation has expired. Ask the organizer for a fresh one.",
  already_member: "You are already a member of this group.",
  registration_closed: "Registration for this group is already closed.",
  deadline_passed: "The registration deadline for this group has passed.",
};

export default function Join() {
  const { invitationCode } = useParams<{ invitationCode: string }>();
  const [code, setCode] = useState(invitationCode ?? "");
  const [verdict, setVerdict] = useState<Verdict>({ state: "idle" });
  const [checking, setChecking] = useState(Boolean(invitationCode));
  const [joining, setJoining] = useState(false);
  const [joinedGroup, setJoinedGroup] = useState<Group | null>(null);

  const user = useAuthStore((s) => s.user);
  const acceptInvitation = useGroupStore((s) => s.acceptInvitation);
  const refresh = useGroupStore((s) => s.refresh);
  const navigate = useNavigate();

  const extractInvitationCode = (raw: string): string => {
    const trimmed = raw.trim();
    const match = trimmed.match(/\/join\/([^/?#\s]+)/i);
    return match?.[1] ? decodeURIComponent(match[1]).trim() : trimmed;
  };

  const runValidation = async (rawCode: string) => {
    if (!user) return;
    const cleaned = extractInvitationCode(rawCode);
    if (!cleaned) return;
    if (cleaned !== code) setCode(cleaned);
    setChecking(true);
    try {
      if (invitationApiService.canUseInvitationBackend()) {
        const result = await invitationApiService.validateInvitation(cleaned);
        if (result.valid) {
          setVerdict({
            state: "valid",
            group: result.group ?? null,
            invitation: result.invitation ?? null,
            code: cleaned,
          });
        } else {
          setVerdict({
            state: "invalid",
            reason: REASON_MESSAGES[result.reason ?? "not_found"],
          });
        }
      } else {
        const result = invitationService.validateInvitationCode(user, cleaned);
        if (result.valid && result.group) {
          setVerdict({ state: "valid", group: result.group, code: cleaned });
        } else {
          setVerdict({
            state: "invalid",
            reason: REASON_MESSAGES[result.reason ?? "not_found"],
          });
        }
      }
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    const initial = invitationCode ? extractInvitationCode(invitationCode) : "";
    setCode(initial);
    setVerdict({ state: "idle" });
    if (initial && user) {
      void runValidation(initial);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [invitationCode, user?.id]);

  const validate = async (e: FormEvent) => {
    e.preventDefault();
    await runValidation(code);
  };

  const accept = async () => {
    const cleaned = extractInvitationCode(code);
    if (!cleaned) return;
    setJoining(true);
    try {
      const result = await acceptInvitation(cleaned);
      await refresh();
      setJoinedGroup(result.group);
      toast.success(
        "Welcome to the group!",
        `You joined “${result.group.name}” — your Secret Santa journey begins.`
      );
    } catch (err) {
      toast.error(
        "Could not join",
        err instanceof Error ? err.message : "Please try again."
      );
    } finally {
      setJoining(false);
    }
  };

  if (joinedGroup) {
    return (
      <div className="mx-auto w-full max-w-lg py-16 text-center">
        <motion.div
          initial={{ opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.4 }}
        >
          <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-forest/10 text-forest">
            <PartyPopper size={36} aria-hidden="true" />
          </span>
          <h1 className="mt-6 font-display text-3xl font-semibold text-charcoal">
            You're in!
          </h1>
          <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-charcoal-soft">
            Welcome to “{joinedGroup.name}”. Check the group details, budget,
            and dates — your Secret Santa assignment arrives after the draw.
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Button
              size="lg"
              onClick={() => navigate(`/groups/${joinedGroup.id}`)}
              iconRight={<ArrowRight size={17} />}
            >
              Go to group
            </Button>
            <ButtonLink to="/dashboard" variant="outline" size="lg">
              Dashboard
            </ButtonLink>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-xl space-y-7 py-6">
      <div className="text-center">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-beige-dark/60 bg-wine/10 text-wine" aria-hidden="true">
          <Gift size={30} strokeWidth={1.4} />
        </span>
        <h1 className="mt-5 font-display text-3xl font-semibold tracking-tight text-charcoal">
          Join a Secret Santa group
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-charcoal-soft">
          Paste the invitation code or link you received from the organizer.
        </p>
      </div>

      <form
        onSubmit={validate}
        noValidate
        className="rounded-2xl border border-beige-dark/60 bg-white/60 p-6 shadow-card"
      >
        <Input
          label="Invitation code"
          required
          placeholder="e.g. FAM26X"
          icon={<Search size={16} />}
          value={code}
          hint="The code from your invitation link or group organizer."
          onChange={(e) => {
            setCode(e.target.value);
            setVerdict({ state: "idle" });
          }}
        />
        <Button
          type="submit"
          size="lg"
          loading={checking}
          className="mt-4 w-full"
          disabled={!code.trim()}
        >
          {checking ? "Checking…" : "Preview group"}
        </Button>
      </form>

      <VerdictPanel verdict={verdict} checking={checking} joining={joining} onAccept={accept} />
    </div>
  );
}

function VerdictPanel({
  verdict,
  checking,
  joining,
  onAccept,
}: {
  verdict: Verdict;
  checking: boolean;
  joining: boolean;
  onAccept: () => void;
}) {
  const [group, setGroup] = useState<Group | null>(null);

  useEffect(() => {
    if (verdict.state === "valid") setGroup(verdict.group);
    else setGroup(null);
  }, [verdict]);

  if (checking) {
    return <JoinPreviewSkeleton />;
  }

  if (verdict.state === "idle") {
    return (
      <p className="text-center text-xs text-charcoal-faint">
        Codes look like “FAM26X”. If you were invited by email, your personal
        code works the same way.
      </p>
    );
  }

  if (verdict.state === "invalid") {
    return (
      <div
        role="alert"
        className="rounded-2xl border border-wine/30 bg-wine/5 p-5 text-sm text-wine"
      >
        <p className="flex items-start gap-2">
          <Gift size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
          {verdict.reason}
        </p>
        <p className="mt-2 text-xs text-charcoal-soft">
          Already a member?{" "}
          <Link to="/groups" className="font-medium text-wine hover:underline">
            See your groups
          </Link>
        </p>
      </div>
    );
  }

  if (verdict.state === "valid" && !group) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="overflow-hidden rounded-2xl border border-beige-dark/60 bg-white/60 shadow-card"
      >
        <div className="border-b border-beige-dark/50 bg-beige/30 px-6 py-4">
          <p className="text-xs font-medium uppercase tracking-wide text-charcoal-soft">
            Valid invitation
          </p>
        </div>
        <div className="space-y-5 p-6">
          <div className="flex items-center gap-4">
            <span className="h-14 w-14 shrink-0 overflow-hidden rounded-2xl" aria-hidden="true">
              <GroupAvatar avatar="gift" />
            </span>
            <div>
              <h2 className="font-display text-xl font-semibold text-charcoal">
                Private Secret Santa Group
              </h2>
              <p className="mt-0.5 text-sm text-charcoal-soft">
                Accept this invitation to view the group details and join the exchange.
              </p>
            </div>
          </div>
          {verdict.invitation && (
            <dl className="grid gap-3 text-sm">
              <InfoRow
                icon={<CalendarClock size={15} />}
                label="Invitation expires"
                value={formatDate(verdict.invitation.expiresAt)}
              />
            </dl>
          )}
          <Button
            size="lg"
            loading={joining}
            onClick={onAccept}
            className="w-full"
          >
            {joining ? "Joining…" : "Accept invitation & join"}
          </Button>
        </div>
      </motion.div>
    );
  }

  if (!group) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="overflow-hidden rounded-2xl border border-beige-dark/60 bg-white/60 shadow-card"
    >
      <div className="border-b border-beige-dark/50 bg-beige/30 px-6 py-4">
        <p className="text-xs font-medium uppercase tracking-wide text-charcoal-soft">
          Group preview
        </p>
      </div>
      <div className="space-y-5 p-6">
        <div className="flex items-center gap-4">
          <span className="h-14 w-14 shrink-0 overflow-hidden rounded-2xl" aria-hidden="true">
            <GroupAvatar avatar={group.avatar} />
          </span>
          <div>
            <h2 className="font-display text-xl font-semibold text-charcoal">
              {group.name}
            </h2>
            <p className="mt-0.5 text-sm text-charcoal-soft">{group.description}</p>
          </div>
        </div>

        <dl className="grid gap-3 text-sm">
          <InfoRow
            icon={<UserRound size={15} />}
            label="Organized by"
            value={group.ownerId === "usr-oliver-002" ? "Oliver Organizer" : "The group administrator"}
          />
          <InfoRow
            icon={<UsersRound size={15} />}
            label="Participants"
            value="Join to see the roster"
          />
          <InfoRow
            icon={<Wallet size={15} />}
            label="Gift budget"
            value={formatBudget(group.budgetMin, group.budgetMax, group.currency)}
          />
          <InfoRow
            icon={<CalendarClock size={15} />}
            label="Registration closes"
            value={formatDate(group.registrationDeadline)}
          />
          <InfoRow
            icon={<CalendarClock size={15} />}
            label="Draw & exchange"
            value={`${formatDate(group.drawDate)} · ${formatDate(group.exchangeDate)}`}
          />
        </dl>

        <Button
          size="lg"
          loading={joining}
          onClick={onAccept}
          className="w-full"
        >
          {joining ? "Joining…" : "Accept invitation & join"}
        </Button>
      </div>
    </motion.div>
  );
}

function InfoRow({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-beige-dark/40 pb-2.5 last:border-0">
      <dt className="flex items-center gap-2 text-charcoal-soft">
        <span className="text-forest">{icon}</span>
        {label}
      </dt>
      <dd className="text-right font-medium text-charcoal">{value}</dd>
    </div>
  );
}

function JoinPreviewSkeleton() {
  return (
    <SkeletonRegion
      label="Loading invitation preview"
      className="overflow-hidden rounded-2xl border border-beige-dark/60 bg-white/60 shadow-card"
    >
      <div className="border-b border-beige-dark/50 bg-beige/30 px-6 py-4">
        <Skeleton className="h-3 w-32" />
      </div>
      <div className="space-y-5 p-6">
        <div className="flex items-center gap-4">
          <Skeleton className="h-14 w-14 shrink-0 rounded-2xl" />
          <div className="w-full space-y-2">
            <Skeleton className="h-5 w-1/2" />
            <Skeleton className="h-4 w-3/4" />
          </div>
        </div>
        <div className="space-y-3">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex items-center justify-between gap-4 border-b border-beige-dark/40 pb-2.5 last:border-0">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-4 w-24" />
            </div>
          ))}
        </div>
        <Skeleton className="h-12 w-full rounded-xl" />
      </div>
    </SkeletonRegion>
  );
}
