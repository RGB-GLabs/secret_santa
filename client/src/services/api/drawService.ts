import {
  apiClient,
  getAccessToken,
  USE_MOCK_SERVICES,
} from "@/services/api/apiClient";
import * as mockAssignmentService from "@/services/mock/assignmentService";
import type {
  DrawHistoryEntry,
  DrawReadiness,
  DrawRun,
  Group,
  MatchingPolicy,
  Participant,
  User,
} from "@/types";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isBackendGroupId(groupId: string): boolean {
  return UUID_REGEX.test(groupId);
}

export function canUseDrawBackend(groupId?: string): boolean {
  if (USE_MOCK_SERVICES || !getAccessToken()) {
    return false;
  }
  return groupId === undefined || isBackendGroupId(groupId);
}

export async function getDrawReadiness(
  group: Group,
  participants: Participant[],
  policy?: MatchingPolicy
): Promise<DrawReadiness> {
  if (!canUseDrawBackend(group.id)) {
    return mockAssignmentService.getDrawReadiness(group, participants, policy);
  }

  const params = new URLSearchParams();
  if (policy?.maximizeCrossGender !== undefined) {
    params.set("maximizeCrossGender", String(policy.maximizeCrossGender));
  }
  if (policy?.allowSameGenderFallback !== undefined) {
    params.set(
      "allowSameGenderFallback",
      String(policy.allowSameGenderFallback)
    );
  }
  if (policy?.requirePaidIfEnabled !== undefined) {
    params.set("requirePaidIfEnabled", String(policy.requirePaidIfEnabled));
  }

  const query = params.toString();
  const data = await apiClient.requestData<{ readiness: DrawReadiness }>(
    `/draws/groups/${group.id}/readiness${query ? `?${query}` : ""}`
  );
  return data.readiness;
}

export async function executeDraw(
  actor: User,
  group: Group | { id: string },
  participants: Participant[],
  policy?: MatchingPolicy,
  revealAt?: string | null
): Promise<{
  draw: DrawRun;
  participantCount: number;
  crossGenderMatches: number;
  sameGenderMatches: number;
}> {
  if (!canUseDrawBackend(group.id)) {
    return mockAssignmentService.executeDraw(
      actor,
      group as Group,
      participants,
      policy
    );
  }

  const body: Record<string, unknown> = {};
  if (policy?.maximizeCrossGender !== undefined) {
    body.maximizeCrossGender = policy.maximizeCrossGender;
  }
  if (policy?.allowSameGenderFallback !== undefined) {
    body.allowSameGenderFallback = policy.allowSameGenderFallback;
  }
  if (policy?.requirePaidIfEnabled !== undefined) {
    body.requirePaidIfEnabled = policy.requirePaidIfEnabled;
  }
  if (revealAt !== undefined && revealAt !== null) {
    body.revealAt = revealAt;
  }

  const data = await apiClient.requestData<{ draw: DrawRun }>(
    `/draws/groups/${group.id}`,
    {
      method: "POST",
      body,
    }
  );

  return {
    draw: data.draw,
    participantCount: data.draw.participantCount,
    crossGenderMatches: data.draw.crossGenderMatches,
    sameGenderMatches: data.draw.sameGenderMatches,
  };
}

export async function getDrawForGroup(groupId: string): Promise<DrawRun | null> {
  if (!canUseDrawBackend(groupId)) {
    return mockAssignmentService.getDrawForGroup(groupId);
  }

  const data = await apiClient.requestData<{ draw: DrawRun | null }>(
    `/draws/groups/${groupId}`
  );
  return data.draw;
}

export async function getDrawHistoryForUser(
  user: User
): Promise<DrawHistoryEntry[]> {
  if (!canUseDrawBackend()) {
    return mockAssignmentService.getDrawHistoryForUser(user);
  }

  const data = await apiClient.requestData<{ history: DrawHistoryEntry[] }>(
    "/draws/history"
  );
  return data.history;
}
