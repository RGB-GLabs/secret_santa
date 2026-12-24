import crypto from "node:crypto";
import {
  type AccountRegistrationPaymentStatus,
  type ChatSenderRole,
  type DrawStatus,
  type Gender,
  type GroupStatus,
  type GroupVisibility,
  type InvitationStatus,
  type MemberRole,
  type NotificationType,
  type PaymentVerificationStatus,
  Prisma,
  type RegistrationPaymentStatus,
  type UserRole,
} from "../../src/generated/prisma/client.js";

export interface MockUserRow {
  id: string;
  email: string;
  passwordHash: string;
  firstName: string;
  lastName: string;
  profilePicture: string | null;
  role: UserRole;
  isEmailVerified: boolean;
  isActive: boolean;
  registrationPaymentStatus?: AccountRegistrationPaymentStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface MockRegistrationPaymentRow {
  id: string;
  userId: string;
  statusTokenHash: string;
  amount: number;
  currency: string;
  paymentMethod: string;
  transactionId: string | null;
  status: RegistrationPaymentStatus;
  submittedAt: Date | null;
  verifiedAt: Date | null;
  rejectedAt: Date | null;
  reviewedByAdminId: string | null;
  rejectionReason: string | null;
  verificationNotes: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface MockPaymentRow {
  id: string;
  groupId: string;
  participantId: string;
  userId: string | null;
  amount: number;
  currency: string;
  provider: string;
  status: PaymentVerificationStatus;
  transactionReference: string | null;
  receiptUrl: string | null;
  receiptFileName: string | null;
  receiptMimeType: string | null;
  receiptSizeBytes: number | null;
  submittedAt: Date | null;
  verifiedByUserId: string | null;
  verifiedAt: Date | null;
  rejectedAt: Date | null;
  rejectionReason: string | null;
  verificationNotes: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface MockRefreshTokenRow {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  revokedAt: Date | null;
  createdAt: Date;
}

export interface MockEmailVerificationTokenRow {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  usedAt: Date | null;
  createdAt: Date;
}

export interface MockPasswordResetTokenRow {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  usedAt: Date | null;
  createdAt: Date;
}

export interface MockDrawRow {
  id: string;
  groupId: string;
  executedByUserId: string;
  status: DrawStatus;
  participantCount: number;
  crossGenderMatches: number;
  sameGenderMatches: number;
  maximizeCrossGender: boolean;
  allowSameGenderFallback: boolean;
  requirePaidIfEnabled: boolean;
  revealAt: Date | null;
  executedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface MockAssignmentRow {
  id: string;
  drawId: string;
  groupId: string;
  giverParticipantId: string;
  giverUserId: string | null;
  recipientParticipantId: string;
  recipientUserId: string | null;
  recipientName: string;
  recipientGender: Gender;
  isCrossGender: boolean;
  isRevealed: boolean;
  revealedAt: Date | null;
  createdAt: Date;
}

export interface MockGroupRow {
  id: string;
  name: string;
  description: string | null;
  status: GroupStatus;
  visibility: GroupVisibility;
  budget: number | null;
  participationFee: number | null;
  paymentProvider?: string | null;
  currency: string;
  registrationDeadline: Date | null;
  drawDate: Date | null;
  revealDate: Date | null;
  createdById: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface MockGroupMembershipRow {
  id: string;
  groupId: string;
  userId: string;
  role: MemberRole;
  joinedAt: Date;
}

export interface MockParticipantRow {
  id: string;
  groupId: string;
  userId: string | null;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  gender: string;
  registrationStatus: string;
  paymentStatus: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface MockGiftPreferenceRow {
  id: string;
  userId: string;
  favoriteColors: string[];
  hobbies: string;
  favoriteCategories: string[];
  loveToReceive: string;
  avoidReceiving: string;
  dietaryNotes: string;
  additionalNotes: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface MockConversationRow {
  id: string;
  groupId: string;
  assignmentId: string;
  giverUserId: string;
  recipientUserId: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface MockMessageRow {
  id: string;
  conversationId: string;
  senderRole: ChatSenderRole;
  body: string;
  readByGiver: boolean;
  readByRecipient: boolean;
  createdAt: Date;
}

export interface MockNotificationRow {
  id: string;
  userId: string;
  groupId: string | null;
  type: NotificationType;
  title: string;
  message: string;
  actionUrl: string | null;
  read: boolean;
  emailSent: boolean;
  createdAt: Date;
}

export interface MockInvitationRow {
  id: string;
  groupId: string;
  invitedByUserId: string;
  code: string;
  email: string | null;
  status: InvitationStatus;
  expiresAt: Date;
  acceptedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

function pickFields<T extends Record<string, unknown>>(
  row: T,
  select?: Record<string, boolean>,
): Record<string, unknown> {
  if (!select) {
    return { ...row };
  }
  const result: Record<string, unknown> = {};
  for (const [key, enabled] of Object.entries(select)) {
    if (enabled) {
      result[key] = row[key];
    }
  }
  return result;
}

export function createInMemoryPrismaStore() {
  const users = new Map<string, MockUserRow>();
  const refreshTokens = new Map<string, MockRefreshTokenRow>();
  const emailVerificationTokens = new Map<string, MockEmailVerificationTokenRow>();
  const passwordResetTokens = new Map<string, MockPasswordResetTokenRow>();
  const draws = new Map<string, MockDrawRow>();
  const assignments = new Map<string, MockAssignmentRow>();
  const groups = new Map<string, MockGroupRow>();
  const groupMemberships = new Map<string, MockGroupMembershipRow>();
  const participants = new Map<string, MockParticipantRow>();
  const giftPreferences = new Map<string, MockGiftPreferenceRow>();
  const conversations = new Map<string, MockConversationRow>();
  const messages = new Map<string, MockMessageRow>();
  const notifications = new Map<string, MockNotificationRow>();
  const invitations = new Map<string, MockInvitationRow>();
  const registrationPayments = new Map<string, MockRegistrationPaymentRow>();
  const payments = new Map<string, MockPaymentRow>();

  const reset = () => {
    users.clear();
    refreshTokens.clear();
    emailVerificationTokens.clear();
    passwordResetTokens.clear();
    draws.clear();
    assignments.clear();
    groups.clear();
    groupMemberships.clear();
    participants.clear();
    giftPreferences.clear();
    conversations.clear();
    messages.clear();
    notifications.clear();
    invitations.clear();
    registrationPayments.clear();
    payments.clear();
  };

  const enrichConversation = (
    row: MockConversationRow,
    include?: {
      group?: { select?: Record<string, boolean> };
      assignment?: { select?: Record<string, boolean> };
      giver?: { select?: Record<string, boolean> };
      recipient?: { select?: Record<string, boolean> };
    },
  ) => {
    const out: Record<string, unknown> = { ...row };
    if (include?.group) {
      const grp = groups.get(row.groupId);
      out.group = grp
        ? pickFields(grp as unknown as Record<string, unknown>, include.group.select)
        : { name: "Secret Santa Group" };
    }
    if (include?.assignment) {
      const asg = assignments.get(row.assignmentId);
      out.assignment = asg
        ? pickFields(asg as unknown as Record<string, unknown>, include.assignment.select)
        : { recipientName: "Recipient" };
    }
    if (include?.giver) {
      const giver = users.get(row.giverUserId);
      out.giver = giver
        ? pickFields(giver as unknown as Record<string, unknown>, include.giver.select)
        : null;
    }
    if (include?.recipient) {
      const recipient = users.get(row.recipientUserId);
      out.recipient = recipient
        ? pickFields(recipient as unknown as Record<string, unknown>, include.recipient.select)
        : null;
    }
    return out;
  };

  const client = {
    user: {
      findUnique: async ({
        where,
        select,
      }: {
        where: { id?: string; email?: string };
        select?: Record<string, boolean>;
      }) => {
        let found: MockUserRow | undefined;
        if (where.id) {
          found = users.get(where.id);
        } else if (where.email) {
          found = Array.from(users.values()).find((u) => u.email === where.email);
        }
        const normalized = found
          ? {
              registrationPaymentStatus:
                found.registrationPaymentStatus ?? ("NOT_REQUIRED" as const),
              ...found,
            }
          : null;
        return normalized
          ? pickFields(normalized as unknown as Record<string, unknown>, select)
          : null;
      },

      create: async ({
        data,
        select,
      }: {
        data: Partial<MockUserRow> & {
          email: string;
          passwordHash: string;
          firstName: string;
          lastName: string;
        };
        select?: Record<string, boolean>;
      }) => {
        const duplicate = Array.from(users.values()).find((u) => u.email === data.email);
        if (duplicate) {
          throw new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
            code: "P2002",
            clientVersion: "7.10.1",
          });
        }

        const now = new Date();
        const row: MockUserRow = {
          id: data.id ?? crypto.randomUUID(),
          email: data.email,
          passwordHash: data.passwordHash,
          firstName: data.firstName,
          lastName: data.lastName,
          profilePicture: data.profilePicture ?? null,
          role: data.role ?? "USER",
          isEmailVerified: data.isEmailVerified ?? false,
          isActive: data.isActive ?? true,
          registrationPaymentStatus: data.registrationPaymentStatus ?? "NOT_REQUIRED",
          createdAt: data.createdAt ?? now,
          updatedAt: data.updatedAt ?? now,
        };
        users.set(row.id, row);
        return pickFields(row as unknown as Record<string, unknown>, select);
      },

      update: async ({
        where,
        data,
        select,
      }: {
        where: { id: string };
        data: Partial<MockUserRow>;
        select?: Record<string, boolean>;
      }) => {
        const existing = users.get(where.id);
        if (!existing) {
          throw new Prisma.PrismaClientKnownRequestError("Record not found", {
            code: "P2025",
            clientVersion: "7.10.1",
          });
        }
        const updated: MockUserRow = {
          ...existing,
          ...data,
          updatedAt: new Date(),
        };
        users.set(updated.id, updated);
        return pickFields(updated as unknown as Record<string, unknown>, select);
      },

      findMany: async ({
        where,
        select,
      }: {
        where?: { id?: { in?: string[] } };
        select?: Record<string, boolean>;
      } = {}) => {
        let rows = Array.from(users.values());
        if (where?.id?.in) {
          const allowed = new Set(where.id.in);
          rows = rows.filter((u) => allowed.has(u.id));
        }
        return rows.map((u) => pickFields(u as unknown as Record<string, unknown>, select));
      },

      delete: async ({ where }: { where: { id: string } }) => {
        const existing = users.get(where.id);
        if (!existing) {
          throw new Prisma.PrismaClientKnownRequestError("Record not found", {
            code: "P2025",
            clientVersion: "7.10.1",
          });
        }
        users.delete(where.id);
        for (const [k, row] of registrationPayments.entries()) {
          if (row.userId === where.id) registrationPayments.delete(k);
        }
        for (const [k, row] of emailVerificationTokens.entries()) {
          if (row.userId === where.id) emailVerificationTokens.delete(k);
        }
        for (const [k, row] of refreshTokens.entries()) {
          if (row.userId === where.id) refreshTokens.delete(k);
        }
        return { ...existing };
      },
    },

    refreshToken: {
      findUnique: async ({
        where,
        include,
      }: {
        where: { id?: string; tokenHash?: string };
        include?: { user?: boolean };
      }) => {
        let found: MockRefreshTokenRow | undefined;
        if (where.id) {
          found = refreshTokens.get(where.id);
        } else if (where.tokenHash) {
          found = Array.from(refreshTokens.values()).find((t) => t.tokenHash === where.tokenHash);
        }
        if (!found) return null;
        if (include?.user) {
          return { ...found, user: users.get(found.userId) ?? null };
        }
        return { ...found };
      },

      create: async ({
        data,
      }: {
        data: { userId: string; tokenHash: string; expiresAt: Date; revokedAt?: Date | null };
      }) => {
        const row: MockRefreshTokenRow = {
          id: crypto.randomUUID(),
          userId: data.userId,
          tokenHash: data.tokenHash,
          expiresAt: data.expiresAt,
          revokedAt: data.revokedAt ?? null,
          createdAt: new Date(),
        };
        refreshTokens.set(row.id, row);
        return { ...row };
      },

      updateMany: async ({
        where,
        data,
      }: {
        where: { id?: string; userId?: string; tokenHash?: string; revokedAt?: null | Date };
        data: { revokedAt?: Date | null };
      }) => {
        let count = 0;
        for (const [id, row] of refreshTokens.entries()) {
          if (where.id !== undefined && row.id !== where.id) continue;
          if (where.userId !== undefined && row.userId !== where.userId) continue;
          if (where.tokenHash !== undefined && row.tokenHash !== where.tokenHash) continue;
          if (where.revokedAt === null && row.revokedAt !== null) continue;

          refreshTokens.set(id, {
            ...row,
            ...data,
          });
          count += 1;
        }
        return { count };
      },
    },

    emailVerificationToken: {
      findUnique: async ({
        where,
        include,
      }: {
        where: { tokenHash: string };
        include?: { user?: boolean };
      }) => {
        const found = Array.from(emailVerificationTokens.values()).find(
          (t) => t.tokenHash === where.tokenHash,
        );
        if (!found) return null;
        if (include?.user) {
          return { ...found, user: users.get(found.userId) ?? null };
        }
        return { ...found };
      },

      create: async ({
        data,
      }: {
        data: { userId: string; tokenHash: string; expiresAt: Date; usedAt?: Date | null };
      }) => {
        const row: MockEmailVerificationTokenRow = {
          id: crypto.randomUUID(),
          userId: data.userId,
          tokenHash: data.tokenHash,
          expiresAt: data.expiresAt,
          usedAt: data.usedAt ?? null,
          createdAt: new Date(),
        };
        emailVerificationTokens.set(row.id, row);
        return { ...row };
      },

      updateMany: async ({
        where,
        data,
      }: {
        where: { id?: string; userId?: string; usedAt?: null | Date };
        data: { usedAt?: Date | null };
      }) => {
        let count = 0;
        for (const [id, row] of emailVerificationTokens.entries()) {
          if (where.id !== undefined && row.id !== where.id) continue;
          if (where.userId !== undefined && row.userId !== where.userId) continue;
          if (where.usedAt === null && row.usedAt !== null) continue;

          emailVerificationTokens.set(id, {
            ...row,
            ...data,
          });
          count += 1;
        }
        return { count };
      },
    },

    passwordResetToken: {
      findUnique: async ({
        where,
        include,
      }: {
        where: { tokenHash: string };
        include?: { user?: boolean };
      }) => {
        const found = Array.from(passwordResetTokens.values()).find(
          (t) => t.tokenHash === where.tokenHash,
        );
        if (!found) return null;
        if (include?.user) {
          return { ...found, user: users.get(found.userId) ?? null };
        }
        return { ...found };
      },

      create: async ({
        data,
      }: {
        data: { userId: string; tokenHash: string; expiresAt: Date; usedAt?: Date | null };
      }) => {
        const row: MockPasswordResetTokenRow = {
          id: crypto.randomUUID(),
          userId: data.userId,
          tokenHash: data.tokenHash,
          expiresAt: data.expiresAt,
          usedAt: data.usedAt ?? null,
          createdAt: new Date(),
        };
        passwordResetTokens.set(row.id, row);
        return { ...row };
      },

      updateMany: async ({
        where,
        data,
      }: {
        where: { id?: string; userId?: string; usedAt?: null | Date };
        data: { usedAt?: Date | null };
      }) => {
        let count = 0;
        for (const [id, row] of passwordResetTokens.entries()) {
          if (where.id !== undefined && row.id !== where.id) continue;
          if (where.userId !== undefined && row.userId !== where.userId) continue;
          if (where.usedAt === null && row.usedAt !== null) continue;

          passwordResetTokens.set(id, {
            ...row,
            ...data,
          });
          count += 1;
        }
        return { count };
      },
    },

    draw: {
      findUnique: async ({
        where,
        select,
      }: {
        where: { id?: string; groupId?: string };
        select?: Record<string, boolean>;
      }) => {
        let found: MockDrawRow | undefined;
        if (where.id) {
          found = draws.get(where.id);
        } else if (where.groupId) {
          found = Array.from(draws.values()).find((d) => d.groupId === where.groupId);
        }
        const normalized = found
          ? {
              registrationPaymentStatus:
                found.registrationPaymentStatus ?? ("NOT_REQUIRED" as const),
              ...found,
            }
          : null;
        return normalized
          ? pickFields(normalized as unknown as Record<string, unknown>, select)
          : null;
      },

      findMany: async ({
        where,
        orderBy,
      }: {
        where?: { groupId?: { in?: string[] } };
        orderBy?: { executedAt?: "asc" | "desc" };
      }) => {
        let rows = Array.from(draws.values());
        if (where?.groupId?.in) {
          const allowed = new Set(where.groupId.in);
          rows = rows.filter((d) => allowed.has(d.groupId));
        }
        if (orderBy?.executedAt) {
          rows.sort((a, b) =>
            orderBy.executedAt === "desc"
              ? b.executedAt.getTime() - a.executedAt.getTime()
              : a.executedAt.getTime() - b.executedAt.getTime(),
          );
        }
        return rows.map((r) => ({ ...r }));
      },

      create: async ({
        data,
      }: {
        data: Omit<MockDrawRow, "id" | "executedAt" | "createdAt" | "updatedAt"> & {
          id?: string;
          executedAt?: Date;
        };
      }) => {
        const duplicateGroup = Array.from(draws.values()).find((d) => d.groupId === data.groupId);
        if (duplicateGroup) {
          throw new Prisma.PrismaClientKnownRequestError("Unique constraint failed on group_id", {
            code: "P2002",
            clientVersion: "7.10.1",
          });
        }

        const now = new Date();
        const row: MockDrawRow = {
          id: data.id ?? crypto.randomUUID(),
          groupId: data.groupId,
          executedByUserId: data.executedByUserId,
          status: data.status ?? "COMPLETED",
          participantCount: data.participantCount,
          crossGenderMatches: data.crossGenderMatches,
          sameGenderMatches: data.sameGenderMatches,
          maximizeCrossGender: data.maximizeCrossGender,
          allowSameGenderFallback: data.allowSameGenderFallback,
          requirePaidIfEnabled: data.requirePaidIfEnabled,
          revealAt: data.revealAt ?? null,
          executedAt: data.executedAt ?? now,
          createdAt: now,
          updatedAt: now,
        };
        draws.set(row.id, row);
        return { ...row };
      },
    },

    assignment: {
      createMany: async ({
        data,
      }: {
        data: Array<Omit<MockAssignmentRow, "id" | "createdAt">>;
      }) => {
        const created: MockAssignmentRow[] = [];
        for (const item of data) {
          const existingAll = [...Array.from(assignments.values()), ...created];
          const dupGiver = existingAll.find(
            (a) => a.drawId === item.drawId && a.giverParticipantId === item.giverParticipantId,
          );
          const dupRecipient = existingAll.find(
            (a) =>
              a.drawId === item.drawId && a.recipientParticipantId === item.recipientParticipantId,
          );

          if (dupGiver || dupRecipient) {
            throw new Prisma.PrismaClientKnownRequestError(
              "Unique constraint failed on assignment giver/recipient per draw",
              {
                code: "P2002",
                clientVersion: "7.10.1",
              },
            );
          }

          const row: MockAssignmentRow = {
            id: crypto.randomUUID(),
            ...item,
            createdAt: new Date(),
          };
          created.push(row);
        }

        for (const row of created) {
          assignments.set(row.id, row);
        }

        return { count: created.length };
      },

      findFirst: async ({
        where,
        include,
      }: {
        where: { groupId?: string; giverUserId?: string };
        include?: { draw?: { select?: Record<string, boolean> } };
      }) => {
        const found = Array.from(assignments.values()).find((a) => {
          if (where.groupId !== undefined && a.groupId !== where.groupId) return false;
          if (where.giverUserId !== undefined && a.giverUserId !== where.giverUserId) return false;
          return true;
        });
        if (!found) return null;

        if (include?.draw) {
          const draw = draws.get(found.drawId);
          return {
            ...found,
            draw: draw
              ? pickFields(draw as unknown as Record<string, unknown>, include.draw.select)
              : null,
          };
        }
        return { ...found };
      },

      findMany: async ({
        where,
        include,
        orderBy,
      }: {
        where?: {
          giverUserId?: string;
          drawId?: string;
          groupId?: string;
          OR?: Array<{ giverUserId?: string; recipientUserId?: string }>;
        };
        include?: { draw?: { select?: Record<string, boolean> } };
        orderBy?: { createdAt?: "asc" | "desc" };
      }) => {
        let rows = Array.from(assignments.values());
        if (where?.giverUserId !== undefined) {
          rows = rows.filter((a) => a.giverUserId === where.giverUserId);
        }
        if (where?.drawId !== undefined) {
          rows = rows.filter((a) => a.drawId === where.drawId);
        }
        if (where?.groupId !== undefined) {
          rows = rows.filter((a) => a.groupId === where.groupId);
        }
        if (where?.OR) {
          rows = rows.filter((a) =>
            where.OR!.some(
              (clause) =>
                (clause.giverUserId !== undefined && a.giverUserId === clause.giverUserId) ||
                (clause.recipientUserId !== undefined &&
                  a.recipientUserId === clause.recipientUserId),
            ),
          );
        }
        if (orderBy?.createdAt) {
          rows.sort((a, b) =>
            orderBy.createdAt === "desc"
              ? b.createdAt.getTime() - a.createdAt.getTime()
              : a.createdAt.getTime() - b.createdAt.getTime(),
          );
        }
        return rows.map((row) => {
          if (include?.draw) {
            const draw = draws.get(row.drawId);
            return {
              ...row,
              draw: draw
                ? pickFields(draw as unknown as Record<string, unknown>, include.draw.select)
                : null,
            };
          }
          return { ...row };
        });
      },

      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: Partial<MockAssignmentRow>;
      }) => {
        const existing = assignments.get(where.id);
        if (!existing) {
          throw new Prisma.PrismaClientKnownRequestError("Assignment not found", {
            code: "P2025",
            clientVersion: "7.10.1",
          });
        }
        const updated: MockAssignmentRow = {
          ...existing,
          ...data,
        };
        assignments.set(updated.id, updated);
        return { ...updated };
      },
    },

    group: {
      findUnique: async ({
        where,
        include,
      }: {
        where: { id: string };
        include?: {
          memberships?: { select?: Record<string, boolean> } | boolean;
          participants?: boolean;
          _count?: { select?: { participants?: boolean; memberships?: boolean } };
        };
      }) => {
        const found = groups.get(where.id);
        if (!found) return null;
        const result: Record<string, unknown> = { ...found };
        const memberRows = Array.from(groupMemberships.values()).filter(
          (m) => m.groupId === found.id,
        );
        const participantRows = Array.from(participants.values()).filter(
          (p) => p.groupId === found.id,
        );
        if (include?.memberships) {
          if (typeof include.memberships === "object" && include.memberships.select) {
            result.memberships = memberRows.map((m) =>
              pickFields(
                m as unknown as Record<string, unknown>,
                (include.memberships as { select?: Record<string, boolean> }).select,
              ),
            );
          } else {
            result.memberships = memberRows.map((m) => ({ ...m }));
          }
        }
        if (include?.participants) {
          result.participants = participantRows.map((p) => ({ ...p }));
        }
        if (include?._count) {
          result._count = {
            memberships: memberRows.length,
            participants: participantRows.length,
          };
        }
        return result;
      },

      findMany: async ({
        where,
      }: {
        where?: {
          OR?: Array<{
            createdById?: string;
            memberships?: { some?: { userId?: string } };
            participants?: { some?: { userId?: string } };
          }>;
        };
      }) => {
        const all = Array.from(groups.values());
        if (!where?.OR) {
          return all.map((g) => ({ ...g }));
        }
        return all
          .filter((g) =>
            where.OR!.some((clause) => {
              if (clause.createdById && g.createdById === clause.createdById) return true;
              if (clause.memberships?.some?.userId) {
                return Array.from(groupMemberships.values()).some(
                  (m) => m.groupId === g.id && m.userId === clause.memberships!.some!.userId,
                );
              }
              if (clause.participants?.some?.userId) {
                return Array.from(participants.values()).some(
                  (p) => p.groupId === g.id && p.userId === clause.participants!.some!.userId,
                );
              }
              return false;
            }),
          )
          .map((g) => ({ ...g }));
      },

      update: async ({
        where,
        data,
        include,
      }: {
        where: { id: string };
        data: Partial<MockGroupRow>;
        include?: {
          memberships?: boolean;
          _count?: { select?: { participants?: boolean; memberships?: boolean } };
        };
      }) => {
        const existing = groups.get(where.id);
        if (!existing) {
          throw new Prisma.PrismaClientKnownRequestError("Group not found", {
            code: "P2025",
            clientVersion: "7.10.1",
          });
        }
        const updated: MockGroupRow = { ...existing, ...data, updatedAt: new Date() };
        groups.set(updated.id, updated);
        const result: Record<string, unknown> = { ...updated };
        if (include?.memberships) {
          result.memberships = Array.from(groupMemberships.values())
            .filter((m) => m.groupId === updated.id)
            .map((m) => ({ ...m }));
        }
        if (include?._count) {
          result._count = {
            memberships: Array.from(groupMemberships.values()).filter(
              (m) => m.groupId === updated.id,
            ).length,
            participants: Array.from(participants.values()).filter((p) => p.groupId === updated.id)
              .length,
          };
        }
        return result;
      },

      create: async ({
        data,
      }: {
        data: Omit<MockGroupRow, "id" | "createdAt" | "updatedAt"> & { id?: string };
      }) => {
        const now = new Date();
        const row: MockGroupRow = {
          id: data.id ?? crypto.randomUUID(),
          name: data.name,
          description: data.description ?? null,
          status: data.status ?? "DRAFT",
          visibility: data.visibility ?? "PRIVATE",
          budget: data.budget ?? null,
          participationFee: data.participationFee ?? null,
          paymentProvider: data.paymentProvider ?? null,
          currency: data.currency ?? "ETB",
          registrationDeadline: data.registrationDeadline ?? null,
          drawDate: data.drawDate ?? null,
          revealDate: data.revealDate ?? null,
          createdById: data.createdById,
          createdAt: now,
          updatedAt: now,
        };
        groups.set(row.id, row);
        return { ...row };
      },

      delete: async ({ where }: { where: { id: string } }) => {
        const existing = groups.get(where.id);
        if (!existing) {
          throw new Prisma.PrismaClientKnownRequestError("Group not found", {
            code: "P2025",
            clientVersion: "7.10.1",
          });
        }
        groups.delete(where.id);
        return { ...existing };
      },
    },

    giftPreference: {
      findUnique: async ({ where }: { where: { userId?: string; id?: string } }) => {
        const found = where.id
          ? giftPreferences.get(where.id)
          : Array.from(giftPreferences.values()).find((p) => p.userId === where.userId);
        return found
          ? {
              ...found,
              favoriteColors: [...found.favoriteColors],
              favoriteCategories: [...found.favoriteCategories],
            }
          : null;
      },

      create: async ({
        data,
      }: {
        data: Omit<MockGiftPreferenceRow, "id" | "createdAt" | "updatedAt"> & { id?: string };
      }) => {
        const dup = Array.from(giftPreferences.values()).find((p) => p.userId === data.userId);
        if (dup) {
          throw new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
            code: "P2002",
            clientVersion: "7.10.1",
          });
        }
        const now = new Date();
        const row: MockGiftPreferenceRow = {
          id: data.id ?? crypto.randomUUID(),
          userId: data.userId,
          favoriteColors: [...(data.favoriteColors ?? [])],
          hobbies: data.hobbies ?? "",
          favoriteCategories: [...(data.favoriteCategories ?? [])],
          loveToReceive: data.loveToReceive ?? "",
          avoidReceiving: data.avoidReceiving ?? "",
          dietaryNotes: data.dietaryNotes ?? "",
          additionalNotes: data.additionalNotes ?? "",
          createdAt: now,
          updatedAt: now,
        };
        giftPreferences.set(row.id, row);
        return { ...row };
      },

      upsert: async ({
        where,
        create,
        update,
      }: {
        where: { userId: string };
        create: Omit<MockGiftPreferenceRow, "id" | "createdAt" | "updatedAt">;
        update: Partial<Omit<MockGiftPreferenceRow, "id" | "userId" | "createdAt" | "updatedAt">>;
      }) => {
        const existing = Array.from(giftPreferences.values()).find(
          (p) => p.userId === where.userId,
        );
        if (!existing) {
          const now = new Date();
          const row: MockGiftPreferenceRow = {
            id: crypto.randomUUID(),
            userId: create.userId,
            favoriteColors: [...(create.favoriteColors ?? [])],
            hobbies: create.hobbies ?? "",
            favoriteCategories: [...(create.favoriteCategories ?? [])],
            loveToReceive: create.loveToReceive ?? "",
            avoidReceiving: create.avoidReceiving ?? "",
            dietaryNotes: create.dietaryNotes ?? "",
            additionalNotes: create.additionalNotes ?? "",
            createdAt: now,
            updatedAt: now,
          };
          giftPreferences.set(row.id, row);
          return { ...row };
        }
        const updated: MockGiftPreferenceRow = {
          ...existing,
          ...update,
          favoriteColors: update.favoriteColors
            ? [...update.favoriteColors]
            : [...existing.favoriteColors],
          favoriteCategories: update.favoriteCategories
            ? [...update.favoriteCategories]
            : [...existing.favoriteCategories],
          updatedAt: new Date(),
        };
        giftPreferences.set(updated.id, updated);
        return { ...updated };
      },
    },

    conversation: {
      findUnique: async ({
        where,
        include,
      }: {
        where: { id?: string; assignmentId?: string };
        include?: Parameters<typeof enrichConversation>[1];
      }) => {
        const found = where.id
          ? conversations.get(where.id)
          : Array.from(conversations.values()).find((c) => c.assignmentId === where.assignmentId);
        return found ? enrichConversation(found, include) : null;
      },

      findMany: async ({
        where,
        include,
        orderBy,
      }: {
        where?: {
          groupId?: string;
          OR?: Array<{ giverUserId?: string; recipientUserId?: string }>;
        };
        include?: Parameters<typeof enrichConversation>[1];
        orderBy?: { updatedAt?: "asc" | "desc" };
      }) => {
        let rows = Array.from(conversations.values());
        if (where?.groupId !== undefined) {
          rows = rows.filter((c) => c.groupId === where.groupId);
        }
        if (where?.OR) {
          rows = rows.filter((c) =>
            where.OR!.some(
              (clause) =>
                (clause.giverUserId !== undefined && c.giverUserId === clause.giverUserId) ||
                (clause.recipientUserId !== undefined &&
                  c.recipientUserId === clause.recipientUserId),
            ),
          );
        }
        if (orderBy?.updatedAt) {
          rows.sort((a, b) =>
            orderBy.updatedAt === "desc"
              ? b.updatedAt.getTime() - a.updatedAt.getTime()
              : a.updatedAt.getTime() - b.updatedAt.getTime(),
          );
        }
        return rows.map((r) => enrichConversation(r, include));
      },

      upsert: async ({
        where,
        create,
        update,
        include,
      }: {
        where: { assignmentId: string };
        create: Omit<MockConversationRow, "id" | "createdAt" | "updatedAt">;
        update: Partial<MockConversationRow>;
        include?: Parameters<typeof enrichConversation>[1];
      }) => {
        const existing = Array.from(conversations.values()).find(
          (c) => c.assignmentId === where.assignmentId,
        );
        if (existing) {
          const updated = {
            ...existing,
            ...update,
            updatedAt: update.updatedAt ?? existing.updatedAt,
          };
          conversations.set(updated.id, updated);
          return enrichConversation(updated, include);
        }
        const now = new Date();
        const row: MockConversationRow = {
          id: crypto.randomUUID(),
          groupId: create.groupId,
          assignmentId: create.assignmentId,
          giverUserId: create.giverUserId,
          recipientUserId: create.recipientUserId,
          createdAt: now,
          updatedAt: now,
        };
        conversations.set(row.id, row);
        return enrichConversation(row, include);
      },

      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: Partial<MockConversationRow>;
      }) => {
        const existing = conversations.get(where.id);
        if (!existing) {
          throw new Prisma.PrismaClientKnownRequestError("Conversation not found", {
            code: "P2025",
            clientVersion: "7.10.1",
          });
        }
        const updated: MockConversationRow = {
          ...existing,
          ...data,
          updatedAt: data.updatedAt ?? new Date(),
        };
        conversations.set(updated.id, updated);
        return { ...updated };
      },
    },

    message: {
      findMany: async ({
        where,
        orderBy,
        take,
      }: {
        where?: { conversationId?: string };
        orderBy?: { createdAt?: "asc" | "desc" };
        take?: number;
      }) => {
        let rows = Array.from(messages.values());
        if (where?.conversationId !== undefined) {
          rows = rows.filter((m) => m.conversationId === where.conversationId);
        }
        if (orderBy?.createdAt) {
          rows.sort((a, b) =>
            orderBy.createdAt === "desc"
              ? b.createdAt.getTime() - a.createdAt.getTime()
              : a.createdAt.getTime() - b.createdAt.getTime(),
          );
        }
        if (typeof take === "number") {
          rows = rows.slice(0, take);
        }
        return rows.map((m) => ({ ...m }));
      },

      create: async ({
        data,
      }: {
        data: Omit<MockMessageRow, "id" | "createdAt"> & { id?: string };
      }) => {
        const row: MockMessageRow = {
          id: data.id ?? crypto.randomUUID(),
          conversationId: data.conversationId,
          senderRole: data.senderRole,
          body: data.body,
          readByGiver: data.readByGiver,
          readByRecipient: data.readByRecipient,
          createdAt: new Date(),
        };
        messages.set(row.id, row);
        return { ...row };
      },

      updateMany: async ({
        where,
        data,
      }: {
        where: { conversationId?: string; readByGiver?: boolean; readByRecipient?: boolean };
        data: { readByGiver?: boolean; readByRecipient?: boolean };
      }) => {
        let count = 0;
        for (const [id, msg] of messages.entries()) {
          if (where.conversationId !== undefined && msg.conversationId !== where.conversationId)
            continue;
          if (where.readByGiver !== undefined && msg.readByGiver !== where.readByGiver) continue;
          if (where.readByRecipient !== undefined && msg.readByRecipient !== where.readByRecipient)
            continue;
          messages.set(id, {
            ...msg,
            ...(data.readByGiver !== undefined ? { readByGiver: data.readByGiver } : {}),
            ...(data.readByRecipient !== undefined
              ? { readByRecipient: data.readByRecipient }
              : {}),
          });
          count += 1;
        }
        return { count };
      },

      count: async ({
        where,
      }: {
        where?: {
          conversationId?: string;
          readByGiver?: boolean;
          readByRecipient?: boolean;
          senderRole?: ChatSenderRole;
        };
      }) => {
        return Array.from(messages.values()).filter((msg) => {
          if (where?.conversationId !== undefined && msg.conversationId !== where.conversationId)
            return false;
          if (where?.readByGiver !== undefined && msg.readByGiver !== where.readByGiver)
            return false;
          if (where?.readByRecipient !== undefined && msg.readByRecipient !== where.readByRecipient)
            return false;
          if (where?.senderRole !== undefined && msg.senderRole !== where.senderRole) return false;
          return true;
        }).length;
      },
    },

    notification: {
      create: async ({
        data,
      }: {
        data: Omit<MockNotificationRow, "id" | "read" | "createdAt"> & {
          id?: string;
          read?: boolean;
        };
      }) => {
        const row: MockNotificationRow = {
          id: data.id ?? crypto.randomUUID(),
          userId: data.userId,
          groupId: data.groupId ?? null,
          type: data.type,
          title: data.title,
          message: data.message,
          actionUrl: data.actionUrl ?? null,
          read: data.read ?? false,
          emailSent: data.emailSent ?? false,
          createdAt: new Date(),
        };
        notifications.set(row.id, row);
        return { ...row };
      },

      findMany: async ({
        where,
        orderBy,
        take,
      }: {
        where?: { userId?: string; read?: boolean; type?: NotificationType };
        orderBy?: { createdAt?: "asc" | "desc" };
        take?: number;
      }) => {
        let rows = Array.from(notifications.values()).filter((n) => {
          if (where?.userId !== undefined && n.userId !== where.userId) return false;
          if (where?.read !== undefined && n.read !== where.read) return false;
          if (where?.type !== undefined && n.type !== where.type) return false;
          return true;
        });
        if (orderBy?.createdAt) {
          rows.sort((a, b) =>
            orderBy.createdAt === "desc"
              ? b.createdAt.getTime() - a.createdAt.getTime()
              : a.createdAt.getTime() - b.createdAt.getTime(),
          );
        }
        if (typeof take === "number") {
          rows = rows.slice(0, take);
        }
        return rows.map((n) => ({ ...n }));
      },

      count: async ({ where }: { where?: { userId?: string; read?: boolean } }) => {
        return Array.from(notifications.values()).filter((n) => {
          if (where?.userId !== undefined && n.userId !== where.userId) return false;
          if (where?.read !== undefined && n.read !== where.read) return false;
          return true;
        }).length;
      },

      findUnique: async ({ where }: { where: { id: string } }) => {
        const found = notifications.get(where.id);
        return found ? { ...found } : null;
      },

      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: Partial<MockNotificationRow>;
      }) => {
        const existing = notifications.get(where.id);
        if (!existing) {
          throw new Prisma.PrismaClientKnownRequestError("Notification not found", {
            code: "P2025",
            clientVersion: "7.10.1",
          });
        }
        const updated: MockNotificationRow = { ...existing, ...data };
        notifications.set(updated.id, updated);
        return { ...updated };
      },

      updateMany: async ({
        where,
        data,
      }: {
        where: { userId?: string; read?: boolean };
        data: { read?: boolean };
      }) => {
        let count = 0;
        for (const [id, n] of notifications.entries()) {
          if (where.userId !== undefined && n.userId !== where.userId) continue;
          if (where.read !== undefined && n.read !== where.read) continue;
          notifications.set(id, { ...n, ...(data.read !== undefined ? { read: data.read } : {}) });
          count += 1;
        }
        return { count };
      },

      delete: async ({ where }: { where: { id: string } }) => {
        const existing = notifications.get(where.id);
        if (!existing) {
          throw new Prisma.PrismaClientKnownRequestError("Notification not found", {
            code: "P2025",
            clientVersion: "7.10.1",
          });
        }
        notifications.delete(where.id);
        return { ...existing };
      },
    },

    groupMembership: {
      findUnique: async ({
        where,
      }: {
        where: { id?: string; groupId_userId?: { groupId: string; userId: string } };
      }) => {
        if (where.id) {
          const found = groupMemberships.get(where.id);
          return found ? { ...found } : null;
        }
        if (where.groupId_userId) {
          const { groupId, userId } = where.groupId_userId;
          const found = Array.from(groupMemberships.values()).find(
            (m) => m.groupId === groupId && m.userId === userId,
          );
          return found ? { ...found } : null;
        }
        return null;
      },

      create: async ({
        data,
      }: {
        data: Omit<MockGroupMembershipRow, "id" | "joinedAt"> & { id?: string };
      }) => {
        const dup = Array.from(groupMemberships.values()).find(
          (m) => m.groupId === data.groupId && m.userId === data.userId,
        );
        if (dup) {
          throw new Prisma.PrismaClientKnownRequestError(
            "Unique constraint failed on groupId_userId",
            {
              code: "P2002",
              clientVersion: "7.10.1",
            },
          );
        }
        const row: MockGroupMembershipRow = {
          id: data.id ?? crypto.randomUUID(),
          groupId: data.groupId,
          userId: data.userId,
          role: data.role,
          joinedAt: new Date(),
        };
        groupMemberships.set(row.id, row);
        return { ...row };
      },

      findMany: async ({
        where,
        include,
        orderBy,
      }: {
        where?: { userId?: string; groupId?: string };
        include?: { group?: { include?: Record<string, unknown> } };
        orderBy?: { joinedAt?: "asc" | "desc" };
      } = {}) => {
        let rows = Array.from(groupMemberships.values());
        if (where?.userId !== undefined) rows = rows.filter((m) => m.userId === where.userId);
        if (where?.groupId !== undefined) rows = rows.filter((m) => m.groupId === where.groupId);
        if (orderBy?.joinedAt) {
          rows.sort((a, b) =>
            orderBy.joinedAt === "desc"
              ? b.joinedAt.getTime() - a.joinedAt.getTime()
              : a.joinedAt.getTime() - b.joinedAt.getTime(),
          );
        }
        return rows.map((m) => {
          if (include?.group) {
            const grp = groups.get(m.groupId);
            const membersList = Array.from(groupMemberships.values()).filter(
              (mb) => mb.groupId === m.groupId,
            );
            const participantCount = Array.from(participants.values()).filter(
              (p) => p.groupId === m.groupId,
            ).length;
            return {
              ...m,
              group: grp
                ? {
                    ...grp,
                    memberships: membersList,
                    _count: { participants: participantCount, memberships: membersList.length },
                  }
                : null,
            };
          }
          return { ...m };
        });
      },
    },

    invitation: {
      findFirst: async ({
        where,
      }: {
        where: {
          groupId?: string;
          email?: string | null;
          status?: InvitationStatus;
          expiresAt?: { gt?: Date };
        };
      }) => {
        const found = Array.from(invitations.values()).find((inv) => {
          if (where.groupId !== undefined && inv.groupId !== where.groupId) return false;
          if (where.email !== undefined && inv.email !== where.email) return false;
          if (where.status !== undefined && inv.status !== where.status) return false;
          if (where.expiresAt?.gt && !(inv.expiresAt > where.expiresAt.gt)) return false;
          return true;
        });
        return found ? { ...found } : null;
      },

      findUnique: async ({ where }: { where: { id?: string; code?: string } }) => {
        const found = where.id
          ? invitations.get(where.id)
          : Array.from(invitations.values()).find((inv) => inv.code === where.code);
        return found ? { ...found } : null;
      },

      findMany: async ({ where }: { where?: { groupId?: string } }) => {
        let rows = Array.from(invitations.values());
        if (where?.groupId !== undefined) {
          rows = rows.filter((inv) => inv.groupId === where.groupId);
        }
        return rows.map((inv) => ({ ...inv }));
      },

      create: async ({
        data,
      }: {
        data: Omit<
          MockInvitationRow,
          "id" | "status" | "acceptedAt" | "createdAt" | "updatedAt"
        > & {
          id?: string;
          status?: InvitationStatus;
          acceptedAt?: Date | null;
        };
      }) => {
        const dupCode = Array.from(invitations.values()).find((inv) => inv.code === data.code);
        if (dupCode) {
          throw new Prisma.PrismaClientKnownRequestError("Unique constraint failed on code", {
            code: "P2002",
            clientVersion: "7.10.1",
          });
        }
        const now = new Date();
        const row: MockInvitationRow = {
          id: data.id ?? crypto.randomUUID(),
          groupId: data.groupId,
          invitedByUserId: data.invitedByUserId,
          code: data.code,
          email: data.email ?? null,
          status: data.status ?? "PENDING",
          expiresAt: data.expiresAt,
          acceptedAt: data.acceptedAt ?? null,
          createdAt: now,
          updatedAt: now,
        };
        invitations.set(row.id, row);
        return { ...row };
      },

      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: Partial<MockInvitationRow>;
      }) => {
        const existing = invitations.get(where.id);
        if (!existing) {
          throw new Prisma.PrismaClientKnownRequestError("Invitation not found", {
            code: "P2025",
            clientVersion: "7.10.1",
          });
        }
        const updated: MockInvitationRow = { ...existing, ...data, updatedAt: new Date() };
        invitations.set(updated.id, updated);
        return { ...updated };
      },

      updateMany: async ({
        where,
        data,
      }: {
        where: { groupId?: string; status?: InvitationStatus; expiresAt?: { lt?: Date } };
        data: Partial<MockInvitationRow>;
      }) => {
        let count = 0;
        for (const [id, inv] of invitations.entries()) {
          if (where.groupId !== undefined && inv.groupId !== where.groupId) continue;
          if (where.status !== undefined && inv.status !== where.status) continue;
          if (where.expiresAt?.lt && !(inv.expiresAt < where.expiresAt.lt)) continue;
          invitations.set(id, { ...inv, ...data, updatedAt: new Date() });
          count++;
        }
        return { count };
      },
    },

    registrationPayment: {
      findUnique: async ({
        where,
        select,
        include,
      }: {
        where: { id?: string; transactionId?: string; statusTokenHash?: string };
        select?: Record<string, boolean>;
        include?: {
          user?: boolean | { select?: Record<string, boolean> };
          reviewedByAdmin?: boolean | { select?: Record<string, boolean> };
        };
      }) => {
        let found: MockRegistrationPaymentRow | undefined;
        if (where.id) {
          found = registrationPayments.get(where.id);
        } else if (where.transactionId) {
          found = Array.from(registrationPayments.values()).find(
            (p) => p.transactionId === where.transactionId,
          );
        } else if (where.statusTokenHash) {
          found = Array.from(registrationPayments.values()).find(
            (p) => p.statusTokenHash === where.statusTokenHash,
          );
        }
        if (!found) return null;
        const base = select
          ? pickFields(found as unknown as Record<string, unknown>, select)
          : { ...found };
        if (include?.user) {
          const u = users.get(found.userId);
          const normalizedUser = u
            ? {
                registrationPaymentStatus: u.registrationPaymentStatus ?? ("NOT_REQUIRED" as const),
                ...u,
              }
            : null;
          base.user =
            normalizedUser && typeof include.user === "object" && include.user.select
              ? pickFields(
                  normalizedUser as unknown as Record<string, unknown>,
                  include.user.select,
                )
              : normalizedUser
                ? { ...normalizedUser }
                : null;
        }
        if (include?.reviewedByAdmin) {
          const admin = found.reviewedByAdminId ? users.get(found.reviewedByAdminId) : null;
          base.reviewedByAdmin =
            admin && typeof include.reviewedByAdmin === "object" && include.reviewedByAdmin.select
              ? pickFields(
                  admin as unknown as Record<string, unknown>,
                  include.reviewedByAdmin.select,
                )
              : admin
                ? { ...admin }
                : null;
        }
        return base;
      },

      findFirst: async ({
        where,
        orderBy,
      }: {
        where?: {
          userId?: string;
          status?: RegistrationPaymentStatus | { in?: RegistrationPaymentStatus[] };
        };
        orderBy?: { createdAt?: "asc" | "desc" };
      }) => {
        const rows = Array.from(registrationPayments.values()).filter((p) => {
          if (where?.userId !== undefined && p.userId !== where.userId) return false;
          if (where?.status !== undefined) {
            if (typeof where.status === "string" && p.status !== where.status) return false;
            if (
              typeof where.status === "object" &&
              where.status.in &&
              !where.status.in.includes(p.status)
            ) {
              return false;
            }
          }
          return true;
        });
        if (orderBy?.createdAt) {
          rows.sort((a, b) =>
            orderBy.createdAt === "desc"
              ? b.createdAt.getTime() - a.createdAt.getTime()
              : a.createdAt.getTime() - b.createdAt.getTime(),
          );
        }
        return rows[0] ? { ...rows[0] } : null;
      },

      findMany: async ({
        where,
        include,
        orderBy,
        take,
      }: {
        where?: {
          status?: RegistrationPaymentStatus;
          createdAt?: { gte?: Date; lte?: Date };
        };
        include?: {
          user?: boolean | { select?: Record<string, boolean> };
          reviewedByAdmin?: boolean | { select?: Record<string, boolean> };
        };
        orderBy?: { createdAt?: "asc" | "desc"; submittedAt?: "asc" | "desc" };
        take?: number;
      }) => {
        let rows = Array.from(registrationPayments.values()).filter((p) => {
          if (where?.status !== undefined && p.status !== where.status) return false;
          if (where?.createdAt?.gte && p.createdAt < where.createdAt.gte) return false;
          if (where?.createdAt?.lte && p.createdAt > where.createdAt.lte) return false;
          return true;
        });
        if (orderBy?.submittedAt) {
          rows.sort((a, b) => {
            const ta = a.submittedAt?.getTime() ?? a.createdAt.getTime();
            const tb = b.submittedAt?.getTime() ?? b.createdAt.getTime();
            return orderBy.submittedAt === "desc" ? tb - ta : ta - tb;
          });
        } else if (orderBy?.createdAt) {
          rows.sort((a, b) =>
            orderBy.createdAt === "desc"
              ? b.createdAt.getTime() - a.createdAt.getTime()
              : a.createdAt.getTime() - b.createdAt.getTime(),
          );
        }
        if (typeof take === "number") {
          rows = rows.slice(0, take);
        }
        return rows.map((row) => {
          const out: Record<string, unknown> = { ...row };
          if (include?.user) {
            const u = users.get(row.userId);
            const normalizedUser = u
              ? {
                  registrationPaymentStatus:
                    u.registrationPaymentStatus ?? ("NOT_REQUIRED" as const),
                  ...u,
                }
              : null;
            out.user =
              normalizedUser && typeof include.user === "object" && include.user.select
                ? pickFields(
                    normalizedUser as unknown as Record<string, unknown>,
                    include.user.select,
                  )
                : normalizedUser
                  ? { ...normalizedUser }
                  : null;
          }
          if (include?.reviewedByAdmin) {
            const admin = row.reviewedByAdminId ? users.get(row.reviewedByAdminId) : null;
            out.reviewedByAdmin =
              admin && typeof include.reviewedByAdmin === "object" && include.reviewedByAdmin.select
                ? pickFields(
                    admin as unknown as Record<string, unknown>,
                    include.reviewedByAdmin.select,
                  )
                : admin
                  ? { ...admin }
                  : null;
          }
          return out;
        });
      },

      count: async ({
        where,
      }: {
        where?: { userId?: string; status?: RegistrationPaymentStatus };
      }) => {
        return Array.from(registrationPayments.values()).filter((p) => {
          if (where?.userId !== undefined && p.userId !== where.userId) return false;
          if (where?.status !== undefined && p.status !== where.status) return false;
          return true;
        }).length;
      },

      create: async ({
        data,
      }: {
        data: {
          id?: string;
          userId: string;
          statusTokenHash: string;
          amount: number;
          currency?: string;
          paymentMethod?: string;
          transactionId?: string | null;
          status?: RegistrationPaymentStatus;
          submittedAt?: Date | null;
          verifiedAt?: Date | null;
          rejectedAt?: Date | null;
          reviewedByAdminId?: string | null;
          rejectionReason?: string | null;
          verificationNotes?: string | null;
        };
      }) => {
        const dupToken = Array.from(registrationPayments.values()).find(
          (p) => p.statusTokenHash === data.statusTokenHash,
        );
        const dupTxn =
          data.transactionId != null &&
          Array.from(registrationPayments.values()).find(
            (p) => p.transactionId === data.transactionId,
          );
        if (dupToken || dupTxn) {
          throw new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
            code: "P2002",
            clientVersion: "7.10.1",
          });
        }
        const now = new Date();
        const row: MockRegistrationPaymentRow = {
          id: data.id ?? crypto.randomUUID(),
          userId: data.userId,
          statusTokenHash: data.statusTokenHash,
          amount: data.amount,
          currency: data.currency ?? "ETB",
          paymentMethod: data.paymentMethod ?? "telebirr",
          transactionId: data.transactionId ?? null,
          status: data.status ?? "PENDING",
          submittedAt: data.submittedAt ?? null,
          verifiedAt: data.verifiedAt ?? null,
          rejectedAt: data.rejectedAt ?? null,
          reviewedByAdminId: data.reviewedByAdminId ?? null,
          rejectionReason: data.rejectionReason ?? null,
          verificationNotes: data.verificationNotes ?? null,
          createdAt: now,
          updatedAt: now,
        };
        registrationPayments.set(row.id, row);
        return { ...row };
      },

      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: Partial<MockRegistrationPaymentRow>;
      }) => {
        const existing = registrationPayments.get(where.id);
        if (!existing) {
          throw new Prisma.PrismaClientKnownRequestError("RegistrationPayment not found", {
            code: "P2025",
            clientVersion: "7.10.1",
          });
        }
        if (data.transactionId) {
          const dupTxn = Array.from(registrationPayments.values()).find(
            (p) => p.id !== where.id && p.transactionId === data.transactionId,
          );
          if (dupTxn) {
            throw new Prisma.PrismaClientKnownRequestError(
              "Unique constraint failed on transaction_id",
              {
                code: "P2002",
                clientVersion: "7.10.1",
              },
            );
          }
        }
        const updated: MockRegistrationPaymentRow = {
          ...existing,
          ...data,
          updatedAt: new Date(),
        };
        registrationPayments.set(updated.id, updated);
        return { ...updated };
      },

      updateMany: async ({
        where,
        data,
      }: {
        where: {
          id?: string | { not?: string };
          userId?: string;
          status?: RegistrationPaymentStatus;
        };
        data: Partial<MockRegistrationPaymentRow>;
      }) => {
        let count = 0;
        for (const [id, row] of registrationPayments.entries()) {
          if (typeof where.id === "string" && row.id !== where.id) continue;
          if (typeof where.id === "object" && where.id?.not && row.id === where.id.not) continue;
          if (where.userId !== undefined && row.userId !== where.userId) continue;
          if (where.status !== undefined && row.status !== where.status) continue;
          registrationPayments.set(id, {
            ...row,
            ...data,
            updatedAt: new Date(),
          });
          count += 1;
        }
        return { count };
      },
    },

    participant: {
      findUnique: async ({
        where,
        select,
      }: {
        where: { id?: string; groupId_email?: { groupId: string; email: string } };
        select?: Record<string, boolean>;
      }) => {
        let found: MockParticipantRow | undefined;
        if (where.id) {
          found = participants.get(where.id);
        } else if (where.groupId_email) {
          const { groupId, email } = where.groupId_email;
          found = Array.from(participants.values()).find(
            (p) => p.groupId === groupId && p.email === email,
          );
        }
        return found ? pickFields(found as unknown as Record<string, unknown>, select) : null;
      },

      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: Partial<MockParticipantRow>;
      }) => {
        const existing = participants.get(where.id);
        if (!existing) {
          throw new Prisma.PrismaClientKnownRequestError("Participant not found", {
            code: "P2025",
            clientVersion: "7.10.1",
          });
        }
        const updated: MockParticipantRow = {
          ...existing,
          ...data,
          updatedAt: new Date(),
        };
        participants.set(updated.id, updated);
        return { ...updated };
      },

      create: async ({
        data,
      }: {
        data: Omit<MockParticipantRow, "id" | "createdAt" | "updatedAt"> & { id?: string };
      }) => {
        const dup = Array.from(participants.values()).find(
          (p) => p.groupId === data.groupId && p.email === data.email,
        );
        if (dup) {
          throw new Prisma.PrismaClientKnownRequestError(
            "Unique constraint failed on groupId_email",
            {
              code: "P2002",
              clientVersion: "7.10.1",
            },
          );
        }
        const now = new Date();
        const row: MockParticipantRow = {
          id: data.id ?? crypto.randomUUID(),
          groupId: data.groupId,
          userId: data.userId ?? null,
          firstName: data.firstName,
          lastName: data.lastName,
          email: data.email,
          phone: data.phone ?? null,
          gender: data.gender ?? "UNDISCLOSED",
          registrationStatus: data.registrationStatus ?? "PENDING",
          paymentStatus: data.paymentStatus ?? "UNPAID",
          createdAt: now,
          updatedAt: now,
        };
        participants.set(row.id, row);
        return { ...row };
      },

      createMany: async ({
        data,
        skipDuplicates,
      }: {
        data: Array<Omit<MockParticipantRow, "id" | "createdAt" | "updatedAt"> & { id?: string }>;
        skipDuplicates?: boolean;
      }) => {
        let count = 0;
        for (const item of data) {
          const dup = Array.from(participants.values()).find(
            (p) => p.groupId === item.groupId && p.email === item.email,
          );
          if (dup) {
            if (skipDuplicates) continue;
            throw new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
              code: "P2002",
              clientVersion: "7.10.1",
            });
          }
          const now = new Date();
          const row: MockParticipantRow = {
            id: item.id ?? crypto.randomUUID(),
            groupId: item.groupId,
            userId: item.userId ?? null,
            firstName: item.firstName,
            lastName: item.lastName,
            email: item.email,
            phone: item.phone ?? null,
            gender: item.gender ?? "UNDISCLOSED",
            registrationStatus: item.registrationStatus ?? "PENDING",
            paymentStatus: item.paymentStatus ?? "UNPAID",
            createdAt: now,
            updatedAt: now,
          };
          participants.set(row.id, row);
          count++;
        }
        return { count };
      },

      findMany: async ({
        where,
        orderBy,
        skip,
        take,
        select,
      }: {
        where?: {
          groupId?: string;
          email?: { in?: string[] };
          OR?: Array<{
            firstName?: { contains?: string; mode?: string };
            lastName?: { contains?: string; mode?: string };
            email?: { contains?: string; mode?: string };
          }>;
          registrationStatus?: string;
          paymentStatus?: string;
          gender?: string;
        };
        orderBy?: Record<string, "asc" | "desc">;
        skip?: number;
        take?: number;
        select?: Record<string, boolean>;
      } = {}) => {
        let rows = Array.from(participants.values());
        if (where?.groupId !== undefined) {
          rows = rows.filter((p) => p.groupId === where.groupId);
        }
        if (where?.email?.in) {
          const set = new Set(where.email.in.map((e) => e.toLowerCase()));
          rows = rows.filter((p) => set.has(p.email.toLowerCase()));
        }
        if (where?.registrationStatus !== undefined) {
          rows = rows.filter((p) => p.registrationStatus === where.registrationStatus);
        }
        if (where?.paymentStatus !== undefined) {
          rows = rows.filter((p) => p.paymentStatus === where.paymentStatus);
        }
        if (where?.gender !== undefined) {
          rows = rows.filter((p) => p.gender === where.gender);
        }
        if (where?.OR) {
          rows = rows.filter((p) =>
            where.OR!.some((clause) => {
              const { firstName, lastName, email } = clause;
              if (
                firstName?.contains &&
                p.firstName.toLowerCase().includes(firstName.contains.toLowerCase())
              )
                return true;
              if (
                lastName?.contains &&
                p.lastName.toLowerCase().includes(lastName.contains.toLowerCase())
              )
                return true;
              if (email?.contains && p.email.toLowerCase().includes(email.contains.toLowerCase()))
                return true;
              return false;
            }),
          );
        }
        if (orderBy) {
          const [key, dir] = Object.entries(orderBy)[0] ?? [];
          if (key) {
            rows.sort((a, b) => {
              const av = String((a as Record<string, unknown>)[key] ?? "");
              const bv = String((b as Record<string, unknown>)[key] ?? "");
              return dir === "desc" ? bv.localeCompare(av) : av.localeCompare(bv);
            });
          }
        }
        if (typeof skip === "number") rows = rows.slice(skip);
        if (typeof take === "number") rows = rows.slice(0, take);
        return rows.map((p) =>
          select ? pickFields(p as unknown as Record<string, unknown>, select) : { ...p },
        );
      },

      count: async ({ where }: { where?: { groupId?: string } } = {}) => {
        let rows = Array.from(participants.values());
        if (where?.groupId !== undefined) rows = rows.filter((p) => p.groupId === where.groupId);
        return rows.length;
      },

      delete: async ({ where }: { where: { id: string } }) => {
        const existing = participants.get(where.id);
        if (!existing) {
          throw new Prisma.PrismaClientKnownRequestError("Participant not found", {
            code: "P2025",
            clientVersion: "7.10.1",
          });
        }
        participants.delete(where.id);
        return { ...existing };
      },
    },

    payment: {
      findUnique: async ({
        where,
      }: {
        where: {
          id?: string;
          participantId?: string;
          transactionReference?: string;
          groupId_participantId?: { groupId: string; participantId: string };
        };
      }) => {
        let found: MockPaymentRow | undefined;
        if (where.id) {
          found = payments.get(where.id);
        } else if (where.participantId) {
          found = Array.from(payments.values()).find(
            (p) => p.participantId === where.participantId,
          );
        } else if (where.transactionReference) {
          found = Array.from(payments.values()).find(
            (p) => p.transactionReference === where.transactionReference,
          );
        } else if (where.groupId_participantId) {
          const { groupId, participantId } = where.groupId_participantId;
          found = Array.from(payments.values()).find(
            (p) => p.groupId === groupId && p.participantId === participantId,
          );
        }
        return found ? { ...found } : null;
      },

      findFirst: async ({ where }: { where?: { groupId?: string; userId?: string } }) => {
        const found = Array.from(payments.values()).find((p) => {
          if (where?.groupId !== undefined && p.groupId !== where.groupId) return false;
          if (where?.userId !== undefined && p.userId !== where.userId) return false;
          return true;
        });
        return found ? { ...found } : null;
      },

      findMany: async ({
        where,
        orderBy,
      }: {
        where?: {
          groupId?: string;
          userId?: string;
          status?: PaymentVerificationStatus;
        };
        orderBy?: { updatedAt?: "asc" | "desc" };
      }) => {
        const rows = Array.from(payments.values()).filter((p) => {
          if (where?.groupId !== undefined && p.groupId !== where.groupId) return false;
          if (where?.userId !== undefined && p.userId !== where.userId) return false;
          if (where?.status !== undefined && p.status !== where.status) return false;
          return true;
        });
        if (orderBy?.updatedAt) {
          rows.sort((a, b) =>
            orderBy.updatedAt === "desc"
              ? b.updatedAt.getTime() - a.updatedAt.getTime()
              : a.updatedAt.getTime() - b.updatedAt.getTime(),
          );
        }
        return rows.map((p) => ({ ...p }));
      },

      create: async ({
        data,
      }: {
        data: {
          id?: string;
          groupId: string;
          participantId: string;
          userId?: string | null;
          amount: number;
          currency?: string;
          provider?: string;
          status?: PaymentVerificationStatus;
        };
      }) => {
        const dup = Array.from(payments.values()).find(
          (p) =>
            p.participantId === data.participantId ||
            (p.groupId === data.groupId && p.participantId === data.participantId),
        );
        if (dup) {
          throw new Prisma.PrismaClientKnownRequestError(
            "Unique constraint failed on group payment",
            { code: "P2002", clientVersion: "7.10.1" },
          );
        }
        const now = new Date();
        const row: MockPaymentRow = {
          id: data.id ?? crypto.randomUUID(),
          groupId: data.groupId,
          participantId: data.participantId,
          userId: data.userId ?? null,
          amount: data.amount,
          currency: data.currency ?? "ETB",
          provider: data.provider ?? "telebirr",
          status: data.status ?? "UNPAID",
          transactionReference: null,
          receiptUrl: null,
          receiptFileName: null,
          receiptMimeType: null,
          receiptSizeBytes: null,
          submittedAt: null,
          verifiedByUserId: null,
          verifiedAt: null,
          rejectedAt: null,
          rejectionReason: null,
          verificationNotes: null,
          createdAt: now,
          updatedAt: now,
        };
        payments.set(row.id, row);
        return { ...row };
      },

      update: async ({ where, data }: { where: { id: string }; data: Partial<MockPaymentRow> }) => {
        const existing = payments.get(where.id);
        if (!existing) {
          throw new Prisma.PrismaClientKnownRequestError("Payment not found", {
            code: "P2025",
            clientVersion: "7.10.1",
          });
        }
        const updated: MockPaymentRow = {
          ...existing,
          ...data,
          updatedAt: new Date(),
        };
        payments.set(updated.id, updated);
        return { ...updated };
      },
    },

    $transaction: async <T>(fn: (tx: typeof client) => Promise<T>): Promise<T> => {
      const usersSnap = new Map(users);
      const refreshSnap = new Map(refreshTokens);
      const verifySnap = new Map(emailVerificationTokens);
      const resetSnap = new Map(passwordResetTokens);
      const drawsSnap = new Map(draws);
      const assignmentsSnap = new Map(assignments);
      const groupsSnap = new Map(groups);
      const membershipsSnap = new Map(groupMemberships);
      const participantsSnap = new Map(participants);
      const prefsSnap = new Map(giftPreferences);
      const convsSnap = new Map(conversations);
      const msgsSnap = new Map(messages);
      const notifsSnap = new Map(notifications);
      const invsSnap = new Map(invitations);
      const regPaysSnap = new Map(registrationPayments);
      const paymentsSnap = new Map(payments);

      try {
        return await fn(client);
      } catch (error) {
        users.clear();
        usersSnap.forEach((v, k) => users.set(k, v));
        refreshTokens.clear();
        refreshSnap.forEach((v, k) => refreshTokens.set(k, v));
        emailVerificationTokens.clear();
        verifySnap.forEach((v, k) => emailVerificationTokens.set(k, v));
        passwordResetTokens.clear();
        resetSnap.forEach((v, k) => passwordResetTokens.set(k, v));
        draws.clear();
        drawsSnap.forEach((v, k) => draws.set(k, v));
        assignments.clear();
        assignmentsSnap.forEach((v, k) => assignments.set(k, v));
        groups.clear();
        groupsSnap.forEach((v, k) => groups.set(k, v));
        groupMemberships.clear();
        membershipsSnap.forEach((v, k) => groupMemberships.set(k, v));
        participants.clear();
        participantsSnap.forEach((v, k) => participants.set(k, v));
        giftPreferences.clear();
        prefsSnap.forEach((v, k) => giftPreferences.set(k, v));
        conversations.clear();
        convsSnap.forEach((v, k) => conversations.set(k, v));
        messages.clear();
        msgsSnap.forEach((v, k) => messages.set(k, v));
        notifications.clear();
        notifsSnap.forEach((v, k) => notifications.set(k, v));
        invitations.clear();
        invsSnap.forEach((v, k) => invitations.set(k, v));
        registrationPayments.clear();
        regPaysSnap.forEach((v, k) => registrationPayments.set(k, v));
        payments.clear();
        paymentsSnap.forEach((v, k) => payments.set(k, v));
        throw error;
      }
    },
  };

  return {
    client,
    tables: {
      users,
      refreshTokens,
      emailVerificationTokens,
      passwordResetTokens,
      draws,
      assignments,
      groups,
      groupMemberships,
      participants,
      giftPreferences,
      conversations,
      messages,
      notifications,
      invitations,
      registrationPayments,
      payments,
    },
    reset,
  };
}
