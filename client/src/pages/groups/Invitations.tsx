import { useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { motion } from "motion/react";
import {
  ArrowLeft,
  Copy,
  Link2,
  MailOpen,
  Plus,
  RefreshCw,
  Send,
  Share2,
  Ban,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import {
  Skeleton,
  SkeletonListRow,
  SkeletonRegion,
} from "@/components/ui/Skeleton";
import { GroupTabs } from "@/components/groups/GroupTabs";
import { InvitationStatusBadge } from "@/components/groups/GroupStatusBadge";
import { useGroupStore } from "@/stores/groupStore";
import { toast } from "@/stores/toastStore";
import { canUseInvitationBackend, invitationLink } from "@/services/api/invitationService";
import { copyToClipboard, formatDate } from "@/lib/format";
import { isEmail } from "@/lib/utils";
import { useGroupContext } from "./useGroup";

export default function Invitations() {
  const { group, isAdmin, loading, notFound } = useGroupContext();
  const invitations = useGroupStore((s) => s.invitations);
  const createInvitation = useGroupStore((s) => s.createInvitation);
  const ensureShareInvitationCode = useGroupStore((s) => s.ensureShareInvitationCode);
  const resendInvitation = useGroupStore((s) => s.resendInvitation);
  const revokeInvitation = useGroupStore((s) => s.revokeInvitation);

  const [formOpen, setFormOpen] = useState(false);
  const [inviteeName, setInviteeName] = useState("");
  const [inviteeEmail, setInviteeEmail] = useState("");
  const [errors, setErrors] = useState<{ name?: string; email?: string; server?: string }>({});
  const [revoking, setRevoking] = useState<string | null>(null);
  const [generatingShare, setGeneratingShare] = useState(false);

  const groupInvites = useMemo(
    () =>
      invitations
        .filter((i) => i.groupId === group?.id)
        .sort((a, b) => new Date(b.invitedAt).getTime() - new Date(a.invitedAt).getTime()),
    [invitations, group?.id]
  );

  if (loading) return <InvitationsSkeleton />;

  if (notFound) {
    return (
      <EmptyState
        icon={<MailOpen size={24} />}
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
      <div className="mx-auto w-full max-w-5xl space-y-7">
        <Link
          to={`/groups/${group.id}`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-charcoal-soft transition-colors hover:text-wine"
        >
          <ArrowLeft size={15} aria-hidden="true" />
          Back to group
        </Link>
        <EmptyState
          icon={<MailOpen size={24} />}
          title="Administrator only"
          description="Invitations are managed by the group administrator."
        />
      </div>
    );
  }

  const useBackend = canUseInvitationBackend(group.id);
  const activeOpenInvite = useBackend
    ? groupInvites.find((i) => i.status === "pending" && !i.inviteeEmail) ?? null
    : null;
  const code = useBackend ? (activeOpenInvite?.code ?? null) : group.invitationCode;
  const link = code ? invitationLink(code) : null;

  const copy = async (text: string, what: string) => {
    const ok = await copyToClipboard(text);
    if (ok) toast.success(`${what} copied`);
    else toast.error("Copy failed", "Your browser blocked clipboard access.");
  };

  const getOrCreateShareCode = async (): Promise<string | null> => {
    if (code) return code;
    setGeneratingShare(true);
    try {
      return await ensureShareInvitationCode(group.id);
    } catch (err) {
      toast.error(
        "Could not generate code",
        err instanceof Error ? err.message : "Please try again."
      );
      return null;
    } finally {
      setGeneratingShare(false);
    }
  };

  const handleCopyCode = async () => {
    const activeCode = await getOrCreateShareCode();
    if (activeCode) await copy(activeCode, "Code");
  };

  const handleCopyLink = async () => {
    const activeCode = await getOrCreateShareCode();
    if (activeCode) await copy(invitationLink(activeCode), "Invitation link");
  };

  const share = async () => {
    const activeCode = await getOrCreateShareCode();
    if (!activeCode) return;
    const shareUrl = invitationLink(activeCode);
    if (navigator.share) {
      try {
        await navigator.share({
          title: group.name,
          text: `Join my Secret Santa group “${group.name}”! Code: ${activeCode}`,
          url: shareUrl,
        });
      } catch {
        /* dismissed */
      }
    } else {
      await copy(shareUrl, "Invitation link");
    }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const next: typeof errors = {};
    if (inviteeName.trim().length < 2) next.name = "Please enter the invitee's name.";
    if (!isEmail(inviteeEmail)) next.email = "Please enter a valid email address.";
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    try {
      await createInvitation(group.id, { groupId: group.id, inviteeName, inviteeEmail });
      toast.success(
        useBackend ? "Invitation created" : "Invitation sent (mock)",
        useBackend
          ? `Invitation created for ${inviteeName}. Share the generated link or code.`
          : `${inviteeName} will see it in their Invitations page. No real email is sent.`
      );
      setFormOpen(false);
      setInviteeName("");
      setInviteeEmail("");
      setErrors({});
    } catch (err) {
      setErrors({ server: err instanceof Error ? err.message : "Please try again." });
    }
  };

  const confirmRevoke = async () => {
    if (!revoking) return;
    try {
      await revokeInvitation(group.id, revoking);
      toast.success("Invitation revoked", "It can no longer be accepted.");
    } catch (err) {
      toast.error("Could not revoke", err instanceof Error ? err.message : undefined);
    }
    setRevoking(null);
  };

  return (
    <div className="mx-auto w-full max-w-5xl space-y-7">
      <Link
        to="/groups"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-charcoal-soft transition-colors hover:text-wine"
      >
        <ArrowLeft size={15} aria-hidden="true" />
        All groups
      </Link>

      <PageHeader
        title="Invitations"
        subtitle={`Invite people to “${group.name}” and track their responses.`}
        actions={
          isAdmin && (
            <Button icon={<Plus size={16} />} onClick={() => setFormOpen(true)}>
              New invitation
            </Button>
          )
        }
      />

      <GroupTabs isAdmin={isAdmin} />

      {/* Group join code */}
      <section
        aria-label="Group invitation code"
        className="rounded-2xl border border-beige-dark/60 bg-white/60 p-6 shadow-soft"
      >
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-medium uppercase tracking-wide text-charcoal-soft">
              {useBackend ? "Shareable single-use invitation code" : "Group invitation code"}
            </p>
            {code && link ? (
              <>
                <p className="mt-2 break-all font-mono text-lg font-semibold tracking-wider text-wine sm:text-xl">
                  {code}
                </p>
                <p className="mt-2 break-all text-sm text-charcoal-soft">{link}</p>
              </>
            ) : (
              <p className="mt-2 text-sm text-charcoal-soft">
                No active open link yet. Generate a single-use shareable link or create a personal invitation below.
              </p>
            )}
          </div>
          {isAdmin && (
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                icon={<Copy size={14} />}
                loading={generatingShare}
                onClick={handleCopyCode}
              >
                {code ? "Copy code" : "Generate & copy code"}
              </Button>
              <Button
                variant="outline"
                size="sm"
                icon={<Link2 size={14} />}
                loading={generatingShare}
                onClick={handleCopyLink}
              >
                Copy link
              </Button>
              <Button size="sm" icon={<Share2 size={14} />} loading={generatingShare} onClick={share}>
                Share invitation
              </Button>
            </div>
          )}
        </div>
      </section>

      {/* Invitation list */}
      <section aria-label="Invitation list">
        <h2 className="font-display text-lg font-semibold text-charcoal">
          Sent invitations
        </h2>
        {groupInvites.length === 0 ? (
          <div className="mt-4">
            <EmptyState
              icon={<MailOpen size={22} />}
              title="No invitations yet"
              description={
                isAdmin
                  ? "Create an invitation for someone specific, or share the group code above with everyone at once."
                  : "The group administrator hasn't sent any individual invitations yet."
              }
            />
          </div>
        ) : (
          <ul className="mt-4 space-y-3">
            {groupInvites.map((invitation, i) => (
              <InvitationRow
                key={invitation.id}
                invitation={invitation}
                index={i}
                isAdmin={isAdmin}
                onCopyCode={() => copy(invitation.code, "Invitation code")}
                onCopy={() => copy(invitationLink(invitation.code), "Invitation link")}
                onResend={async () => {
                  try {
                    await resendInvitation(group.id, invitation.id);
                    if (useBackend) {
                      await copy(invitationLink(invitation.code), "Invitation link");
                    } else {
                      toast.success("Invitation resent (mock)", `${invitation.inviteeName} was notified again.`);
                    }
                  } catch (err) {
                    toast.error("Could not resend", err instanceof Error ? err.message : undefined);
                  }
                }}
                onRevoke={() => setRevoking(invitation.id)}
              />
            ))}
          </ul>
        )}
      </section>

      {/* New invitation modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title="Create an invitation"
        description={
          useBackend
            ? "Create a personal invitation code & link to share with your friend."
            : "The invitee will be able to join with a personal code (mock — no real email is sent)."
        }
      >
        <form onSubmit={submit} noValidate className="space-y-4">
          {errors.server && (
            <div role="alert" className="rounded-xl border border-wine/30 bg-wine/10 px-4 py-3 text-sm text-wine">
              {errors.server}
            </div>
          )}
          <Input
            label="Invitee name"
            required
            placeholder="e.g. Sara Bekele"
            value={inviteeName}
            error={errors.name}
            onChange={(e) => {
              setInviteeName(e.target.value);
              setErrors((er) => ({ ...er, name: undefined, server: undefined }));
            }}
          />
          <Input
            label="Invitee email"
            required
            type="email"
            placeholder="sara@example.com"
            value={inviteeEmail}
            error={errors.email}
            hint="Must match the email they sign up with to see it in their Invitations page."
            onChange={(e) => {
              setInviteeEmail(e.target.value);
              setErrors((er) => ({ ...er, email: undefined, server: undefined }));
            }}
          />
          <div className="flex justify-end gap-2.5 pt-2">
            <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" icon={<Send size={15} />}>
              Send invitation
            </Button>
          </div>
        </form>
      </Modal>

      {/* Revoke confirmation */}
      <ConfirmDialog
        open={!!revoking}
        onClose={() => setRevoking(null)}
        onConfirm={confirmRevoke}
        title="Revoke invitation"
        confirmLabel="Revoke"
        destructive
        message="The invitee will no longer be able to accept this invitation. This cannot be undone."
      />
    </div>
  );
}

function InvitationRow({
  invitation,
  index,
  isAdmin,
  onCopyCode,
  onCopy,
  onResend,
  onRevoke,
}: {
  invitation: import("@/types").Invitation;
  index: number;
  isAdmin: boolean;
  onCopyCode: () => void;
  onCopy: () => void;
  onResend: () => void;
  onRevoke: () => void;
}) {
  const expired = invitation.status === "expired";

  return (
    <motion.li
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: Math.min(index * 0.05, 0.25) }}
      className="flex flex-col gap-3 rounded-2xl border border-beige-dark/60 bg-white/60 p-5 shadow-soft sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-start gap-3.5">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-wine/10 text-wine">
          <MailOpen size={18} aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="font-medium text-charcoal">{invitation.inviteeName}</p>
          <p className="text-sm text-charcoal-soft">{invitation.inviteeEmail}</p>
          <p className="mt-1 font-mono text-xs text-charcoal-faint">
            Code: {invitation.code}
          </p>
          <p className="text-xs text-charcoal-faint">
            Invited {formatDate(invitation.invitedAt)}
            {invitation.acceptedAt && ` · Accepted ${formatDate(invitation.acceptedAt)}`}
            {!invitation.acceptedAt && expired && ` · Expired ${formatDate(invitation.expiresAt)}`}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
        <InvitationStatusBadge status={invitation.status} />
        {isAdmin && (
          <>
            {invitation.status === "pending" && (
              <>
                <button
                  type="button"
                  onClick={onCopyCode}
                  aria-label="Copy invitation code"
                  title="Copy invitation code"
                  className="rounded-lg border border-beige-dark bg-cream p-2 text-charcoal-soft transition-colors hover:border-wine hover:text-wine"
                >
                  <Copy size={15} />
                </button>
                <button
                  type="button"
                  onClick={onCopy}
                  aria-label="Copy invitation link"
                  title="Copy invitation link"
                  className="rounded-lg border border-beige-dark bg-cream p-2 text-charcoal-soft transition-colors hover:border-wine hover:text-wine"
                >
                  <Link2 size={15} />
                </button>
                <button
                  type="button"
                  onClick={onResend}
                  aria-label="Resend invitation"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-beige-dark bg-cream px-3 py-1.5 text-xs font-medium text-charcoal transition-colors hover:border-wine hover:text-wine"
                >
                  <RefreshCw size={13} aria-hidden="true" />
                  Resend
                </button>
                <button
                  type="button"
                  onClick={onRevoke}
                  aria-label="Revoke invitation"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-wine/40 px-3 py-1.5 text-xs font-medium text-wine transition-colors hover:bg-wine hover:text-cream"
                >
                  <Ban size={13} aria-hidden="true" />
                  Revoke
                </button>
              </>
            )}
          </>
        )}
      </div>
    </motion.li>
  );
}

function InvitationsSkeleton() {
  return (
    <SkeletonRegion
      label="Loading invitations"
      className="mx-auto w-full max-w-5xl space-y-7"
    >
      <Skeleton className="h-4 w-24" />
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-4 w-64" />
        </div>
        <Skeleton className="h-10 w-36 rounded-xl" />
      </div>
      <Skeleton className="h-10 w-full max-w-md rounded-xl" />
      <div className="rounded-2xl border border-beige-dark/60 bg-white/60 p-6 shadow-soft">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="w-full space-y-3">
            <Skeleton className="h-3 w-48" />
            <Skeleton className="h-6 w-56" />
            <Skeleton className="h-4 w-72 max-w-full" />
          </div>
          <div className="flex flex-wrap gap-2">
            <Skeleton className="h-9 w-32 rounded-xl" />
            <Skeleton className="h-9 w-28 rounded-xl" />
            <Skeleton className="h-9 w-36 rounded-xl" />
          </div>
        </div>
      </div>
      <div className="space-y-4">
        <Skeleton className="h-6 w-40" />
        <div className="space-y-3">
          <SkeletonListRow lines={2} />
          <SkeletonListRow lines={2} />
          <SkeletonListRow lines={2} />
        </div>
      </div>
    </SkeletonRegion>
  );
}
