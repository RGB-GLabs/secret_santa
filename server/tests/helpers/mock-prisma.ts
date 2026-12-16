import crypto from "node:crypto";
import {
  type DrawStatus,
  type Gender,
  type GroupStatus,
  type GroupVisibility,
  type MemberRole,
  Prisma,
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
        return found ? pickFields(found as unknown as Record<string, unknown>, select) : null;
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
        return found ? pickFields(found as unknown as Record<string, unknown>, select) : null;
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
        where?: { giverUserId?: string; drawId?: string };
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
          memberships?: { select?: Record<string, boolean> };
          participants?: boolean;
        };
      }) => {
        const found = groups.get(where.id);
        if (!found) return null;
        const result: Record<string, unknown> = { ...found };
        if (include?.memberships) {
          const rows = Array.from(groupMemberships.values()).filter((m) => m.groupId === found.id);
          result.memberships = rows.map((m) =>
            pickFields(m as unknown as Record<string, unknown>, include.memberships?.select),
          );
        }
        if (include?.participants) {
          result.participants = Array.from(participants.values())
            .filter((p) => p.groupId === found.id)
            .map((p) => ({ ...p }));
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

      update: async ({ where, data }: { where: { id: string }; data: Partial<MockGroupRow> }) => {
        const existing = groups.get(where.id);
        if (!existing) {
          throw new Prisma.PrismaClientKnownRequestError("Group not found", {
            code: "P2025",
            clientVersion: "7.10.1",
          });
        }
        const updated: MockGroupRow = { ...existing, ...data, updatedAt: new Date() };
        groups.set(updated.id, updated);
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
    },
    reset,
  };
}
