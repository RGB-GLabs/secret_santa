import type {
  CreateInvitationInput,
  Group,
  Invitation,
  InvitationValidation,
  User,
} from "@/types";
import { INVITATION_STATUS_LABELS } from "@/types/invitation";
import { getGroupByInvitationCode, getGroupById, logActivity } from "./groupService";
import { addJoinedParticipant, isMember } from "./participantService";
import {
  generateId,
  generateInvitationCode,
  seedIfEmpty,
  writeCollection,
} from "./persistence";
import { SEED_INVITATIONS } from "./seed";

const INVITATIONS_KEY = "invitations";

export class InvitationError extends Error {
  constructor(
    public code:
      | "not_found"
      | "revoked"
      | "expired"
      | "already_member"
      | "registration_closed"
      | "deadline_passed"
      | "forbidden"
      | "invalid_email"
      | "duplicate_invitation",
    message: string
  ) {
    super(message);
  }
}

function load(): Invitation[] {
  return seedIfEmpty(INVITATIONS_KEY, () => SEED_INVITATIONS);
}

function save(invitations: Invitation[]): void {
  writeCollection(INVITATIONS_KEY, invitations);
}

/** Auto-expires pending invitations whose window has passed. */
function refreshExpiries(invitations: Invitation[]): Invitation[] {
  const now = Date.now();
  let changed = false;
  for (const invitation of invitations) {
    if (
      invitation.status === "pending" &&
      new Date(invitation.expiresAt).getTime() < now
    ) {
      invitation.status = "expired";
      changed = true;
    }
  }
  if (changed) save(invitations);
  return invitations;
}

export function getInvitations(groupId: string): Invitation[] {
  return refreshExpiries(load())
    .filter((i) => i.groupId === groupId)
    .sort(
      (a, b) =>
        new Date(b.invitedAt).getTime() - new Date(a.invitedAt).getTime()
    );
}

export function getInvitationsForUser(user: User): Invitation[] {
  return refreshExpiries(load())
    .filter((i) => i.inviteeEmail.toLowerCase() === user.email.toLowerCase())
    .sort(
      (a, b) =>
        new Date(b.invitedAt).getTime() - new Date(a.invitedAt).getTime()
    );
}

export function getInvitationById(invitationId: string): Invitation | null {
  return load().find((i) => i.id === invitationId) ?? null;
}

/** Resolves a join code to either a direct invitation or a group's code. */
export function resolveCode(
  code: string
): { invitation: Invitation | null; group: Group | null } {
  const normalized = code.trim().toUpperCase();
  if (!normalized) return { invitation: null, group: null };

  const invitation = refreshExpiries(load()).find((i) => i.code === normalized);
  if (invitation) {
    const group = getGroupById(invitation.groupId);
    return { invitation, group };
  }
  return { invitation: null, group: getGroupByInvitationCode(normalized) };
}

/**
 * Full validation for the join flow. Returns a verdict for both the
 * invitation record and the group's registration window.
 */
export function validateInvitationCode(
  user: User,
  code: string
): InvitationValidation & { invitation?: Invitation | null; group?: Group | null } {
  const { invitation, group } = resolveCode(code);

  if (!group) {
    return { valid: false, reason: "not_found" };
  }

  if (invitation) {
    if (invitation.status === "revoked") {
      return { valid: false, reason: "revoked", groupName: group.name, invitation, group };
    }
    if (invitation.status === "expired") {
      return { valid: false, reason: "expired", groupName: group.name, invitation, group };
    }
    if (invitation.status !== "pending") {
      return { valid: false, reason: "not_found", groupName: group.name, invitation, group };
    }
  }

  if (new Date(group.registrationDeadline).getTime() < Date.now()) {
    return { valid: false, reason: "deadline_passed", groupName: group.name, invitation, group };
  }
  if (group.status !== "registration_open") {
    return { valid: false, reason: "registration_closed", groupName: group.name, invitation, group };
  }
  if (group.ownerId === user.id || isMember(user.id, group.id)) {
    return { valid: false, reason: "already_member", groupName: group.name, invitation, group };
  }

  return { valid: true, groupName: group.name, invitation, group };
}

export function createInvitation(
  actor: User,
  group: Group,
  input: CreateInvitationInput
): Invitation {
  if (group.ownerId !== actor.id) {
    throw new InvitationError("forbidden", "Only the administrator can send invitations.");
  }
  const email = input.inviteeEmail.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new InvitationError("invalid_email", "Please enter a valid email address.");
  }

  const invitations = load();
  const clash = invitations.find(
    (i) =>
      i.groupId === group.id &&
      i.inviteeEmail.toLowerCase() === email &&
      i.status === "pending"
  );
  if (clash) {
    throw new InvitationError(
      "duplicate_invitation",
      "A pending invitation for this email already exists."
    );
  }

  let code = generateInvitationCode(8);
  while (invitations.some((i) => i.code === code)) {
    code = generateInvitationCode(8);
  }

  const invitation: Invitation = {
    id: generateId("inv"),
    groupId: group.id,
    code,
    inviteeName: input.inviteeName.trim(),
    inviteeEmail: email,
    status: "pending",
    invitedAt: new Date().toISOString(),
    acceptedAt: null,
    expiresAt: new Date(
      Math.min(
        new Date(group.registrationDeadline).getTime(),
        Date.now() + 14 * 86_400_000
      )
    ).toISOString(),
    revokedAt: null,
  };
  invitations.unshift(invitation);
  save(invitations);

  logActivity({
    groupId: group.id,
    actorName: actor.fullName,
    type: "invitation_sent",
    message: `${actor.fullName} invited ${invitation.inviteeName} to “${group.name}”.`,
  });

  return invitation;
}

/** Mock resend — refreshes the invite date. */
export function resendInvitation(actor: User, group: Group, invitationId: string): void {
  if (group.ownerId !== actor.id) {
    throw new InvitationError("forbidden", "Only the administrator can resend invitations.");
  }
  const invitations = load();
  const invitation = invitations.find((i) => i.id === invitationId);
  if (!invitation) throw new InvitationError("not_found", "Invitation not found.");
  invitation.invitedAt = new Date().toISOString();
  invitation.status = "pending";
  invitation.revokedAt = null;
  invitation.expiresAt = new Date(
    Math.min(
      new Date(group.registrationDeadline).getTime(),
      Date.now() + 14 * 86_400_000
    )
  ).toISOString();
  save(invitations);
}

export function revokeInvitation(actor: User, group: Group, invitationId: string): void {
  if (group.ownerId !== actor.id) {
    throw new InvitationError("forbidden", "Only the administrator can revoke invitations.");
  }
  const invitations = load();
  const invitation = invitations.find((i) => i.id === invitationId);
  if (!invitation) throw new InvitationError("not_found", "Invitation not found.");
  if (invitation.status !== "pending" && invitation.status !== "expired") {
    throw new InvitationError("forbidden", "Only pending invitations can be revoked.");
  }
  invitation.status = "revoked";
  invitation.revokedAt = new Date().toISOString();
  save(invitations);
}

/** The authenticated user accepts an invitation or a group join code. */
export function acceptInvitation(user: User, code: string): { group: Group } {
  const verdict = validateInvitationCode(user, code);
  if (!verdict.valid || !verdict.group) {
    const messages: Record<string, string> = {
      not_found: "We couldn't find that invitation — check the code and try again.",
      revoked: "This invitation has been revoked.",
      expired: "This invitation has expired.",
      already_member: "You are already a member of this group.",
      registration_closed: "Registration for this group is closed.",
      deadline_passed: "The registration deadline for this group has passed.",
    };
    throw new InvitationError(
      (verdict.reason ?? "not_found") as InstanceType<typeof InvitationError>["code"],
      messages[verdict.reason ?? "not_found"]
    );
  }

  const group = verdict.group;
  const participant = addJoinedParticipant(user, group);

  const invitations = load();
  if (verdict.invitation) {
    const record = invitations.find((i) => i.id === verdict.invitation!.id);
    if (record) {
      record.status = "accepted";
      record.acceptedAt = new Date().toISOString();
      save(invitations);
    }
  } else {
    // Accepted through the group's general join code.
    logActivity({
      groupId: group.id,
      actorName: user.fullName,
      type: "invitation_accepted",
      message: `${user.fullName} joined “${group.name}” with the group code.`,
    });
  }

  void participant;
  return { group };
}

export function declineInvitation(user: User, invitationId: string): void {
  const invitations = load();
  const invitation = invitations.find((i) => i.id === invitationId);
  if (!invitation || invitation.inviteeEmail.toLowerCase() !== user.email.toLowerCase()) {
    throw new InvitationError("not_found", "Invitation not found.");
  }
  if (invitation.status !== "pending") {
    throw new InvitationError("forbidden", "Only pending invitations can be declined.");
  }
  invitation.status = "declined";
  save(invitations);

  const group = getGroupById(invitation.groupId);
  if (group) {
    logActivity({
      groupId: group.id,
      actorName: invitation.inviteeName,
      type: "invitation_declined",
      message: `${invitation.inviteeName} declined the invitation to “${group.name}”.`,
    });
  }
}

export const invitationStatusLabel = (status: Invitation["status"]): string =>
  INVITATION_STATUS_LABELS[status];

/** Mock invitation URL shown in the UI (frontend demonstration only). */
export function invitationLink(code: string): string {
  return `https://secretsanta.example/join/${code}`;
}

/** Every invitation record across all groups. */
export function getAllInvitations(): Invitation[] {
  return refreshExpiries(load());
}
