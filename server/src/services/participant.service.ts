import type { Prisma } from "../generated/prisma/client.js";
import { MemberRole } from "../generated/prisma/enums.js";
import { prisma as db } from "../config/database.js";
import { AppError } from "../utils/app-error.js";
import type {
  CreateParticipantBody,
  ParticipantListQuery,
  ParticipantResponse,
  UpdateParticipantBody,
} from "../types/group.types.js";

// ── Helper ────────────────────────────────────────────────────────────────────

function formatParticipant(
  p: Prisma.ParticipantGetPayload<Record<string, never>>,
  redactPersonalInfo = false,
): ParticipantResponse {
  return {
    id: p.id,
    groupId: p.groupId,
    userId: p.userId,
    firstName: p.firstName,
    lastName: p.lastName,
    email: redactPersonalInfo ? null : p.email,
    phone: redactPersonalInfo ? null : p.phone,
    gender: p.gender,
    registrationStatus: p.registrationStatus,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
  };
}

async function assertGroupExists(groupId: string): Promise<void> {
  const group = await db.group.findUnique({ where: { id: groupId } });
  if (!group) throw new AppError("Group not found", 404);
}

async function assertMembership(groupId: string, userId: string): Promise<{ role: string }> {
  const membership = await db.groupMembership.findUnique({
    where: { groupId_userId: { groupId, userId } },
  });
  if (!membership) throw new AppError("You are not a member of this group", 403);
  return membership;
}

// ── Service ───────────────────────────────────────────────────────────────────

export const participantService = {
  async createParticipant(
    groupId: string,
    userId: string,
    body: CreateParticipantBody,
  ): Promise<ParticipantResponse> {
    await assertGroupExists(groupId);
    await assertMembership(groupId, userId);

    // Pre-check for duplicate to give a clear error message
    const existing = await db.participant.findUnique({
      where: { groupId_email: { groupId, email: body.email } },
    });
    if (existing) {
      throw new AppError(
        `A participant with email ${body.email} already exists in this group`,
        409,
        [{ field: "email", message: "Email already registered in this group" }],
      );
    }

    const participant = await db.participant.create({
      data: {
        groupId,
        firstName: body.firstName,
        lastName: body.lastName,
        email: body.email,
        phone: body.phone,
        gender: body.gender,
      },
    });

    return formatParticipant(participant);
  },

  async listParticipants(
    groupId: string,
    userId: string,
    query: ParticipantListQuery,
  ): Promise<{ participants: ParticipantResponse[]; total: number }> {
    await assertGroupExists(groupId);
    const membership = await assertMembership(groupId, userId);
    const isAdminViewer = membership.role === MemberRole.ADMIN;

    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.ParticipantWhereInput = { groupId };

    if (query.search) {
      const s = query.search;
      where.OR = isAdminViewer
        ? [
            { firstName: { contains: s, mode: "insensitive" } },
            { lastName: { contains: s, mode: "insensitive" } },
          ]
        : [
            { firstName: { contains: s, mode: "insensitive" } },
            { lastName: { contains: s, mode: "insensitive" } },
            { email: { contains: s, mode: "insensitive" } },
          ];
    }
    if (query.registrationStatus) where.registrationStatus = query.registrationStatus;
    if (query.gender) where.gender = query.gender;

    const orderBy: Prisma.ParticipantOrderByWithRelationInput = {
      [query.sortBy ?? "createdAt"]: query.order ?? "desc",
    };

    const [participants, total] = await Promise.all([
      db.participant.findMany({ where, orderBy, skip, take: limit }),
      db.participant.count({ where }),
    ]);

    return {
      participants: participants.map((p) => formatParticipant(p, isAdminViewer)),
      total,
    };
  },

  async updateParticipant(
    groupId: string,
    participantId: string,
    userId: string,
    body: UpdateParticipantBody,
  ): Promise<ParticipantResponse> {
    await assertGroupExists(groupId);
    await assertMembership(groupId, userId);

    const participant = await db.participant.findUnique({ where: { id: participantId } });
    if (!participant || participant.groupId !== groupId) {
      throw new AppError("Participant not found", 404);
    }

    const editsPersonalInfo =
      body.firstName !== undefined ||
      body.lastName !== undefined ||
      body.email !== undefined ||
      body.phone !== undefined ||
      body.gender !== undefined;
    if (editsPersonalInfo) {
      throw new AppError(
        "Participant personal information cannot be edited by group creators or members",
        403,
      );
    }

    const updated = await db.participant.update({
      where: { id: participantId },
      data: {
        ...(body.registrationStatus !== undefined && {
          registrationStatus: body.registrationStatus,
        }),
      },
    });

    return formatParticipant(updated);
  },

  async removeParticipant(groupId: string, participantId: string, userId: string): Promise<void> {
    await assertGroupExists(groupId);
    const membership = await assertMembership(groupId, userId);

    if (membership.role !== MemberRole.ADMIN) {
      throw new AppError("Only group admins can remove participants", 403);
    }

    const participant = await db.participant.findUnique({ where: { id: participantId } });
    if (!participant || participant.groupId !== groupId) {
      throw new AppError("Participant not found", 404);
    }

    await db.participant.delete({ where: { id: participantId } });
  },
};
