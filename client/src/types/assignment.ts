import type { Gender } from "./participant";
import type { GroupStatus } from "./group";

export interface MatchingPolicy {
  noSelfAssignment: true;
  oneToOne: true;
  maximizeCrossGender: boolean;
  allowSameGenderFallback: boolean;
}

export const DEFAULT_MATCHING_POLICY: MatchingPolicy = {
  noSelfAssignment: true,
  oneToOne: true,
  maximizeCrossGender: true,
  allowSameGenderFallback: true,
};

export interface Assignment {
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
  revealedAt: string | null;
  createdAt: string;
}

/**
 * Privacy-safe projection returned to an individual participant.
 * Never includes other participants' pairings or giver identity.
 */
export interface MyAssignmentView {
  id: string;
  groupId: string;
  drawId: string;
  recipientParticipantId: string | null;
  recipientName: string | null;
  recipientGender: Gender | null;
  isRevealed: boolean;
  revealedAt: string | null;
  revealAvailableAt?: string | null;
}

export interface OrganizerAssignmentEntry {
  id: string;
  giverParticipantId: string;
  giverName: string;
  giverGender: Gender;
  recipientParticipantId: string;
  recipientName: string;
  recipientGender: Gender;
  isCrossGender: boolean;
  isRevealed: boolean;
  revealedAt: string | null;
}

export interface DrawRun {
  id: string;
  groupId: string;
  executedByUserId: string;
  executedByName?: string;
  status?: string;
  participantCount: number;
  crossGenderMatches: number;
  sameGenderMatches: number;
  policy: MatchingPolicy;
  revealAt?: string | null;
  executedAt: string;
}

export interface ExecuteDrawInput extends Partial<MatchingPolicy> {
  revealAt?: string | null;
}

export interface DrawHistoryEntry {
  drawId: string;
  groupId: string;
  groupName: string;
  groupAvatar: string;
  groupStatus: GroupStatus;
  executedAt: string;
  exchangeDate: string;
  participantCount: number;
  crossGenderMatches: number;
  sameGenderMatches: number;
}

export interface DrawWarning {
  code:
    | "insufficient_participants"
    | "recommended_minimum"
    | "incomplete_info"
    | "pending_registrations"
    | "group_in_draft"
    | "draw_date_not_reached"
    | "registration_open"
    | "already_drawn";
  severity: "blocker" | "warning";
  message: string;
}

export interface DrawReadiness {
  totalRegistered: number;
  eligibleCount: number;
  pendingRegistrationCount?: number;
  incompleteInfoCount: number;
  genderDistribution: Record<Gender, number>;
  ready: boolean;
  warnings: DrawWarning[];
}
