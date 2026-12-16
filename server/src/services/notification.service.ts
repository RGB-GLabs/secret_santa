import crypto from "node:crypto";
import { prisma } from "../config/database.js";
import type { Notification as PrismaNotification } from "../generated/prisma/client.js";
import { AppError } from "../utils/app-error.js";
import { emailService } from "./email.service.js";
import type {
  ListNotificationsQuery,
  NotificationType,
} from "../validators/notification.validator.js";

export interface NotificationRecord {
  id: string;
  userId: string;
  groupId: string | null;
  type: NotificationType;
  title: string;
  message: string;
  actionUrl: string | null;
  read: boolean;
  emailSent: boolean;
  createdAt: string;
}

export interface CreateNotificationInput {
  userId: string;
  groupId?: string | null;
  type: NotificationType;
  title: string;
  message: string;
  actionUrl?: string | null;
}

export interface NotificationEmailPayload {
  to: string;
  subject: string;
  text: string;
  actionUrl?: string | null;
}

export interface NotificationEmailAdapter {
  sendEmail(payload: NotificationEmailPayload): Promise<boolean>;
}

export class InMemoryNotificationEmailAdapter implements NotificationEmailAdapter {
  public readonly sent: NotificationEmailPayload[] = [];

  async sendEmail(payload: NotificationEmailPayload): Promise<boolean> {
    this.sent.push(payload);
    return true;
  }

  clear(): void {
    this.sent.length = 0;
  }
}

export interface NotificationRepository {
  create(input: CreateNotificationInput, emailSent: boolean): Promise<NotificationRecord>;
  findByUser(userId: string, query: ListNotificationsQuery): Promise<NotificationRecord[]>;
  countUnread(userId: string): Promise<number>;
  findById(notificationId: string): Promise<NotificationRecord | null>;
  markRead(userId: string, notificationId: string): Promise<NotificationRecord>;
  markAllRead(userId: string): Promise<number>;
  delete(userId: string, notificationId: string): Promise<void>;
}

export class InMemoryNotificationRepository implements NotificationRepository {
  private readonly items: NotificationRecord[] = [];

  clear(): void {
    this.items.length = 0;
  }

  async create(
    input: CreateNotificationInput,
    emailSent: boolean,
  ): Promise<NotificationRecord> {
    const record: NotificationRecord = {
      id: `ntf_${crypto.randomUUID()}`,
      userId: input.userId,
      groupId: input.groupId ?? null,
      type: input.type,
      title: input.title,
      message: input.message,
      actionUrl: input.actionUrl ?? null,
      read: false,
      emailSent,
      createdAt: new Date().toISOString(),
    };
    this.items.unshift(record);
    return record;
  }

  async findByUser(
    userId: string,
    query: ListNotificationsQuery,
  ): Promise<NotificationRecord[]> {
    return this.items
      .filter((n) => {
        if (n.userId !== userId) return false;
        if (query.unreadOnly && n.read) return false;
        if (query.type && n.type !== query.type) return false;
        return true;
      })
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      )
      .slice(0, query.limit);
  }

  async countUnread(userId: string): Promise<number> {
    return this.items.filter((n) => n.userId === userId && !n.read).length;
  }

  async findById(notificationId: string): Promise<NotificationRecord | null> {
    return this.items.find((n) => n.id === notificationId) ?? null;
  }

  async markRead(
    userId: string,
    notificationId: string,
  ): Promise<NotificationRecord> {
    const found = this.items.find((n) => n.id === notificationId);
    if (!found) {
      throw new AppError("Notification not found", 404);
    }
    if (found.userId !== userId) {
      throw new AppError("You cannot modify another user's notification", 403);
    }
    found.read = true;
    return found;
  }

  async markAllRead(userId: string): Promise<number> {
    let updated = 0;
    for (const item of this.items) {
      if (item.userId === userId && !item.read) {
        item.read = true;
        updated += 1;
      }
    }
    return updated;
  }

  async delete(userId: string, notificationId: string): Promise<void> {
    const idx = this.items.findIndex((n) => n.id === notificationId);
    if (idx === -1) {
      throw new AppError("Notification not found", 404);
    }
    if (this.items[idx].userId !== userId) {
      throw new AppError("You cannot delete another user's notification", 403);
    }
    this.items.splice(idx, 1);
  }
}

export class NotificationService {
  constructor(
    private readonly repo: NotificationRepository,
    private readonly emailAdapter: NotificationEmailAdapter,
  ) {}

  async createNotification(
    input: CreateNotificationInput,
    options?: { sendEmail?: boolean; recipientEmail?: string },
  ): Promise<NotificationRecord> {
    let emailSent = false;
    if (options?.sendEmail && options.recipientEmail) {
      emailSent = await this.emailAdapter
        .sendEmail({
          to: options.recipientEmail,
          subject: input.title,
          text: input.message,
          actionUrl: input.actionUrl ?? null,
        })
        .catch(() => false);
    }
    return this.repo.create(input, emailSent);
  }

  async listNotifications(
    userId: string,
    query: ListNotificationsQuery,
  ): Promise<{ notifications: NotificationRecord[]; unreadCount: number }> {
    const [notifications, unreadCount] = await Promise.all([
      this.repo.findByUser(userId, query),
      this.repo.countUnread(userId),
    ]);
    return { notifications, unreadCount };
  }

  async getUnreadCount(userId: string): Promise<number> {
    return this.repo.countUnread(userId);
  }

  async markAsRead(
    userId: string,
    notificationId: string,
  ): Promise<NotificationRecord> {
    return this.repo.markRead(userId, notificationId);
  }

  async markAllAsRead(userId: string): Promise<{ markedCount: number }> {
    const markedCount = await this.repo.markAllRead(userId);
    return { markedCount };
  }

  async deleteNotification(
    userId: string,
    notificationId: string,
  ): Promise<void> {
    await this.repo.delete(userId, notificationId);
  }

  async notifyGroupInvitation(params: {
    userId: string;
    recipientEmail?: string;
    groupId: string;
    groupName: string;
    invitationCode: string;
  }): Promise<NotificationRecord> {
    return this.createNotification(
      {
        userId: params.userId,
        groupId: params.groupId,
        type: "GROUP_INVITATION",
        title: `Invitation to ${params.groupName}`,
        message: `You were invited to join "${params.groupName}". Use code ${params.invitationCode} before registration closes.`,
        actionUrl: `/join/${params.invitationCode}`,
      },
      { sendEmail: Boolean(params.recipientEmail), recipientEmail: params.recipientEmail },
    );
  }

  async notifyDrawComplete(params: {
    userId: string;
    recipientEmail?: string;
    groupId: string;
    groupName: string;
    isAdmin: boolean;
  }): Promise<NotificationRecord> {
    return this.createNotification(
      {
        userId: params.userId,
        groupId: params.groupId,
        type: params.isAdmin ? "DRAW_COMPLETE" : "ASSIGNMENT_READY",
        title: params.isAdmin
          ? `Draw complete for ${params.groupName}`
          : `Your assignment for ${params.groupName} is ready`,
        message: params.isAdmin
          ? `The Secret Santa draw for "${params.groupName}" completed successfully.`
          : `Names have been drawn for "${params.groupName}". Open your group to reveal your recipient!`,
        actionUrl: `/groups/${params.groupId}/assignment`,
      },
      { sendEmail: Boolean(params.recipientEmail), recipientEmail: params.recipientEmail },
    );
  }

  /**
   * Privacy-safe chat notification: NEVER includes giver's name or userId
   * when notifying the recipient.
   */
  async notifyNewAnonymousMessage(params: {
    recipientUserId: string;
    recipientEmail?: string;
    groupId: string;
    senderLabel: string;
    previewText: string;
  }): Promise<NotificationRecord> {
    const trimmed =
      params.previewText.length > 90
        ? `${params.previewText.slice(0, 87)}...`
        : params.previewText;
    return this.createNotification(
      {
        userId: params.recipientUserId,
        groupId: params.groupId,
        type: "NEW_MESSAGE",
        title: `New message from ${params.senderLabel}`,
        message: trimmed,
        actionUrl: `/groups/${params.groupId}/chat`,
      },
      { sendEmail: Boolean(params.recipientEmail), recipientEmail: params.recipientEmail },
    );
  }

  async notifyPaymentStatus(params: {
    userId: string;
    recipientEmail?: string;
    groupId: string;
    groupName: string;
    status: "SUBMITTED" | "VERIFIED" | "REJECTED";
    reason?: string;
  }): Promise<NotificationRecord> {
    const typeMap = {
      SUBMITTED: "PAYMENT_SUBMITTED",
      VERIFIED: "PAYMENT_VERIFIED",
      REJECTED: "PAYMENT_REJECTED",
    } as const;
    const titleMap = {
      SUBMITTED: `Payment submitted for ${params.groupName}`,
      VERIFIED: `Payment verified for ${params.groupName}`,
      REJECTED: `Payment needs attention in ${params.groupName}`,
    };
    const msgMap = {
      SUBMITTED: `A participation payment was submitted in "${params.groupName}" and awaits review.`,
      VERIFIED: `Your participation fee for "${params.groupName}" has been verified.`,
      REJECTED: `Your payment in "${params.groupName}" was rejected: ${params.reason ?? "Please resubmit."}`,
    };

    return this.createNotification(
      {
        userId: params.userId,
        groupId: params.groupId,
        type: typeMap[params.status],
        title: titleMap[params.status],
        message: msgMap[params.status],
        actionUrl: `/groups/${params.groupId}/payments`,
      },
      { sendEmail: Boolean(params.recipientEmail), recipientEmail: params.recipientEmail },
    );
  }
}

function toNotificationRecord(row: PrismaNotification): NotificationRecord {
  return {
    id: row.id,
    userId: row.userId,
    groupId: row.groupId,
    type: row.type,
    title: row.title,
    message: row.message,
    actionUrl: row.actionUrl,
    read: row.read,
    emailSent: row.emailSent,
    createdAt: row.createdAt.toISOString(),
  };
}

export class PrismaNotificationEmailAdapter implements NotificationEmailAdapter {
  async sendEmail(payload: NotificationEmailPayload): Promise<boolean> {
    const result = await emailService.sendNotificationEmail({
      to: payload.to,
      title: payload.subject,
      message: payload.text,
      actionUrl: payload.actionUrl ?? null,
    });
    return result.delivered;
  }
}

export class PrismaNotificationRepository implements NotificationRepository {
  async create(
    input: CreateNotificationInput,
    emailSent: boolean,
  ): Promise<NotificationRecord> {
    const row = await prisma.notification.create({
      data: {
        userId: input.userId,
        groupId: input.groupId ?? null,
        type: input.type,
        title: input.title,
        message: input.message,
        actionUrl: input.actionUrl ?? null,
        emailSent,
      },
    });
    return toNotificationRecord(row);
  }

  async findByUser(
    userId: string,
    query: ListNotificationsQuery,
  ): Promise<NotificationRecord[]> {
    const rows = await prisma.notification.findMany({
      where: {
        userId,
        ...(query.unreadOnly ? { read: false } : {}),
        ...(query.type ? { type: query.type } : {}),
      },
      orderBy: { createdAt: "desc" },
      take: query.limit,
    });
    return rows.map(toNotificationRecord);
  }

  async countUnread(userId: string): Promise<number> {
    return prisma.notification.count({
      where: { userId, read: false },
    });
  }

  async findById(notificationId: string): Promise<NotificationRecord | null> {
    const row = await prisma.notification.findUnique({
      where: { id: notificationId },
    });
    return row ? toNotificationRecord(row) : null;
  }

  async markRead(
    userId: string,
    notificationId: string,
  ): Promise<NotificationRecord> {
    const found = await prisma.notification.findUnique({
      where: { id: notificationId },
    });
    if (!found) {
      throw new AppError("Notification not found", 404);
    }
    if (found.userId !== userId) {
      throw new AppError("You cannot modify another user's notification", 403);
    }
    const updated = await prisma.notification.update({
      where: { id: notificationId },
      data: { read: true },
    });
    return toNotificationRecord(updated);
  }

  async markAllRead(userId: string): Promise<number> {
    const result = await prisma.notification.updateMany({
      where: { userId, read: false },
      data: { read: true },
    });
    return result.count;
  }

  async delete(userId: string, notificationId: string): Promise<void> {
    const found = await prisma.notification.findUnique({
      where: { id: notificationId },
    });
    if (!found) {
      throw new AppError("Notification not found", 404);
    }
    if (found.userId !== userId) {
      throw new AppError("You cannot delete another user's notification", 403);
    }
    await prisma.notification.delete({
      where: { id: notificationId },
    });
  }
}

export const defaultNotificationRepo = new PrismaNotificationRepository();
export const defaultNotificationEmailAdapter =
  new PrismaNotificationEmailAdapter();
export const notificationService = new NotificationService(
  defaultNotificationRepo,
  defaultNotificationEmailAdapter,
);
