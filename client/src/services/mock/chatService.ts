import type {
  AnonymousChatThread,
  Assignment,
  ChatMessage,
  ChatViewerRole,
  Group,
  User,
} from "@/types";
import { ANONYMOUS_SANTA_LABEL } from "@/lib/privacy";
import { getAllDraws } from "./assignmentService";
import { getGroupsForUser } from "./groupService";
import { generateId, readCollection, seedIfEmpty, writeCollection } from "./persistence";
import { SEED_ASSIGNMENTS } from "./seed";

const MESSAGES_KEY = "chat_messages";
const ASSIGNMENTS_KEY = "assignments";

const SEED_MESSAGES: ChatMessage[] = [
  {
    id: "msg-001",
    threadId: "asg-win-001",
    groupId: "grp-winter-004",
    senderRole: "giver",
    body: "Hi Hana! Quick Secret Santa question — do you prefer herbal teas or floral teas?",
    readByGiver: true,
    readByRecipient: true,
    createdAt: "2026-12-11T10:15:00.000Z",
  },
  {
    id: "msg-002",
    threadId: "asg-win-001",
    groupId: "grp-winter-004",
    senderRole: "recipient",
    body: "Hello Secret Santa! Herbal teas like chamomile or mint are my favorite.",
    readByGiver: false,
    readByRecipient: true,
    createdAt: "2026-12-11T11:05:00.000Z",
  },
  {
    id: "msg-003",
    threadId: "asg-win-004",
    groupId: "grp-winter-004",
    senderRole: "giver",
    body: "Hello Emma! Your Secret Santa here — what's your favorite cozy winter drink?",
    readByGiver: true,
    readByRecipient: false,
    createdAt: "2026-12-12T15:20:00.000Z",
  },
];

function loadMessages(): ChatMessage[] {
  return seedIfEmpty(MESSAGES_KEY, () => SEED_MESSAGES);
}

function saveMessages(messages: ChatMessage[]): void {
  writeCollection(MESSAGES_KEY, messages);
}

function loadAssignmentsInternal(): Assignment[] {
  // Ensures seeded draws exist before looking up threads.
  getAllDraws();
  return readCollection<Assignment>(ASSIGNMENTS_KEY) ?? SEED_ASSIGNMENTS;
}

function buildThread(
  assignment: Assignment,
  group: Group,
  viewerRole: ChatViewerRole,
  allMessages: ChatMessage[]
): AnonymousChatThread {
  const threadMessages = allMessages
    .filter((m) => m.threadId === assignment.id)
    .sort(
      (a, b) =>
        new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );

  const unreadCount = threadMessages.filter((m) =>
    viewerRole === "giver"
      ? !m.readByGiver && m.senderRole === "recipient"
      : !m.readByRecipient && m.senderRole === "giver"
  ).length;

  return {
    threadId: assignment.id,
    groupId: group.id,
    groupName: group.name,
    groupAvatar: group.avatar,
    viewerRole,
    // Strict privacy rule: recipient ALWAYS sees "Your Secret Santa" only.
    peerLabel:
      viewerRole === "recipient"
        ? ANONYMOUS_SANTA_LABEL
        : assignment.recipientName,
    subtitle:
      viewerRole === "recipient"
        ? "Anonymous message thread with your Secret Santa"
        : `You are ${assignment.recipientName}'s Secret Santa (your identity stays hidden)`,
    unreadCount,
    lastMessage: threadMessages[threadMessages.length - 1] ?? null,
    messages: threadMessages,
  };
}

/**
 * Returns all anonymous chat threads accessible to `user` (optionally scoped to `groupId`).
 * Enforces anonymous identity: recipient threads never expose giver metadata.
 */
export function getChatThreadsForUser(
  user: User,
  groupId?: string
): AnonymousChatThread[] {
  const groups = getGroupsForUser(user).filter((g) =>
    groupId ? g.id === groupId : true
  );
  const groupMap = new Map(groups.map((g) => [g.id, g]));
  const assignments = loadAssignmentsInternal();
  const messages = loadMessages();

  const threads: AnonymousChatThread[] = [];

  for (const a of assignments) {
    const group = groupMap.get(a.groupId);
    if (!group) continue;

    if (a.giverUserId === user.id) {
      threads.push(buildThread(a, group, "giver", messages));
    }
    if (a.recipientUserId === user.id) {
      threads.push(buildThread(a, group, "recipient", messages));
    }
  }

  return threads.sort((a, b) => {
    const aTime = a.lastMessage
      ? new Date(a.lastMessage.createdAt).getTime()
      : 0;
    const bTime = b.lastMessage
      ? new Date(b.lastMessage.createdAt).getTime()
      : 0;
    return bTime - aTime;
  });
}

export function sendMessage(
  user: User,
  threadId: string,
  body: string
): ChatMessage {
  const text = body.trim();
  if (!text) throw new Error("Message cannot be empty.");

  const assignment = loadAssignmentsInternal().find((a) => a.id === threadId);
  if (!assignment) throw new Error("Conversation not found.");

  let senderRole: ChatViewerRole | null = null;
  if (assignment.giverUserId === user.id) senderRole = "giver";
  else if (assignment.recipientUserId === user.id) senderRole = "recipient";

  if (!senderRole) {
    throw new Error("You do not have access to this anonymous chat thread.");
  }

  const msg: ChatMessage = {
    id: generateId("msg"),
    threadId,
    groupId: assignment.groupId,
    senderRole,
    body: text,
    readByGiver: senderRole === "giver",
    readByRecipient: senderRole === "recipient",
    createdAt: new Date().toISOString(),
  };

  const messages = loadMessages();
  messages.push(msg);
  saveMessages(messages);
  return msg;
}

export function markThreadRead(user: User, threadId: string): void {
  const assignment = loadAssignmentsInternal().find((a) => a.id === threadId);
  if (!assignment) return;

  const isGiver = assignment.giverUserId === user.id;
  const isRecipient = assignment.recipientUserId === user.id;
  if (!isGiver && !isRecipient) return;

  const messages = loadMessages();
  let changed = false;
  for (const m of messages) {
    if (m.threadId !== threadId) continue;
    if (isGiver && !m.readByGiver) {
      m.readByGiver = true;
      changed = true;
    }
    if (isRecipient && !m.readByRecipient) {
      m.readByRecipient = true;
      changed = true;
    }
  }
  if (changed) saveMessages(messages);
}

/**
 * Generates a realistic simulated reply from the opposite party in mock mode.
 */
export function appendSimulatedReply(
  user: User,
  threadId: string,
  userMessage: string
): ChatMessage | null {
  const assignment = loadAssignmentsInternal().find((a) => a.id === threadId);
  if (!assignment) return null;

  const viewerRole: ChatViewerRole =
    assignment.giverUserId === user.id ? "giver" : "recipient";
  const replyRole: ChatViewerRole =
    viewerRole === "giver" ? "recipient" : "giver";

  const lower = userMessage.toLowerCase();
  let replyBody: string;

  if (replyRole === "recipient") {
    if (lower.includes("color")) {
      replyBody = "I really love warm forest green, cream, and deep burgundy tones!";
    } else if (lower.includes("coffee") || lower.includes("tea")) {
      replyBody = "Definitely a cozy cup of Ethiopian coffee or herbal tea!";
    } else if (lower.includes("allerg") || lower.includes("avoid")) {
      replyBody = "Thanks for checking! No major allergies, just prefer light or unscented items.";
    } else {
      replyBody = "Thank you for asking! Anything thoughtful within the budget will make my day.";
    }
  } else {
    replyBody =
      "Got it — noted! Keeping your Secret Santa surprise under wraps until exchange day.";
  }

  const msg: ChatMessage = {
    id: generateId("msg"),
    threadId,
    groupId: assignment.groupId,
    senderRole: replyRole,
    body: replyBody,
    readByGiver: replyRole === "giver",
    readByRecipient: replyRole === "recipient",
    createdAt: new Date().toISOString(),
  };

  const messages = loadMessages();
  messages.push(msg);
  saveMessages(messages);
  return msg;
}
