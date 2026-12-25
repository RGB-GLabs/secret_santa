import { apiClient } from "@/services/api/apiClient";
import { canUseDrawBackend } from "@/services/api/drawService";
import * as mockAssignmentService from "@/services/mock/assignmentService";
import type { MyAssignmentView, OrganizerAssignmentEntry, User } from "@/types";

export async function getMyAssignment(
  user: User,
  groupId: string
): Promise<MyAssignmentView | null> {
  if (!canUseDrawBackend(groupId)) {
    return mockAssignmentService.getMyAssignment(user, groupId);
  }

  const data = await apiClient.requestData<{
    assignment: MyAssignmentView | null;
  }>(`/draws/groups/${groupId}/my-assignment`);
  return data.assignment;
}

export async function getMyAssignments(
  user: User
): Promise<MyAssignmentView[]> {
  if (!canUseDrawBackend()) {
    return mockAssignmentService.getMyAssignments(user);
  }

  const data = await apiClient.requestData<{
    assignments: MyAssignmentView[];
  }>("/draws/my-assignments");
  return data.assignments;
}

export async function revealMyAssignment(
  user: User,
  groupId: string
): Promise<MyAssignmentView | null> {
  if (!canUseDrawBackend(groupId)) {
    return mockAssignmentService.revealMyAssignment(user, groupId);
  }

  const data = await apiClient.requestData<{ assignment: MyAssignmentView }>(
    `/draws/groups/${groupId}/my-assignment/reveal`,
    {
      method: "POST",
    }
  );
  return data.assignment;
}

export async function getOrganizerAssignments(
  user: User,
  groupId: string
): Promise<OrganizerAssignmentEntry[]> {
  if (!canUseDrawBackend(groupId)) {
    return mockAssignmentService.getOrganizerAssignments(user, groupId);
  }

  const data = await apiClient.requestData<{
    assignments: OrganizerAssignmentEntry[];
  }>(`/draws/groups/${groupId}/assignments`);
  return data.assignments;
}
