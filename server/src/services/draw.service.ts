import { prisma } from "../config/database.js";
import { type Draw, type Gender, Prisma } from "../generated/prisma/client.js";
import {
  DEFAULT_MATCHING_POLICY,
  type DrawGroupContext,
  type DrawHistoryEntry,
  type DrawParticipant,
  type DrawReadiness,
  type DrawRunView,
  type DrawWarning,
  type ExecuteDrawOptions,
  type MatchingPolicy,
} from "../types/draw.types.js";
import { AppError } from "../utils/app-error.js";
import { getDrawContextProvider } from "./draw-context.service.js";
import { computeOptimalMatching } from "./matching.service.js";
import { chatService } from "./chat.service.js";
import { notificationService } from "./notification.service.js";

function toDrawRunView(draw: Draw): DrawRunView {
  return {
    id: draw.id,
    groupId: draw.groupId,
    executedByUserId: draw.executedByUserId,
    status: draw.status,
    participantCount: draw.participantCount,
    crossGenderMatches: draw.crossGenderMatches,
    sameGenderMatches: draw.sameGenderMatches,
    policy: {
      noSelfAssignment: true,
      oneToOne: true,
      maximizeCrossGender: draw.maximizeCrossGender,
      allowSameGenderFallback: draw.allowSameGenderFallback,
      requirePaidIfEnabled: draw.requirePaidIfEnabled,
    },
    revealAt: draw.revealAt,
    executedAt: draw.executedAt,
  };
}

function isGroupAdmin(userId: string, group: DrawGroupContext): boolean {
  return group.ownerId === userId || group.adminUserIds.includes(userId);
}

function isGroupMember(userId: string, group: DrawGroupContext): boolean {
  return isGroupAdmin(userId, group) || group.memberUserIds.includes(userId);
}

export function buildMatchingPolicy(options?: ExecuteDrawOptions): MatchingPolicy {
  return {
    noSelfAssignment: true,
    oneToOne: true,
    maximizeCrossGender:
      options?.maximizeCrossGender ?? DEFAULT_MATCHING_POLICY.maximizeCrossGender,
    allowSameGenderFallback:
      options?.allowSameGenderFallback ?? DEFAULT_MATCHING_POLICY.allowSameGenderFallback,
    requirePaidIfEnabled:
      options?.requirePaidIfEnabled ?? DEFAULT_MATCHING_POLICY.requirePaidIfEnabled,
  };
}

export function getEligibleParticipants(
  group: Pick<DrawGroupContext, "id" | "paymentRequired">,
  participants: readonly DrawParticipant[],
  policy: MatchingPolicy = DEFAULT_MATCHING_POLICY,
): DrawParticipant[] {
  return participants.filter((participant) => {
    if (participant.groupId !== group.id) {
      return false;
    }

    if (
      participant.registrationStatus !== "registered" &&
      participant.registrationStatus !== "admin"
    ) {
      return false;
    }

    if (
      group.paymentRequired &&
      policy.requirePaidIfEnabled &&
      participant.paymentStatus !== "paid" &&
      participant.paymentStatus !== "waived"
    ) {
      return false;
    }

    return true;
  });
}

export function assessDrawReadiness(
  group: DrawGroupContext,
  policy: MatchingPolicy = DEFAULT_MATCHING_POLICY,
  hasExistingDraw = false,
): DrawReadiness {
  const active = group.participants.filter((p) => p.registrationStatus !== "left");
  const registered = active.filter(
    (p) => p.registrationStatus === "registered" || p.registrationStatus === "admin",
  );
  const pendingRegistrations = active.filter((p) => p.registrationStatus === "pending");
  const eligible = getEligibleParticipants(group, group.participants, policy);

  const pendingPaymentCount = group.paymentRequired
    ? registered.filter((p) => p.paymentStatus !== "paid" && p.paymentStatus !== "waived").length
    : 0;

  const incompleteInfoCount = registered.filter(
    (p) => !p.fullName.trim() || !p.participantId.trim() || p.gender === "undisclosed",
  ).length;

  const genderDistribution: Record<Gender, number> = {
    male: 0,
    female: 0,
    non_binary: 0,
    other: 0,
    undisclosed: 0,
  };
  for (const participant of eligible) {
    genderDistribution[participant.gender] += 1;
  }

  const warnings: DrawWarning[] = [];

  if (
    hasExistingDraw ||
    group.status === "draw_completed" ||
    group.status === "exchange_completed"
  ) {
    warnings.push({
      code: "already_drawn",
      severity: "blocker",
      message: "A Secret Santa draw has already been completed for this group.",
    });
  }

  if (group.status === "draft") {
    warnings.push({
      code: "group_in_draft",
      severity: "blocker",
      message: "Cannot run a draw while the group is still in draft status.",
    });
  }

  if (group.drawDate && new Date() < group.drawDate) {
    warnings.push({
      code: "draw_date_not_reached",
      severity: "blocker",
      message: `Draw cannot be executed before the scheduled draw date (${group.drawDate.toISOString()}).`,
    });
  }

  if (eligible.length < 2) {
    warnings.push({
      code: "insufficient_participants",
      severity: "blocker",
      message: `Only ${eligible.length} eligible participant${eligible.length === 1 ? "" : "s"} available. At least 2 are required to run a draw.`,
    });
  } else if (eligible.length < 3) {
    warnings.push({
      code: "recommended_minimum",
      severity: "warning",
      message: "Fewer than 3 eligible participants — participants will know who drew them.",
    });
  }

  if (pendingRegistrations.length > 0) {
    warnings.push({
      code: "pending_registrations",
      severity: "warning",
      message: `${pendingRegistrations.length} participant${pendingRegistrations.length === 1 ? " has" : "s have"} pending registration and will be excluded.`,
    });
  }

  if (pendingPaymentCount > 0) {
    warnings.push({
      code: "pending_payments",
      severity: "warning",
      message: `${pendingPaymentCount} registered participant${pendingPaymentCount === 1 ? " has" : "s have"} pending payment verification.`,
    });
  }

  if (incompleteInfoCount > 0) {
    warnings.push({
      code: "incomplete_info",
      severity: "warning",
      message: `${incompleteInfoCount} participant${incompleteInfoCount === 1 ? " has" : "s have"} undisclosed gender or incomplete info.`,
    });
  }

  if (group.status === "registration_open") {
    warnings.push({
      code: "registration_open",
      severity: "warning",
      message:
        "Registration is still open. Running the draw will close registration automatically.",
    });
  }

  const hasBlocker = warnings.some((warning) => warning.severity === "blocker");

  return {
    totalRegistered: registered.length,
    eligibleCount: eligible.length,
    pendingRegistrationCount: pendingRegistrations.length,
    pendingPaymentCount,
    incompleteInfoCount,
    genderDistribution,
    ready: !hasBlocker,
    warnings,
  };
}

export async function getGroupDrawReadiness(
  actorUserId: string,
  groupId: string,
  options?: ExecuteDrawOptions,
): Promise<DrawReadiness> {
  const provider = getDrawContextProvider();
  const group = await provider.getGroupDrawContext(groupId);

  if (!group) {
    throw new AppError("Group not found", 404);
  }

  if (!isGroupAdmin(actorUserId, group)) {
    throw new AppError("Only a group administrator can check draw readiness", 403);
  }

  const existingDraw = await prisma.draw.findUnique({
    where: { groupId },
    select: { id: true },
  });

  const policy = buildMatchingPolicy(options);
  return assessDrawReadiness(group, policy, Boolean(existingDraw));
}

export async function executeGroupDraw(
  actorUserId: string,
  groupId: string,
  options?: ExecuteDrawOptions,
): Promise<DrawRunView> {
  const provider = getDrawContextProvider();
  const group = await provider.getGroupDrawContext(groupId);

  if (!group) {
    throw new AppError("Group not found", 404);
  }

  if (!isGroupAdmin(actorUserId, group)) {
    throw new AppError("Only a group administrator can execute the draw", 403);
  }

  const existingDraw = await prisma.draw.findUnique({
    where: { groupId },
    select: { id: true },
  });

  if (existingDraw || group.status === "draw_completed" || group.status === "exchange_completed") {
    throw new AppError("A Secret Santa draw has already been completed for this group", 409);
  }

  const policy = buildMatchingPolicy(options);
  const readiness = assessDrawReadiness(group, policy, false);

  if (!readiness.ready) {
    const blocker = readiness.warnings.find((w) => w.severity === "blocker");
    throw new AppError(blocker?.message ?? "Group is not eligible for a draw", 400);
  }

  const eligible = getEligibleParticipants(group, group.participants, policy);
  const matches = computeOptimalMatching(eligible, policy);

  const crossGenderMatches = matches.filter((m) => m.isCrossGender).length;
  const sameGenderMatches = matches.length - crossGenderMatches;
  const revealAt = options?.revealAt ?? group.revealAt;

  try {
    const createdDraw = await prisma.$transaction(async (tx) => {
      const draw = await tx.draw.create({
        data: {
          groupId: group.id,
          executedByUserId: actorUserId,
          status: "COMPLETED",
          participantCount: matches.length,
          crossGenderMatches,
          sameGenderMatches,
          maximizeCrossGender: policy.maximizeCrossGender,
          allowSameGenderFallback: policy.allowSameGenderFallback,
          requirePaidIfEnabled: policy.requirePaidIfEnabled,
          revealAt: revealAt ?? null,
        },
      });

      await tx.assignment.createMany({
        data: matches.map((match) => ({
          drawId: draw.id,
          groupId: group.id,
          giverParticipantId: match.giver.id,
          giverUserId: match.giver.userId,
          recipientParticipantId: match.recipient.id,
          recipientUserId: match.recipient.userId,
          recipientName: match.recipient.fullName,
          recipientGender: match.recipient.gender,
          isCrossGender: match.isCrossGender,
          isRevealed: false,
          revealedAt: null,
        })),
      });

      await provider.markGroupDrawCompleted(group.id, tx);

      return draw;
    });

    // Non-blocking Phase 5 hooks: provision anonymous chat rooms & notify participants.
    try {
      await chatService.ensureConversationsForGroup(group.id);

      const userIdsToNotify = Array.from(
        new Set([
          actorUserId,
          ...matches
            .map((m) => m.giver.userId)
            .filter((id): id is string => Boolean(id)),
        ]),
      );
      const emailByUserId = new Map<string, string>();
      if (typeof prisma.user?.findMany === "function") {
        const users = await prisma.user.findMany({
          where: { id: { in: userIdsToNotify } },
          select: { id: true, email: true },
        });
        for (const u of users) {
          emailByUserId.set(u.id, u.email);
        }
      }

      await notificationService.notifyDrawComplete({
        userId: actorUserId,
        recipientEmail: emailByUserId.get(actorUserId),
        groupId: group.id,
        groupName: group.name,
        isAdmin: true,
      });

      const uniqueParticipantUserIds = Array.from(
        new Set(
          matches
            .map((m) => m.giver.userId)
            .filter((id): id is string => Boolean(id)),
        ),
      );
      await Promise.all(
        uniqueParticipantUserIds.map((participantUserId) =>
          notificationService.notifyDrawComplete({
            userId: participantUserId,
            recipientEmail: emailByUserId.get(participantUserId),
            groupId: group.id,
            groupName: group.name,
            isAdmin: false,
          }),
        ),
      );
    } catch {
      // Notification/chat provisioning failures must never abort a committed draw.
    }

    return toDrawRunView(createdDraw);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new AppError("A Secret Santa draw has already been completed for this group", 409);
    }
    throw error;
  }
}

export async function getDrawForGroup(
  actorUserId: string,
  groupId: string,
): Promise<DrawRunView | null> {
  const provider = getDrawContextProvider();
  const group = await provider.getGroupDrawContext(groupId);

  if (!group) {
    throw new AppError("Group not found", 404);
  }

  if (!isGroupMember(actorUserId, group)) {
    throw new AppError("You do not have permission to view this group's draw status", 403);
  }

  const draw = await prisma.draw.findUnique({
    where: { groupId },
  });

  return draw ? toDrawRunView(draw) : null;
}

export async function getDrawHistoryForUser(actorUserId: string): Promise<DrawHistoryEntry[]> {
  const provider = getDrawContextProvider();
  const userGroups = await provider.getUserGroupContexts(actorUserId);

  if (userGroups.length === 0) {
    return [];
  }

  const groupMap = new Map(userGroups.map((g) => [g.id, g]));
  const draws = await prisma.draw.findMany({
    where: {
      groupId: {
        in: Array.from(groupMap.keys()),
      },
    },
    orderBy: {
      executedAt: "desc",
    },
  });

  return draws
    .filter((draw) => groupMap.has(draw.groupId))
    .map((draw) => {
      const group = groupMap.get(draw.groupId)!;
      return {
        drawId: draw.id,
        groupId: group.id,
        groupName: group.name,
        groupAvatar: group.avatar,
        groupStatus: group.status,
        executedAt: draw.executedAt,
        exchangeDate: group.exchangeDate,
        participantCount: draw.participantCount,
        crossGenderMatches: draw.crossGenderMatches,
        sameGenderMatches: draw.sameGenderMatches,
      };
    });
}
