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
  budget: string | null;
  participationFee: string | null;
  paymentProvider: "telebirr" | "cbe" | null;
  currency: string;
  registrationDeadline: string | null;
  drawDate: string | null;
  revealDate: string | null;
  createdById: string;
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
  budget?: number;
  participationFee?: number;
  paymentProvider?: "telebirr" | "cbe" | null;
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
  budget?: number;
  participationFee?: number;
  paymentProvider?: "telebirr" | "cbe" | null;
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
  email: string;
  phone: string | null;
  gender: string;
  registrationStatus: string;
  paymentStatus: string;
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
  paymentStatus?: string;
}

export interface ParticipantListQuery {
  search?: string;
  registrationStatus?: string;
  paymentStatus?: string;
  gender?: string;
  sortBy?: "firstName" | "lastName" | "email" | "createdAt";
  order?: "asc" | "desc";
  page?: number;
  limit?: number;
}

// ── Bulk Import ───────────────────────────────────────────────────────────────

export interface ImportRow {
  rowIndex: number;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  gender?: string;
}

export interface ImportRowError {
  rowIndex: number;
  field: string;
  message: string;
}

export interface ImportPreviewResponse {
  valid: ImportRow[];
  duplicatesInFile: ImportRow[];
  duplicatesInGroup: ImportRow[];
  errors: ImportRowError[];
  totalRows: number;
}

export interface ImportConfirmResponse {
  imported: number;
  skipped: number;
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
