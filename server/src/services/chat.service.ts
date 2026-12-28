import crypto from "node:crypto";
import { prisma } from "../config/database.js";
import type { Message as PrismaMessage } from "../generated/prisma/client.js";
import { AppError } from "../utils/app-error.js";
import { notificationService } from "./notification.service.js";

export type ChatSenderRole = "GIVER" | "RECIPIENT";

export const ANONYMOUS_SANTA_LABEL = "Your Secret Santa";

export interface ConversationRecord {
  id: string;
  groupId: string;
  groupName: string;
  groupAvatar: string;
  assignmentId: string;
  giverUserId: string;
  recipientUserId: string;
  recipientName: string;
  giverEmail?: string | null;
  recipientEmail?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MessageRecord {
  id: string;
  conversationId: string;
  senderRole: ChatSenderRole;
  body: string;
  readByGiver: boolean;
  readByRecipient: boolean;
  createdAt: string;
}

/**
 * Privacy-safe message DTO. Never includes raw user IDs.
 */
export interface SafeMessageView {
  id: string;
  conversationId: string;
  senderRole: ChatSenderRole;
  senderLabel: string;
  body: string;
  read: boolean;
  createdAt: string;
}

/**
 * Privacy-safe conversation DTO.
 * When `viewerRole === "RECIPIENT"`, all giver identifiers are completely omitted.
 */
export interface SafeConversationView {
  id: string;
  groupId: string;
  groupName: string;
  groupAvatar: string;
  viewerRole: ChatSenderRole;
  peerLabel: string;
  unreadCount: number;
  lastMessage: SafeMessageView | null;
  updatedAt: string;
}

export interface ChatRepository {
  findConversationsForUser(
    userId: string,
    groupId?: string,
  ): Promise<ConversationRecord[]>;
  findConversationById(
    conversationId: string,
  ): Promise<ConversationRecord | null>;
  createConversation(
    input: Omit<ConversationRecord, "id" | "createdAt" | "updatedAt">,
  ): Promise<ConversationRecord>;
  listMessages(
    conversationId: string,
    limit: number,
  ): Promise<MessageRecord[]>;
  createMessage(
    conversationId: string,
    senderRole: ChatSenderRole,
    body: string,
  ): Promise<MessageRecord>;
  markConversationRead(
    conversationId: string,
    viewerRole: ChatSenderRole,
  ): Promise<number>;
  countUnreadForConversation(
    conversationId: string,
    viewerRole: ChatSenderRole,
  ): Promise<number>;
  ensureForGroup?(groupId: string): Promise<void>;
}

export class InMemoryChatRepository implements ChatRepository {
  private readonly conversations = new Map<string, ConversationRecord>();
  private readonly messages = new Map<string, MessageRecord[]>();

  clear(): void {
    this.conversations.clear();
    this.messages.clear();
  }

  async findConversationsForUser(
    userId: string,
    groupId?: string,
  ): Promise<ConversationRecord[]> {
    return Array.from(this.conversations.values()).filter((c) => {
      if (groupId && c.groupId !== groupId) return false;
      return c.giverUserId === userId || c.recipientUserId === userId;
    });
  }

  async findConversationById(
    conversationId: string,
  ): Promise<ConversationRecord | null> {
    return this.conversations.get(conversationId) ?? null;
  }

  async createConversation(
    input: Omit<ConversationRecord, "id" | "createdAt" | "updatedAt">,
  ): Promise<ConversationRecord> {
    const existing = Array.from(this.conversations.values()).find(
      (c) => c.assignmentId === input.assignmentId,
    );
    if (existing) return existing;

    const now = new Date().toISOString();
    const record: ConversationRecord = {
      ...input,
      id: `conv_${crypto.randomUUID()}`,
      createdAt: now,
      updatedAt: now,
    };
    this.conversations.set(record.id, record);
    this.messages.set(record.id, []);
    return record;
  }

  async listMessages(
    conversationId: string,
    limit: number,
  ): Promise<MessageRecord[]> {
    const list = this.messages.get(conversationId) ?? [];
    return list.slice(-limit);
  }

  async createMessage(
    conversationId: string,
    senderRole: ChatSenderRole,
    body: string,
  ): Promise<MessageRecord> {
    const conv = this.conversations.get(conversationId);
    if (!conv) {
      throw new AppError("Conversation not found", 404);
    }

    const now = new Date().toISOString();
    const msg: MessageRecord = {
      id: `msg_${crypto.randomUUID()}`,
      conversationId,
      senderRole,
      body,
      readByGiver: senderRole === "GIVER",
      readByRecipient: senderRole === "RECIPIENT",
      createdAt: now,
    };
    const list = this.messages.get(conversationId) ?? [];
    list.push(msg);
    this.messages.set(conversationId, list);
    conv.updatedAt = now;
    return msg;
  }

  async markConversationRead(
    conversationId: string,
    viewerRole: ChatSenderRole,
  ): Promise<number> {
    const list = this.messages.get(conversationId) ?? [];
    let count = 0;
    for (const msg of list) {
      if (viewerRole === "GIVER" && !msg.readByGiver) {
        msg.readByGiver = true;
        count += 1;
      }
      if (viewerRole === "RECIPIENT" && !msg.readByRecipient) {
        msg.readByRecipient = true;
        count += 1;
      }
    }
    return count;
  }

  async countUnreadForConversation(
    conversationId: string,
    viewerRole: ChatSenderRole,
  ): Promise<number> {
    const list = this.messages.get(conversationId) ?? [];
    return list.filter((m) =>
      viewerRole === "GIVER"
        ? !m.readByGiver && m.senderRole === "RECIPIENT"
        : !m.readByRecipient && m.senderRole === "GIVER",
    ).length;
  }
}

export function projectMessageForViewer(
  msg: MessageRecord,
  viewerRole: ChatSenderRole,
  recipientName: string,
): SafeMessageView {
  let senderLabel: string;
  if (msg.senderRole === viewerRole) {
    senderLabel = "You";
  } else {
    senderLabel =
      msg.senderRole === "GIVER" ? ANONYMOUS_SANTA_LABEL : recipientName;
  }

  return {
    id: msg.id,
    conversationId: msg.conversationId,
    senderRole: msg.senderRole,
    senderLabel,
    body: msg.body,
    read: viewerRole === "GIVER" ? msg.readByGiver : msg.readByRecipient,
    createdAt: msg.createdAt,
  };
}

export class ChatService {
  constructor(private readonly repo: ChatRepository) {}

  async ensureConversationForAssignment(
    input: Omit<ConversationRecord, "id" | "createdAt" | "updatedAt">,
  ): Promise<ConversationRecord> {
    return this.repo.createConversation(input);
  }

  async ensureConversationsForGroup(groupId: string): Promise<void> {
    if (this.repo.ensureForGroup) {
      await this.repo.ensureForGroup(groupId);
    }
  }

  private resolveViewerRole(
    conversation: ConversationRecord,
    userId: string,
  ): ChatSenderRole {
    if (conversation.giverUserId === userId) return "GIVER";
    if (conversation.recipientUserId === userId) return "RECIPIENT";
    throw new AppError(
      "You do not have access to this anonymous conversation",
      403,
    );
  }

  async assertConversationMember(
    userId: string,
    conversationId: string,
  ): Promise<{ conversation: ConversationRecord; viewerRole: ChatSenderRole }> {
    const conversation = await this.repo.findConversationById(conversationId);
    if (!conversation) {
      throw new AppError("Conversation not found", 404);
    }
    const viewerRole = this.resolveViewerRole(conversation, userId);
    return { conversation, viewerRole };
  }

  async listConversations(
    userId: string,
    groupId?: string,
  ): Promise<SafeConversationView[]> {
    const conversations = await this.repo.findConversationsForUser(
      userId,
      groupId,
    );

    const views = await Promise.all(
      conversations.map(async (conv) => {
        const viewerRole = this.resolveViewerRole(conv, userId);
        const [unreadCount, lastMessages] = await Promise.all([
          this.repo.countUnreadForConversation(conv.id, viewerRole),
          this.repo.listMessages(conv.id, 1),
        ]);
        const lastRaw = lastMessages[lastMessages.length - 1] ?? null;

        return {
          id: conv.id,
          groupId: conv.groupId,
          groupName: conv.groupName,
          groupAvatar: conv.groupAvatar,
          viewerRole,
          peerLabel:
            viewerRole === "RECIPIENT"
              ? ANONYMOUS_SANTA_LABEL
              : conv.recipientName,
          unreadCount,
          lastMessage: lastRaw
            ? projectMessageForViewer(lastRaw, viewerRole, conv.recipientName)
            : null,
          updatedAt: conv.updatedAt,
        };
      }),
    );

    return views.sort(
      (a, b) =>
        new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
    );
  }

  async getMessages(
    userId: string,
    conversationId: string,
    limit = 100,
  ): Promise<{
    conversation: {
      id: string;
      groupId: string;
      groupName: string;
      groupAvatar: string;
      viewerRole: ChatSenderRole;
      peerLabel: string;
    };
    messages: SafeMessageView[];
  }> {
    const { conversation, viewerRole } = await this.assertConversationMember(
      userId,
      conversationId,
    );
    const raw = await this.repo.listMessages(conversationId, limit);

    return {
      conversation: {
        id: conversation.id,
        groupId: conversation.groupId,
        groupName: conversation.groupName,
        groupAvatar: conversation.groupAvatar,
        viewerRole,
        peerLabel:
          viewerRole === "RECIPIENT"
            ? ANONYMOUS_SANTA_LABEL
            : conversation.recipientName,
      },
      messages: raw.map((m) =>
        projectMessageForViewer(m, viewerRole, conversation.recipientName),
      ),
    };
  }

  async sendMessage(
    userId: string,
    conversationId: string,
    body: string,
  ): Promise<{
    senderView: SafeMessageView;
    peerView: SafeMessageView;
    peerUserId: string;
    senderRole: ChatSenderRole;
    groupId: string;
  }> {
    const { conversation, viewerRole } = await this.assertConversationMember(
      userId,
      conversationId,
    );

    const msg = await this.repo.createMessage(conversationId, viewerRole, body);
    const peerRole: ChatSenderRole =
      viewerRole === "GIVER" ? "RECIPIENT" : "GIVER";
    const peerUserId =
      viewerRole === "GIVER"
        ? conversation.recipientUserId
        : conversation.giverUserId;
    const peerEmail =
      viewerRole === "GIVER"
        ? conversation.recipientEmail ?? undefined
        : conversation.giverEmail ?? undefined;

    await notificationService.notifyNewAnonymousMessage({
      recipientUserId: peerUserId,
      recipientEmail: peerEmail,
      groupId: conversation.groupId,
      senderLabel:
        viewerRole === "GIVER"
          ? ANONYMOUS_SANTA_LABEL
          : conversation.recipientName,
      previewText: msg.body,
    });

    return {
      senderView: projectMessageForViewer(
        msg,
        viewerRole,
        conversation.recipientName,
      ),
      peerView: projectMessageForViewer(
        msg,
        peerRole,
        conversation.recipientName,
      ),
      peerUserId,
      senderRole: viewerRole,
      groupId: conversation.groupId,
    };
  }

  async markAsRead(
    userId: string,
    conversationId: string,
  ): Promise<{ markedCount: number }> {
    const { viewerRole } = await this.assertConversationMember(
      userId,
      conversationId,
    );
    const markedCount = await this.repo.markConversationRead(
      conversationId,
      viewerRole,
    );
    return { markedCount };
  }

  async getTotalUnreadCount(userId: string): Promise<number> {
    const conversations = await this.repo.findConversationsForUser(userId);
    const counts = await Promise.all(
      conversations.map((conv) => {
        const viewerRole = this.resolveViewerRole(conv, userId);
        return this.repo.countUnreadForConversation(conv.id, viewerRole);
      }),
    );
    return counts.reduce((sum, c) => sum + c, 0);
  }
}

interface PrismaConversationRow {
  id: string;
  groupId: string;
  assignmentId: string;
  giverUserId: string;
  recipientUserId: string;
  createdAt: Date;
  updatedAt: Date;
  group: { name: string; avatar: string };
  assignment: { recipientName: string };
  giver?: { email: string } | null;
  recipient?: { email: string } | null;
}

function toConversationRecord(row: PrismaConversationRow): ConversationRecord {
  return {
    id: row.id,
    groupId: row.groupId,
    groupName: row.group.name,
    groupAvatar: row.group.avatar ?? "gift",
    assignmentId: row.assignmentId,
    giverUserId: row.giverUserId,
    recipientUserId: row.recipientUserId,
    recipientName: row.assignment.recipientName,
    giverEmail: row.giver?.email ?? null,
    recipientEmail: row.recipient?.email ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function toMessageRecord(row: PrismaMessage): MessageRecord {
  return {
    id: row.id,
    conversationId: row.conversationId,
    senderRole: row.senderRole,
    body: row.body,
    readByGiver: row.readByGiver,
    readByRecipient: row.readByRecipient,
    createdAt: row.createdAt.toISOString(),
  };
}

const conversationInclude = {
  group: { select: { name: true, avatar: true } },
  assignment: { select: { recipientName: true } },
  giver: { select: { email: true } },
  recipient: { select: { email: true } },
} as const;

export class PrismaChatRepository implements ChatRepository {
  async ensureForGroup(groupId: string): Promise<void> {
    const assignments = await prisma.assignment.findMany({
      where: { groupId },
      select: {
        id: true,
        groupId: true,
        giverUserId: true,
        recipientUserId: true,
      },
    });

    for (const assignment of assignments) {
      if (!assignment.giverUserId || !assignment.recipientUserId) continue;
      await prisma.conversation.upsert({
        where: { assignmentId: assignment.id },
        update: {},
        create: {
          groupId: assignment.groupId,
          assignmentId: assignment.id,
          giverUserId: assignment.giverUserId,
          recipientUserId: assignment.recipientUserId,
        },
      });
    }
  }

  async findConversationsForUser(
    userId: string,
    groupId?: string,
  ): Promise<ConversationRecord[]> {
    const assignments = await prisma.assignment.findMany({
      where: {
        OR: [{ giverUserId: userId }, { recipientUserId: userId }],
        ...(groupId ? { groupId } : {}),
      },
      select: {
        id: true,
        groupId: true,
        giverUserId: true,
        recipientUserId: true,
      },
    });

    for (const assignment of assignments) {
      if (!assignment.giverUserId || !assignment.recipientUserId) continue;
      await prisma.conversation.upsert({
        where: { assignmentId: assignment.id },
        update: {},
        create: {
          groupId: assignment.groupId,
          assignmentId: assignment.id,
          giverUserId: assignment.giverUserId,
          recipientUserId: assignment.recipientUserId,
        },
      });
    }

    const rows = await prisma.conversation.findMany({
      where: {
        OR: [{ giverUserId: userId }, { recipientUserId: userId }],
        ...(groupId ? { groupId } : {}),
      },
      include: conversationInclude,
      orderBy: { updatedAt: "desc" },
    });

    return rows.map((row) => toConversationRecord(row as PrismaConversationRow));
  }

  async findConversationById(
    conversationId: string,
  ): Promise<ConversationRecord | null> {
    const row = await prisma.conversation.findUnique({
      where: { id: conversationId },
      include: conversationInclude,
    });
    return row ? toConversationRecord(row as PrismaConversationRow) : null;
  }

  async createConversation(
    input: Omit<ConversationRecord, "id" | "createdAt" | "updatedAt">,
  ): Promise<ConversationRecord> {
    const row = await prisma.conversation.upsert({
      where: { assignmentId: input.assignmentId },
      update: {},
      create: {
        groupId: input.groupId,
        assignmentId: input.assignmentId,
        giverUserId: input.giverUserId,
        recipientUserId: input.recipientUserId,
      },
      include: conversationInclude,
    });
    return toConversationRecord(row as PrismaConversationRow);
  }

  async listMessages(
    conversationId: string,
    limit: number,
  ): Promise<MessageRecord[]> {
    const rows = await prisma.message.findMany({
      where: { conversationId },
      orderBy: { createdAt: "desc" },
      take: limit,
    });
    return rows.reverse().map(toMessageRecord);
  }

  async createMessage(
    conversationId: string,
    senderRole: ChatSenderRole,
    body: string,
  ): Promise<MessageRecord> {
    const created = await prisma.$transaction(async (tx) => {
      const msg = await tx.message.create({
        data: {
          conversationId,
          senderRole,
          body,
          readByGiver: senderRole === "GIVER",
          readByRecipient: senderRole === "RECIPIENT",
        },
      });

      await tx.conversation.update({
        where: { id: conversationId },
        data: { updatedAt: new Date() },
      });

      return msg;
    });

    return toMessageRecord(created);
  }

  async markConversationRead(
    conversationId: string,
    viewerRole: ChatSenderRole,
  ): Promise<number> {
    const result =
      viewerRole === "GIVER"
        ? await prisma.message.updateMany({
            where: { conversationId, readByGiver: false },
            data: { readByGiver: true },
          })
        : await prisma.message.updateMany({
            where: { conversationId, readByRecipient: false },
            data: { readByRecipient: true },
          });
    return result.count;
  }

  async countUnreadForConversation(
    conversationId: string,
    viewerRole: ChatSenderRole,
  ): Promise<number> {
    return viewerRole === "GIVER"
      ? prisma.message.count({
          where: {
            conversationId,
            readByGiver: false,
            senderRole: "RECIPIENT",
          },
        })
      : prisma.message.count({
          where: {
            conversationId,
            readByRecipient: false,
            senderRole: "GIVER",
          },
        });
  }
}

export const defaultChatRepo = new PrismaChatRepository();
export const chatService = new ChatService(defaultChatRepo);
