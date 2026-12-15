import { prisma } from "../config/database.js";
import type { Gender, GroupStatus, Prisma } from "../generated/prisma/client.js";
import type {
  DrawGroupContext,
  DrawGroupSummary,
  DrawParticipant,
  GroupStatusValue,
  PaymentStatusValue,
  RegistrationStatusValue,
} from "../types/draw.types.js";

export interface DrawContextProvider {
  getGroupDrawContext(groupId: string): Promise<DrawGroupContext | null>;
  getUserGroupContexts(userId: string): Promise<DrawGroupSummary[]>;
  markGroupDrawCompleted(groupId: string, tx: Prisma.TransactionClient): Promise<void>;
}

function mapGroupStatus(status: GroupStatus): GroupStatusValue {
  switch (status) {
    case "DRAFT":
      return "draft";
    case "ACTIVE":
      return "registration_open";
    case "LOCKED":
      return "registration_closed";
    case "COMPLETED":
      return "draw_completed";
    case "ARCHIVED":
      return "exchange_completed";
  }
}

function mapParticipantGender(gender: string): Gender {
  switch (gender.trim().toLowerCase()) {
    case "male":
      return "male";
    case "female":
      return "female";
    case "non_binary":
    case "non-binary":
      return "non_binary";
    case "other":
      return "other";
    case "undisclosed":
    default:
      return "undisclosed";
  }
}

function mapRegistrationStatus(status: string, isAdmin: boolean): RegistrationStatusValue {
  const normalized = status.trim().toLowerCase();

  if (
    isAdmin &&
    (normalized === "registered" || normalized === "confirmed" || normalized === "admin")
  ) {
    return "admin";
  }

  switch (normalized) {
    case "admin":
      return "admin";
    case "registered":
    case "confirmed":
      return "registered";
    case "left":
    case "withdrawn":
      return "left";
    case "pending":
    default:
      return "pending";
  }
}

function mapPaymentStatus(status: string, paymentRequired: boolean): PaymentStatusValue {
  const normalized = status.trim().toLowerCase();

  if (!paymentRequired) {
    if (normalized === "paid") return "paid";
    if (normalized === "waived") return "waived";
    return "not_required";
  }

  switch (normalized) {
    case "paid":
      return "paid";
    case "waived":
      return "waived";
    case "not_required":
      return "not_required";
    case "unpaid":
    case "pending":
    case "rejected":
    default:
      return "pending";
  }
}

class PrismaDrawContextProvider implements DrawContextProvider {
  async getGroupDrawContext(groupId: string): Promise<DrawGroupContext | null> {
    const group = await prisma.group.findUnique({
      where: { id: groupId },
      include: {
        memberships: {
          select: {
            userId: true,
            role: true,
          },
        },
        participants: true,
      },
    });

    if (!group) {
      return null;
    }

    const adminSet = new Set<string>([
      group.createdById,
      ...group.memberships.filter((m) => m.role === "ADMIN").map((m) => m.userId),
    ]);

    const paymentRequired = group.participationFee !== null && Number(group.participationFee) > 0;

    const mappedParticipants: DrawParticipant[] = group.participants.map((p) => {
      const isAdmin = p.userId !== null && adminSet.has(p.userId);
      return {
        id: p.id,
        groupId: p.groupId,
        fullName: `${p.firstName} ${p.lastName}`.trim(),
        participantId: p.email,
        gender: mapParticipantGender(p.gender),
        role: isAdmin ? "admin" : "participant",
        userId: p.userId,
        registrationStatus: mapRegistrationStatus(p.registrationStatus, isAdmin),
        paymentStatus: mapPaymentStatus(p.paymentStatus, paymentRequired),
      };
    });

    const memberUserIds = Array.from(
      new Set([
        group.createdById,
        ...group.memberships.map((m) => m.userId),
        ...mappedParticipants.filter((p) => p.userId).map((p) => p.userId as string),
      ]),
    );

    return {
      id: group.id,
      name: group.name,
      avatar: "🎁",
      ownerId: group.createdById,
      adminUserIds: Array.from(adminSet),
      memberUserIds,
      status: mapGroupStatus(group.status),
      paymentRequired,
      exchangeDate: group.revealDate ?? group.drawDate ?? group.createdAt,
      drawDate: group.drawDate ?? group.createdAt,
      revealAt: group.revealDate,
      participants: mappedParticipants,
    };
  }

  async getUserGroupContexts(userId: string): Promise<DrawGroupSummary[]> {
    const groups = await prisma.group.findMany({
      where: {
        OR: [
          { createdById: userId },
          { memberships: { some: { userId } } },
          { participants: { some: { userId } } },
        ],
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return groups.map((group) => ({
      id: group.id,
      name: group.name,
      avatar: "🎁",
      status: mapGroupStatus(group.status),
      exchangeDate: group.revealDate ?? group.drawDate ?? group.createdAt,
    }));
  }

  async markGroupDrawCompleted(groupId: string, tx: Prisma.TransactionClient): Promise<void> {
    await tx.group.update({
      where: { id: groupId },
      data: { status: "COMPLETED" },
    });
  }
}

const defaultProvider = new PrismaDrawContextProvider();
let activeProvider: DrawContextProvider = defaultProvider;

export function getDrawContextProvider(): DrawContextProvider {
  return activeProvider;
}

export function setDrawContextProvider(provider: DrawContextProvider): void {
  activeProvider = provider;
}

export function resetDrawContextProvider(): void {
  activeProvider = defaultProvider;
}
