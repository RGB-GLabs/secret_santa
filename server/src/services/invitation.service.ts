import { randomBytes } from "crypto";
import { InvitationStatus, MemberRole } from "../generated/prisma/enums.js";
import { prisma as db } from "../config/database.js";
import { AppError } from "../utils/app-error.js";
import { env } from "../config/env.js";
import { notificationService } from "./notification.service.js";
import type { CreateInvitationBody, InvitationResponse } from "../types/group.types.js";

// ── Helpers ───────────────────────────────────────────────────────────────────

function formatInvitation(inv: {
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
}): InvitationResponse {
  return {
    id: inv.id,
    groupId: inv.groupId,
    invitedByUserId: inv.invitedByUserId,
    code: inv.code,
    email: inv.email,
    status: inv.status,
    link: `${env.FRONTEND_URL}/join/${inv.code}`,
    expiresAt: inv.expiresAt.toISOString(),
    acceptedAt: inv.acceptedAt?.toISOString() ?? null,
    createdAt: inv.createdAt.toISOString(),
    updatedAt: inv.updatedAt.toISOString(),
  };
}

function generateCode(): string {
  return randomBytes(16).toString("hex");
}

async function assertAdmin(groupId: string, userId: string): Promise<void> {
  const membership = await db.groupMembership.findUnique({
    where: { groupId_userId: { groupId, userId } },
  });
  if (!membership) throw new AppError("You are not a member of this group", 403);
  if (membership.role !== MemberRole.ADMIN) {
    throw new AppError("Only group admins can manage invitations", 403);
  }
}

function assertNotExpiredOrUsed(inv: { status: InvitationStatus; expiresAt: Date }): void {
  if (inv.status === InvitationStatus.REVOKED) {
    throw new AppError("This invitation has been revoked", 400);
  }
  if (inv.status === InvitationStatus.ACCEPTED) {
    throw new AppError("This invitation has already been accepted", 400);
  }
  if (inv.status === InvitationStatus.DECLINED) {
    throw new AppError("This invitation has been declined", 400);
  }
  if (inv.expiresAt < new Date() || inv.status === InvitationStatus.EXPIRED) {
    throw new AppError("This invitation has expired", 400);
  }
}

// ── Service ───────────────────────────────────────────────────────────────────

export const invitationService = {
  async createInvitation(
    groupId: string,
    userId: string,
    body: CreateInvitationBody,
  ): Promise<InvitationResponse> {
    const group = await db.group.findUnique({ where: { id: groupId } });
    if (!group) throw new AppError("Group not found", 404);

    await assertAdmin(groupId, userId);

    const expiresInDays = body.expiresInDays ?? 7;
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + expiresInDays);

    // If targeted (email provided), prevent duplicate active invitation for same email
    if (body.email) {
      const existing = await db.invitation.findFirst({
        where: {
          groupId,
          email: body.email,
          status: InvitationStatus.PENDING,
          expiresAt: { gt: new Date() },
        },
      });
      if (existing) {
        throw new AppError("An active invitation for this email already exists", 409, [
          { field: "email", message: "Active invitation already exists for this email" },
        ]);
      }
    }

    const invitation = await db.invitation.create({
      data: {
        groupId,
        invitedByUserId: userId,
        code: generateCode(),
        email: body.email ?? null,
        expiresAt,
      },
    });

    if (body.email) {
      try {
        const targetUser = await db.user.findUnique({
          where: { email: body.email },
          select: { id: true, email: true },
        });
        if (targetUser) {
          await notificationService.notifyGroupInvitation({
            userId: targetUser.id,
            recipientEmail: targetUser.email,
            groupId: group.id,
            groupName: group.name,
            invitationCode: invitation.code,
          });
        }
      } catch {
        // Notification errors must not fail invitation creation.
      }
    }

    return formatInvitation(invitation);
  },

  async listInvitations(groupId: string, userId: string): Promise<InvitationResponse[]> {
    const group = await db.group.findUnique({ where: { id: groupId } });
    if (!group) throw new AppError("Group not found", 404);

    await assertAdmin(groupId, userId);

    // Auto-expire stale invitations before listing
    await db.invitation.updateMany({
      where: {
        groupId,
        status: InvitationStatus.PENDING,
        expiresAt: { lt: new Date() },
      },
      data: { status: InvitationStatus.EXPIRED },
    });

    const invitations = await db.invitation.findMany({
      where: { groupId },
      orderBy: { createdAt: "desc" },
    });

    return invitations.map(formatInvitation);
  },

  async validateInvitation(code: string): Promise<InvitationResponse> {
    const normalizedCode = code.trim().toLowerCase();
    const inv = await db.invitation.findUnique({ where: { code: normalizedCode } });
    if (!inv) throw new AppError("Invitation not found", 404);

    // Auto-expire if past expiry
    if (inv.expiresAt < new Date() && inv.status === InvitationStatus.PENDING) {
      await db.invitation.update({
        where: { id: inv.id },
        data: { status: InvitationStatus.EXPIRED },
      });
      throw new AppError("This invitation has expired", 400);
    }

    assertNotExpiredOrUsed(inv);

    return formatInvitation(inv);
  },

  async acceptInvitation(code: string, userId: string): Promise<InvitationResponse> {
    const normalizedCode = code.trim().toLowerCase();
    const inv = await db.invitation.findUnique({ where: { code: normalizedCode } });
    if (!inv) throw new AppError("Invitation not found", 404);

    if (inv.expiresAt < new Date() && inv.status === InvitationStatus.PENDING) {
      await db.invitation.update({
        where: { id: inv.id },
        data: { status: InvitationStatus.EXPIRED },
      });
      throw new AppError("This invitation has expired", 400);
    }

    assertNotExpiredOrUsed(inv);

    // Check user isn't already a member
    const existingMembership = await db.groupMembership.findUnique({
      where: { groupId_userId: { groupId: inv.groupId, userId } },
    });
    if (existingMembership) {
      throw new AppError("You are already a member of this group", 409);
    }

    // Fetch user info for participant record
    const user = await db.user.findUnique({ where: { id: userId } });
    if (!user) throw new AppError("User not found", 404);

    const updated = await db.$transaction(async (tx) => {
      // Create membership
      await tx.groupMembership.create({
        data: { groupId: inv.groupId, userId, role: MemberRole.MEMBER },
      });

      const resolvedGender =
        user.gender === "MALE" || user.gender === "FEMALE" ? user.gender : "UNDISCLOSED";

      // Create participant record (may already exist from bulk import — skip if so)
      const existingParticipant = await tx.participant.findUnique({
        where: { groupId_email: { groupId: inv.groupId, email: user.email } },
      });
      if (!existingParticipant) {
        await tx.participant.create({
          data: {
            groupId: inv.groupId,
            userId,
            firstName: user.firstName,
            lastName: user.lastName,
            email: user.email,
            gender: resolvedGender,
            registrationStatus: "REGISTERED",
          },
        });
      } else {
        // Link existing participant to this user account and mark registered
        await tx.participant.update({
          where: { id: existingParticipant.id },
          data: {
            userId,
            ...(resolvedGender !== "UNDISCLOSED" && { gender: resolvedGender }),
            ...(existingParticipant.registrationStatus === "PENDING" && {
              registrationStatus: "REGISTERED",
            }),
          },
        });
      }

      return tx.invitation.update({
        where: { id: inv.id },
        data: { status: InvitationStatus.ACCEPTED, acceptedAt: new Date() },
      });
    });

    try {
      const group = await db.group.findUnique({
        where: { id: inv.groupId },
        select: { name: true },
      });
      await notificationService.createNotification({
        userId,
        groupId: inv.groupId,
        type: "GROUP_JOINED",
        title: `Joined ${group?.name ?? "Secret Santa group"}`,
        message: `You successfully joined "${group?.name ?? "your Secret Santa group"}".`,
        actionUrl: `/groups/${inv.groupId}`,
      });
    } catch {
      // Notification errors must not fail invitation acceptance.
    }

    return formatInvitation(updated);
  },

  async declineInvitation(code: string, _userId: string): Promise<InvitationResponse> {
    const normalizedCode = code.trim().toLowerCase();
    const inv = await db.invitation.findUnique({ where: { code: normalizedCode } });
    if (!inv) throw new AppError("Invitation not found", 404);

    if (inv.expiresAt < new Date() && inv.status === InvitationStatus.PENDING) {
      await db.invitation.update({
        where: { id: inv.id },
        data: { status: InvitationStatus.EXPIRED },
      });
      throw new AppError("This invitation has expired", 400);
    }

    assertNotExpiredOrUsed(inv);

    const updated = await db.invitation.update({
      where: { id: inv.id },
      data: { status: InvitationStatus.DECLINED },
    });

    return formatInvitation(updated);
  },

  async revokeInvitation(
    groupId: string,
    invitationId: string,
    userId: string,
  ): Promise<InvitationResponse> {
    const group = await db.group.findUnique({ where: { id: groupId } });
    if (!group) throw new AppError("Group not found", 404);

    await assertAdmin(groupId, userId);

    const inv = await db.invitation.findUnique({ where: { id: invitationId } });
    if (!inv || inv.groupId !== groupId) throw new AppError("Invitation not found", 404);

    if (inv.status !== InvitationStatus.PENDING) {
      throw new AppError("Only pending invitations can be revoked", 400);
    }

    const updated = await db.invitation.update({
      where: { id: invitationId },
      data: { status: InvitationStatus.REVOKED },
    });

    return formatInvitation(updated);
  },
};
