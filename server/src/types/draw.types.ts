import type { DrawStatus, Gender } from "../generated/prisma/client.js";

export type GroupStatusValue =
  "draft" | "registration_open" | "registration_closed" | "draw_completed" | "exchange_completed";

export type RegistrationStatusValue = "admin" | "registered" | "pending" | "left";

export type PaymentStatusValue = "not_required" | "pending" | "paid" | "waived";

export interface MatchingPolicy {
  noSelfAssignment: true;
  oneToOne: true;
  maximizeCrossGender: boolean;
  allowSameGenderFallback: boolean;
  requirePaidIfEnabled: boolean;
}

export const DEFAULT_MATCHING_POLICY: MatchingPolicy = {
  noSelfAssignment: true,
  oneToOne: true,
  maximizeCrossGender: true,
  allowSameGenderFallback: true,
  requirePaidIfEnabled: true,
};

export interface DrawParticipant {
  id: string;
  groupId: string;
  fullName: string;
  participantId: string;
  gender: Gender;
  role: "admin" | "participant";
  userId: string | null;
  registrationStatus: RegistrationStatusValue;
  paymentStatus: PaymentStatusValue;
}

export interface DrawGroupContext {
  id: string;
  name: string;
  avatar: string;
  ownerId: string;
  adminUserIds: string[];
  memberUserIds: string[];
  status: GroupStatusValue;
  paymentRequired: boolean;
  exchangeDate: Date;
  drawDate: Date | null;
  revealAt: Date | null;
  participants: DrawParticipant[];
}

export interface DrawGroupSummary {
  id: string;
  name: string;
  avatar: string;
  status: GroupStatusValue;
  exchangeDate: Date;
}

export interface DrawWarning {
  code:
    | "already_drawn"
    | "group_in_draft"
    | "draw_date_not_reached"
    | "insufficient_participants"
    | "recommended_minimum"
    | "pending_registrations"
    | "pending_payments"
    | "incomplete_info"
    | "registration_open";
  severity: "blocker" | "warning";
  message: string;
}

export interface DrawReadiness {
  totalRegistered: number;
  eligibleCount: number;
  pendingRegistrationCount: number;
  pendingPaymentCount: number;
  incompleteInfoCount: number;
  genderDistribution: Record<Gender, number>;
  ready: boolean;
  warnings: DrawWarning[];
}

export interface DrawRunView {
  id: string;
  groupId: string;
  executedByUserId: string;
  status: DrawStatus;
  participantCount: number;
  crossGenderMatches: number;
  sameGenderMatches: number;
  policy: MatchingPolicy;
  revealAt: Date | null;
  executedAt: Date;
}

export interface MyAssignmentView {
  id: string;
  groupId: string;
  drawId: string;
  isRevealed: boolean;
  revealedAt: Date | null;
  revealAvailableAt: Date | null;
  recipientParticipantId: string | null;
  recipientName: string | null;
  recipientGender: Gender | null;
}

export interface DrawHistoryEntry {
  drawId: string;
  groupId: string;
  groupName: string;
  groupAvatar: string;
  groupStatus: GroupStatusValue;
  executedAt: Date;
  exchangeDate: Date;
  participantCount: number;
  crossGenderMatches: number;
  sameGenderMatches: number;
}

export interface ExecuteDrawOptions {
  maximizeCrossGender?: boolean;
  allowSameGenderFallback?: boolean;
  requirePaidIfEnabled?: boolean;
  revealAt?: Date | null;
}
