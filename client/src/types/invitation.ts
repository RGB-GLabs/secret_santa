export type InvitationStatus =
  | "pending"
  | "accepted"
  | "declined"
  | "expired"
  | "revoked";

export const INVITATION_STATUS_LABELS: Record<InvitationStatus, string> = {
  pending: "Pending",
  accepted: "Accepted",
  declined: "Declined",
  expired: "Expired",
  revoked: "Revoked",
};

export interface Invitation {
  id: string;
  groupId: string;
  /** Per-invitee code. The group also has a general join code. */
  code: string;
  inviteeName: string;
  inviteeEmail: string;
  status: InvitationStatus;
  invitedAt: string;
  acceptedAt: string | null;
  /** Mock expiry timestamp. */
  expiresAt: string;
  revokedAt: string | null;
}

export interface CreateInvitationInput {
  groupId: string;
  inviteeName: string;
  inviteeEmail: string;
}

/** Result of validating an invitation code for the join flow. */
export interface InvitationValidation {
  valid: boolean;
  reason?:
    | "not_found"
    | "revoked"
    | "expired"
    | "already_member"
    | "registration_closed"
    | "deadline_passed";
  groupName?: string;
}
