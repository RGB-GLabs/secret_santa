import {
  apiClient,
  getAccessToken,
  USE_MOCK_SERVICES,
} from "@/services/api/apiClient";
import * as mockChatService from "@/services/mock/chatService";
import { ANONYMOUS_SANTA_LABEL } from "@/lib/privacy";
import type {
  AnonymousChatThread,
  ChatMessage,
  ChatViewerRole,
  User,
} from "@/types";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function canUseChatBackend(id?: string): boolean {
  if (USE_MOCK_SERVICES || !getAccessToken()) return false;
  return id === undefined || UUID_REGEX.test(id);
}

export interface BackendSafeMessageView {
  id: string;
  conversationId: string;
  senderRole: "GIVER" | "RECIPIENT";
  senderLabel: string;
  body: string;
  read: boolean;
  createdAt: string;
}

export interface BackendSafeConversationView {
  id: string;
  groupId: string;
  groupName: string;
  groupAvatar: string;
  viewerRole: "GIVER" | "RECIPIENT";
  peerLabel: string;
  unreadCount: number;
  lastMessage: BackendSafeMessageView | null;
  updatedAt: string;
}

function toClientRole(role: "GIVER" | "RECIPIENT"): ChatViewerRole {
  return role === "GIVER" ? "giver" : "recipient";
}

export function mapBackendMessage(
  msg: BackendSafeMessageView,
  groupId: string,
  viewerRole: ChatViewerRole
): ChatMessage {
  const senderRole = toClientRole(msg.senderRole);
  const readByGiver =
    senderRole === "giver" ? true : viewerRole === "giver" ? msg.read : true;
  const readByRecipient =
    senderRole === "recipient"
      ? true
      : viewerRole === "recipient"
        ? msg.read
        : true;

  return {
    id: msg.id,
    threadId: msg.conversationId,
    groupId,
    senderRole,
    body: msg.body,
    readByGiver,
    readByRecipient,
    createdAt: msg.createdAt,
  };
}

function mapBackendConversation(
  conv: BackendSafeConversationView,
  existingMessages: ChatMessage[] = []
): AnonymousChatThread {
  const viewerRole = toClientRole(conv.viewerRole);
  // Enforce strict anonymity: recipient always sees "Your Secret Santa"
  const peerLabel =
    viewerRole === "recipient" ? ANONYMOUS_SANTA_LABEL : conv.peerLabel;

  const lastMessage = conv.lastMessage
    ? mapBackendMessage(conv.lastMessage, conv.groupId, viewerRole)
    : existingMessages[existingMessages.length - 1] ?? null;

  return {
    threadId: conv.id,
    groupId: conv.groupId,
    groupName: conv.groupName,
    groupAvatar: conv.groupAvatar || "gift",
    viewerRole,
    peerLabel,
    subtitle:
      viewerRole === "recipient"
        ? "Anonymous message thread with your Secret Santa"
        : `You are ${peerLabel}'s Secret Santa (your identity stays hidden)`,
    unreadCount: conv.unreadCount,
    lastMessage,
    messages:
      existingMessages.length > 0
        ? existingMessages
        : lastMessage
          ? [lastMessage]
          : [],
  };
}

export async function getThreadsForUser(
  user: User,
  groupId?: string,
  existingById?: Map<string, AnonymousChatThread>
): Promise<AnonymousChatThread[]> {
  if (!canUseChatBackend(groupId)) {
    return mockChatService.getChatThreadsForUser(user, groupId);
  }

  const query = groupId ? `?groupId=${encodeURIComponent(groupId)}` : "";
  const data = await apiClient.requestData<{
    conversations: BackendSafeConversationView[];
  }>(`/chat/conversations${query}`);

  return data.conversations.map((conv) =>
    mapBackendConversation(conv, existingById?.get(conv.id)?.messages ?? [])
  );
}

export async function getConversationMessages(
  threadId: string,
  groupId?: string
): Promise<{
  thread: AnonymousChatThread;
  messages: ChatMessage[];
}> {
  if (!canUseChatBackend(threadId)) {
    throw new Error("Backend chat unavailable for mock thread");
  }

  const data = await apiClient.requestData<{
    conversation: BackendSafeConversationView;
    messages: BackendSafeMessageView[];
  }>(`/chat/conversations/${threadId}/messages?limit=100`);

  const viewerRole = toClientRole(data.conversation.viewerRole);
  const effectiveGroupId = groupId ?? data.conversation.groupId;
  const messages = data.messages.map((m) =>
    mapBackendMessage(m, effectiveGroupId, viewerRole)
  );
  const thread = mapBackendConversation(data.conversation, messages);
  return { thread, messages };
}

export async function sendMessage(
  user: User,
  threadId: string,
  body: string,
  groupId?: string
): Promise<ChatMessage> {
  if (!canUseChatBackend(threadId)) {
    return mockChatService.sendMessage(user, threadId, body);
  }

  const data = await apiClient.requestData<{
    message: BackendSafeMessageView;
  }>(`/chat/conversations/${threadId}/messages`, {
    method: "POST",
    body: { body: body.trim() },
  });

  // Determine viewerRole from senderRole (the viewer is always the sender)
  const viewerRole = toClientRole(data.message.senderRole);
  return mapBackendMessage(data.message, groupId ?? "", viewerRole);
}

export async function markThreadRead(
  user: User,
  threadId: string
): Promise<void> {
  if (!canUseChatBackend(threadId)) {
    mockChatService.markThreadRead(user, threadId);
    return;
  }

  await apiClient.requestData<{ markedCount: number }>(
    `/chat/conversations/${threadId}/read`,
    { method: "PATCH" }
  );
}

export async function getUnreadChatCount(): Promise<number> {
  if (!canUseChatBackend()) return 0;
  const data = await apiClient.requestData<{ unreadCount: number }>(
    "/chat/unread-count"
  );
  return data.unreadCount;
}
