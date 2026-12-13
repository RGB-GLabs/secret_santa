import type { Assignment, MyAssignmentView } from "@/types";

export const ANONYMOUS_SANTA_LABEL = "Your Secret Santa";

/**
 * Strips giver identity and returns only recipient-facing fields.
 * Used across assignment views so participants never see giver metadata
 * or other participants' pairings.
 */
export function projectAssignmentForParticipant(
  assignment: Assignment
): MyAssignmentView {
  return {
    id: assignment.id,
    groupId: assignment.groupId,
    drawId: assignment.drawId,
    recipientParticipantId: assignment.recipientParticipantId,
    recipientName: assignment.recipientName,
    recipientGender: assignment.recipientGender,
    isRevealed: assignment.isRevealed,
    revealedAt: assignment.revealedAt,
  };
}

/**
 * Resolves the safe display title in anonymous chat threads.
 * - A recipient ALWAYS sees "Your Secret Santa" (never giver name/ID/gender).
 * - A gift giver sees the recipient's name.
 */
export function getAnonymousChatPeerLabel(
  viewerRole: "giver" | "recipient",
  recipientName: string
): string {
  return viewerRole === "recipient" ? ANONYMOUS_SANTA_LABEL : recipientName;
}

/**
 * Strips any accidental giver identity fields from recipient-facing chat payloads.
 */
export interface RecipientSafeMessage {
  id: string;
  threadId: string;
  senderRole: "giver" | "recipient";
  senderLabel: string;
  body: string;
  createdAt: string;
}

export function sanitizeMessageForRecipient(msg: {
  id: string;
  threadId: string;
  senderRole: "giver" | "recipient";
  body: string;
  createdAt: string;
}): RecipientSafeMessage {
  return {
    id: msg.id,
    threadId: msg.threadId,
    senderRole: msg.senderRole,
    senderLabel:
      msg.senderRole === "giver" ? ANONYMOUS_SANTA_LABEL : "You",
    body: msg.body,
    createdAt: msg.createdAt,
  };
}
