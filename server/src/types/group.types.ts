import type {
  GroupStatus,
  GroupVisibility,
  InvitationStatus,
  MemberRole,
} from "../generated/prisma/enums.js";

// ── Group ────────────────────────────────────────────────────────────────────

export interface GroupResponse {
  id: string;
  name: string;
  description: string | null;
  status: GroupStatus;
  visibility: GroupVisibility;
  avatar: string;
  budget: string | null;
  currency: string;
  registrationDeadline: string | null;
  drawDate: string | null;
  revealDate: string | null;
  createdById: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
  memberCount?: number;
  participantCount?: number;
  myRole?: MemberRole;
}

export interface CreateGroupBody {
  name: string;
  description?: string;
  visibility?: GroupVisibility;
  avatar?: string;
  budget?: number;
  currency?: string;
  registrationDeadline?: string;
  drawDate?: string;
  revealDate?: string;
}

export interface UpdateGroupBody {
  name?: string;
  description?: string;
  status?: GroupStatus;
  visibility?: GroupVisibility;
  avatar?: string;
  budget?: number;
  currency?: string;
  registrationDeadline?: string;
  drawDate?: string;
  revealDate?: string;
}

// ── Participant ───────────────────────────────────────────────────────────────

export interface ParticipantResponse {
  id: string;
  groupId: string;
  userId: string | null;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
  gender: string;
  registrationStatus: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateParticipantBody {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  gender: string;
}

export interface UpdateParticipantBody {
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  gender?: string;
  registrationStatus?: string;
}

export interface ParticipantListQuery {
  search?: string;
  registrationStatus?: string;
  gender?: string;
  sortBy?: "firstName" | "lastName" | "email" | "createdAt";
  order?: "asc" | "desc";
  page?: number;
  limit?: number;
}

// ── Invitation ────────────────────────────────────────────────────────────────

export interface InvitationResponse {
  id: string;
  groupId: string;
  invitedByUserId: string;
  code: string;
  email: string | null;
  status: InvitationStatus;
  link: string;
  expiresAt: string;
  acceptedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateInvitationBody {
  email?: string;
  expiresInDays?: number;
}
