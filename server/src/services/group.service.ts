import type { Prisma } from "../generated/prisma/client.js";
import { GroupStatus, GroupVisibility, MemberRole } from "../generated/prisma/enums.js";
import { prisma as db } from "../config/database.js";
import { AppError } from "../utils/app-error.js";
import type { CreateGroupBody, GroupResponse, UpdateGroupBody } from "../types/group.types.js";

// ── Helpers ───────────────────────────────────────────────────────────────────

function formatGroup(
  group: Prisma.GroupGetPayload<{
    include: {
      memberships: true;
      createdBy: { select: { firstName: true; lastName: true } };
      _count: { select: { participants: true; memberships: true } };
    };
  }>,
  userId: string,
): GroupResponse {
  const myMembership = group.memberships.find((m) => m.userId === userId);
  return {
    id: group.id,
    name: group.name,
    description: group.description,
    status: group.status,
    visibility: group.visibility,
    avatar: group.avatar ?? "gift",
    budget: group.budget?.toString() ?? null,
    currency: group.currency,
    registrationDeadline: group.registrationDeadline?.toISOString() ?? null,
    drawDate: group.drawDate?.toISOString() ?? null,
    revealDate: group.revealDate?.toISOString() ?? null,
    createdById: group.createdById,
    createdByName: `${group.createdBy.firstName} ${group.createdBy.lastName}`.trim(),
    createdAt: group.createdAt.toISOString(),
    updatedAt: group.updatedAt.toISOString(),
    memberCount: group._count.memberships,
    participantCount: group._count.participants,
    myRole: myMembership?.role,
  };
}

// ── Immutable statuses ────────────────────────────────────────────────────────

// Statuses that block general edits (budget, dates, name etc.)
// Admins CAN still change status itself (e.g. unlock LOCKED → ACTIVE)
const EDIT_BLOCKED_STATUSES: GroupStatus[] = [GroupStatus.ARCHIVED];

function assertNotLocked(status: GroupStatus): void {
  if (EDIT_BLOCKED_STATUSES.includes(status)) {
    throw new AppError("This group is locked and cannot be modified", 403);
  }
}

// ── Admin check ───────────────────────────────────────────────────────────────

async function assertAdmin(groupId: string, userId: string): Promise<void> {
  const membership = await db.groupMembership.findUnique({
    where: { groupId_userId: { groupId, userId } },
  });
  if (!membership) throw new AppError("You are not a member of this group", 403);
  if (membership.role !== MemberRole.ADMIN)
    throw new AppError("Only group admins can perform this action", 403);
}

async function assertMember(groupId: string, userId: string): Promise<void> {
  const membership = await db.groupMembership.findUnique({
    where: { groupId_userId: { groupId, userId } },
  });
  if (!membership) throw new AppError("You are not a member of this group", 403);
}

// ── Service ───────────────────────────────────────────────────────────────────

export const groupService = {
  async createGroup(userId: string, body: CreateGroupBody): Promise<GroupResponse> {
    const group = await db.$transaction(async (tx) => {
      const created = await tx.group.create({
        data: {
          name: body.name,
          description: body.description,
          visibility: body.visibility ?? GroupVisibility.PRIVATE,
          avatar: body.avatar ?? "gift",
          budget: body.budget,
          currency: body.currency ?? "ETB",
          registrationDeadline: body.registrationDeadline
            ? new Date(body.registrationDeadline)
            : undefined,
          drawDate: body.drawDate ? new Date(body.drawDate) : undefined,
          revealDate: body.revealDate ? new Date(body.revealDate) : undefined,
          createdById: userId,
        },
      });

      await tx.groupMembership.create({
        data: { groupId: created.id, userId, role: MemberRole.ADMIN },
      });

      return created;
    });

    return this.getGroup(group.id, userId);
  },

  async listMyGroups(userId: string): Promise<GroupResponse[]> {
    const memberships = await db.groupMembership.findMany({
      where: { userId },
      include: {
        group: {
          include: {
            memberships: true,
            createdBy: { select: { firstName: true, lastName: true } },
            _count: { select: { participants: true, memberships: true } },
          },
        },
      },
      orderBy: { joinedAt: "desc" },
    });

    return memberships.map((m) => formatGroup(m.group, userId));
  },

  async getGroup(groupId: string, userId: string): Promise<GroupResponse> {
    const group = await db.group.findUnique({
      where: { id: groupId },
      include: {
        memberships: true,
        createdBy: { select: { firstName: true, lastName: true } },
        _count: { select: { participants: true, memberships: true } },
      },
    });

    if (!group) throw new AppError("Group not found", 404);

    // Public groups are readable by anyone; private groups require membership
    const isMember = group.memberships.some((m) => m.userId === userId);
    if (group.visibility === GroupVisibility.PRIVATE && !isMember) {
      throw new AppError("Group not found", 404); // Don't leak existence of private groups
    }

    return formatGroup(group, userId);
  },

  async updateGroup(
    groupId: string,
    userId: string,
    body: UpdateGroupBody,
  ): Promise<GroupResponse> {
    await assertAdmin(groupId, userId);

    const group = await db.group.findUnique({ where: { id: groupId } });
    if (!group) throw new AppError("Group not found", 404);

    // Only block edits on ARCHIVED groups.
    // COMPLETED groups can still update dates/details after the draw, and
    // LOCKED groups can still be unlocked (status change to ACTIVE/DRAFT).
    // If the only field being changed is status, allow it regardless.
    const isStatusOnlyChange = body.status !== undefined && Object.keys(body).length === 1;
    if (!isStatusOnlyChange) {
      assertNotLocked(group.status);
    }

    const updated = await db.group.update({
      where: { id: groupId },
      data: {
        ...(body.name !== undefined && { name: body.name }),
        ...(body.description !== undefined && { description: body.description }),
        ...(body.status !== undefined && { status: body.status }),
        ...(body.visibility !== undefined && { visibility: body.visibility }),
        ...(body.avatar !== undefined && { avatar: body.avatar }),
        ...(body.budget !== undefined && { budget: body.budget }),
        ...(body.currency !== undefined && { currency: body.currency }),
        ...(body.registrationDeadline !== undefined && {
          registrationDeadline: new Date(body.registrationDeadline),
        }),
        ...(body.drawDate !== undefined && { drawDate: new Date(body.drawDate) }),
        ...(body.revealDate !== undefined && { revealDate: new Date(body.revealDate) }),
      },
      include: {
        memberships: true,
        createdBy: { select: { firstName: true, lastName: true } },
        _count: { select: { participants: true, memberships: true } },
      },
    });

    if (body.revealDate !== undefined) {
      await db.draw.updateMany({
        where: { groupId },
        data: { revealAt: new Date(body.revealDate) },
      });
    }

    return formatGroup(updated, userId);
  },

  async deleteGroup(groupId: string, userId: string): Promise<void> {
    await assertAdmin(groupId, userId);

    const group = await db.group.findUnique({ where: { id: groupId } });
    if (!group) throw new AppError("Group not found", 404);

    // Archive instead of hard-delete to preserve history
    await db.group.update({
      where: { id: groupId },
      data: { status: GroupStatus.ARCHIVED },
    });
  },

  async updateSettings(
    groupId: string,
    userId: string,
    body: UpdateGroupBody,
  ): Promise<GroupResponse> {
    // Settings update is an alias for updateGroup — same logic, same permissions
    return this.updateGroup(groupId, userId, body);
  },

  // Exposed for use in participant/invitation services
  assertAdmin,
  assertMember,
};
