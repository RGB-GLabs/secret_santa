/**
 * Phase 3 — Groups API service.
 * Wraps the Express backend `/api/v1/groups` endpoints.
 * Falls back to the mock service when VITE_USE_MOCK_SERVICES=true,
 * when no access token is present, or when the groupId is not a backend UUID.
 */

import { apiClient, getAccessToken, USE_MOCK_SERVICES } from "@/services/api/apiClient";
import type { Group, CreateGroupInput, UpdateGroupInput } from "@/types";

// ── UUID guard (same pattern as drawService.ts) ───────────────────────────────

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isBackendGroupId(groupId: string): boolean {
  return UUID_REGEX.test(groupId);
}

export function canUseGroupBackend(groupId?: string): boolean {
  if (USE_MOCK_SERVICES || !getAccessToken()) return false;
  return groupId === undefined || isBackendGroupId(groupId);
}

// ── Backend response → client Group shape ─────────────────────────────────────

interface BackendGroup {
  id: string;
  name: string;
  description: string | null;
  status: string;
  visibility: string;
  budget: string | null;
  participationFee: string | null;
  paymentProvider?: string | null;
  currency: string;
  registrationDeadline: string | null;
  drawDate: string | null;
  revealDate: string | null;
  createdById: string;
  createdAt: string;
  updatedAt: string;
  memberCount?: number;
  participantCount?: number;
  myRole?: string;
}

function mapStatusToClient(backendStatus: string): Group["status"] {
  const map: Record<string, Group["status"]> = {
    DRAFT: "draft",
    ACTIVE: "registration_open",
    LOCKED: "registration_closed",
    COMPLETED: "draw_completed",
    ARCHIVED: "exchange_completed",
  };
  return map[backendStatus] ?? "draft";
}

function mapVisibilityToClient(v: string): Group["visibility"] {
  return v === "PUBLIC" ? "public" : "invitation_only";
}

function toClientGroup(bg: BackendGroup): Group {
  return {
    id: bg.id,
    name: bg.name,
    description: bg.description ?? "",
    avatar: "🎁",
    budgetMin: bg.budget ? Math.floor(Number(bg.budget) * 0.8) : 0,
    budgetMax: bg.budget ? Number(bg.budget) : 0,
    currency: "ETB",
    registrationDeadline:
      bg.registrationDeadline ?? new Date(Date.now() + 7 * 86400000).toISOString(),
    drawDate: bg.drawDate ?? new Date(Date.now() + 14 * 86400000).toISOString(),
    exchangeDate: bg.revealDate ?? new Date(Date.now() + 21 * 86400000).toISOString(),
    paymentRequired: bg.participationFee ? Number(bg.participationFee) > 0 : false,
    participationFee: bg.participationFee ? Number(bg.participationFee) : 0,
    paymentProvider:
      bg.participationFee && Number(bg.participationFee) > 0
        ? bg.paymentProvider === "cbe"
          ? "cbe"
          : "telebirr"
        : null,
    visibility: mapVisibilityToClient(bg.visibility),
    ownerId: bg.createdById,
    status: mapStatusToClient(bg.status),
    invitationCode: bg.id.slice(0, 8).toUpperCase(),
    createdAt: bg.createdAt,
    updatedAt: bg.updatedAt,
  };
}

// ── API functions ─────────────────────────────────────────────────────────────

export interface UpcomingEvent {
  groupId: string;
  groupName: string;
  avatar: string;
  label: string;
  date: string;
}

/** Pure helper computing upcoming milestones from loaded groups. */
export function getUpcomingEventsFromGroups(groups: Group[], limit = 6): UpcomingEvent[] {
  const now = Date.now();
  const events: UpcomingEvent[] = [];
  for (const group of groups) {
    if (group.status === "exchange_completed") continue;
    const milestones: [string, keyof Group][] = [
      ["Registration closes", "registrationDeadline"],
      ["Draw", "drawDate"],
      ["Gift exchange", "exchangeDate"],
    ];
    for (const [label, key] of milestones) {
      const date = group[key] as string;
      if (new Date(date).getTime() > now) {
        events.push({
          groupId: group.id,
          groupName: group.name,
          avatar: group.avatar,
          label,
          date,
        });
      }
    }
  }
  return events
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
    .slice(0, limit);
}

export async function getGroups(): Promise<Group[]> {
  const data = await apiClient.requestData<{ groups: BackendGroup[] }>("/groups");
  return data.groups.map(toClientGroup);
}

export async function getGroupById(groupId: string): Promise<Group | null> {
  try {
    const data = await apiClient.requestData<BackendGroup>(`/groups/${groupId}`);
    return toClientGroup(data);
  } catch {
    return null;
  }
}

export async function createGroup(input: CreateGroupInput): Promise<Group> {
  const body = {
    name: input.name,
    description: input.description || undefined,
    visibility: input.visibility === "public" ? "PUBLIC" : "PRIVATE",
    budget: input.budgetMax || undefined,
    participationFee: input.participationFee || undefined,
    paymentProvider: input.paymentRequired
      ? input.paymentProvider === "cbe"
        ? "cbe"
        : "telebirr"
      : undefined,
    currency: "ETB",
    registrationDeadline: input.registrationDeadline,
    drawDate: input.drawDate,
    revealDate: input.exchangeDate,
  };
  const data = await apiClient.requestData<BackendGroup>("/groups", {
    method: "POST",
    body,
  });
  const created = toClientGroup(data);
  if (input.status && input.status !== "draft" && created.status !== input.status) {
    return updateGroup(created.id, { status: input.status });
  }
  return created;
}

export async function updateGroup(groupId: string, input: UpdateGroupInput): Promise<Group> {
  const body: Record<string, unknown> = {};
  if (input.name !== undefined) body.name = input.name;
  if (input.description !== undefined) body.description = input.description;
  if (input.budgetMax !== undefined) body.budget = input.budgetMax;
  if (input.participationFee !== undefined) body.participationFee = input.participationFee;
  if (input.paymentProvider !== undefined) {
    body.paymentProvider =
      input.paymentProvider === "cbe" ? "cbe" : input.paymentProvider === null ? null : "telebirr";
  }
  if (input.registrationDeadline !== undefined)
    body.registrationDeadline = input.registrationDeadline;
  if (input.drawDate !== undefined) body.drawDate = input.drawDate;
  if (input.exchangeDate !== undefined) body.revealDate = input.exchangeDate;
  if (input.visibility !== undefined) {
    body.visibility = input.visibility === "public" ? "PUBLIC" : "PRIVATE";
  }
  if (input.status !== undefined) {
    const statusMap: Record<Group["status"], string> = {
      draft: "DRAFT",
      registration_open: "ACTIVE",
      registration_closed: "LOCKED",
      draw_completed: "COMPLETED",
      exchange_completed: "ARCHIVED",
    };
    body.status = statusMap[input.status];
  }

  const data = await apiClient.requestData<BackendGroup>(`/groups/${groupId}`, {
    method: "PATCH",
    body,
  });
  return toClientGroup(data);
}

export async function deleteGroup(groupId: string): Promise<void> {
  await apiClient.requestData<null>(`/groups/${groupId}`, { method: "DELETE" });
}

export async function updateGroupSettings(
  groupId: string,
  input: UpdateGroupInput
): Promise<Group> {
  const body: Record<string, unknown> = {};
  if (input.budgetMax !== undefined) body.budget = input.budgetMax;
  if (input.participationFee !== undefined) body.participationFee = input.participationFee;
  if (input.paymentProvider !== undefined) {
    body.paymentProvider =
      input.paymentProvider === "cbe" ? "cbe" : input.paymentProvider === null ? null : "telebirr";
  }
  if (input.registrationDeadline !== undefined)
    body.registrationDeadline = input.registrationDeadline;
  if (input.visibility !== undefined) {
    body.visibility = input.visibility === "public" ? "PUBLIC" : "PRIVATE";
  }

  const data = await apiClient.requestData<BackendGroup>(`/groups/${groupId}/settings`, {
    method: "PATCH",
    body,
  });
  return toClientGroup(data);
}
