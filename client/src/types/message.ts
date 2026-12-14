export type ChatViewerRole = "giver" | "recipient";

export interface ChatMessage {
  id: string;
  threadId: string;
  groupId: string;
  senderRole: ChatViewerRole;
  body: string;
  readByGiver: boolean;
  readByRecipient: boolean;
  createdAt: string;
}

/**
 * Privacy-safe thread view returned to the UI.
 * Never exposes the giver's name, userId, participantId, gender, or email
 * when `viewerRole === "recipient"`.
 */
export interface AnonymousChatThread {
  threadId: string;
  groupId: string;
  groupName: string;
  groupAvatar: string;
  viewerRole: ChatViewerRole;
  peerLabel: string;
  subtitle: string;
  unreadCount: number;
  lastMessage: ChatMessage | null;
  messages: ChatMessage[];
}

export const GIVER_SUGGESTED_QUESTIONS = [
  "What colors or styles do you enjoy most?",
  "Are you more of a coffee, tea, or hot chocolate person?",
  "Any hobbies you've been wanting to try lately?",
  "Are there any items or scents I should avoid?",
] as const;

export const RECIPIENT_SUGGESTED_QUESTIONS = [
  "Hi Secret Santa! Let me know if you need any extra gift hints.",
  "Happy to share my clothing or mug preferences if helpful!",
  "Looking forward to the gift exchange!",
] as const;
