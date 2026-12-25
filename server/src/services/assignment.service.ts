import { prisma } from "../config/database.js";
import type { Assignment } from "../generated/prisma/client.js";
import type { MyAssignmentView, OrganizerAssignmentEntry } from "../types/draw.types.js";
import { AppError } from "../utils/app-error.js";
import { getDrawContextProvider } from "./draw-context.service.js";

function toMyAssignmentView(
  assignment: Assignment,
  revealAt: Date | null,
  now: Date = new Date(),
): MyAssignmentView {
  const isBeforeRevealTime = Boolean(revealAt && now < revealAt);
  const canExposeRecipient = assignment.isRevealed && !isBeforeRevealTime;

  return {
    id: assignment.id,
    groupId: assignment.groupId,
    drawId: assignment.drawId,
    isRevealed: canExposeRecipient,
    revealedAt: canExposeRecipient ? assignment.revealedAt : null,
    revealAvailableAt: revealAt,
    recipientParticipantId: canExposeRecipient ? assignment.recipientParticipantId : null,
    recipientName: canExposeRecipient ? assignment.recipientName : null,
    recipientGender: canExposeRecipient ? assignment.recipientGender : null,
  };
}

/**
 * Returns ONLY the authenticated user's own assignment for the given group.
 * Never returns other participants' assignments or reveals recipient info
 * before reveal timing or explicit reveal.
 */
export async function getMyAssignmentForGroup(
  userId: string,
  groupId: string,
): Promise<MyAssignmentView | null> {
  const assignment = await prisma.assignment.findFirst({
    where: {
      groupId,
      giverUserId: userId,
    },
    include: {
      draw: {
        select: {
          revealAt: true,
        },
      },
    },
  });

  if (!assignment) {
    return null;
  }

  return toMyAssignmentView(assignment, assignment.draw.revealAt);
}

/**
 * Returns all personal assignments belonging strictly to the authenticated user.
 */
export async function getMyAssignments(userId: string): Promise<MyAssignmentView[]> {
  const assignments = await prisma.assignment.findMany({
    where: {
      giverUserId: userId,
    },
    include: {
      draw: {
        select: {
          revealAt: true,
        },
      },
    },
    orderBy: {
      createdAt: "desc",
    },
  });

  const now = new Date();
  return assignments.map((assignment) =>
    toMyAssignmentView(assignment, assignment.draw.revealAt, now),
  );
}

/**
 * Marks the authenticated user's assignment as revealed (respecting revealAt timing)
 * and returns the revealed recipient projection.
 */
export async function revealMyAssignmentForGroup(
  userId: string,
  groupId: string,
): Promise<MyAssignmentView> {
  const existing = await prisma.assignment.findFirst({
    where: {
      groupId,
      giverUserId: userId,
    },
    include: {
      draw: {
        select: {
          revealAt: true,
        },
      },
    },
  });

  if (!existing) {
    throw new AppError("No Secret Santa assignment found for you in this group", 404);
  }

  const now = new Date();
  if (existing.draw.revealAt && now < existing.draw.revealAt) {
    throw new AppError(
      `Assignments cannot be revealed before ${existing.draw.revealAt.toISOString()}`,
      403,
    );
  }

  if (existing.isRevealed) {
    return toMyAssignmentView(existing, existing.draw.revealAt, now);
  }

  const updated = await prisma.assignment.update({
    where: {
      id: existing.id,
    },
    data: {
      isRevealed: true,
      revealedAt: now,
    },
  });

  return toMyAssignmentView(updated, existing.draw.revealAt, now);
}

/**
 * Returns full giver -> recipient pairings strictly to the group creator/admin
 * so organizers can monitor completed draws without exposing sensitive contact info.
 */
export async function getOrganizerAssignmentsForGroup(
  actorUserId: string,
  groupId: string,
): Promise<OrganizerAssignmentEntry[]> {
  const provider = getDrawContextProvider();
  const group = await provider.getGroupDrawContext(groupId);

  if (!group) {
    throw new AppError("Group not found", 404);
  }

  const isAdmin = group.ownerId === actorUserId || group.adminUserIds.includes(actorUserId);
  if (!isAdmin) {
    throw new AppError("Only the group administrator can monitor draw pairings", 403);
  }

  const participantById = new Map(group.participants.map((p) => [p.id, p]));
  const rows = await prisma.assignment.findMany({
    where: { groupId },
    orderBy: { createdAt: "asc" },
  });

  return rows.map((row) => {
    const giver = participantById.get(row.giverParticipantId);
    return {
      id: row.id,
      giverParticipantId: row.giverParticipantId,
      giverName: giver?.fullName ?? "Participant",
      giverGender: giver?.gender ?? "undisclosed",
      recipientParticipantId: row.recipientParticipantId,
      recipientName: row.recipientName,
      recipientGender: row.recipientGender,
      isCrossGender: row.isCrossGender,
      isRevealed: row.isRevealed,
      revealedAt: row.revealedAt,
    };
  });
}
