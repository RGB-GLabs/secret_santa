/**
 * Phase 3 — Invitations API service.
 * Wraps `/api/v1/groups/:groupId/invitations` and
 * `/api/v1/invitations/:code` endpoints.
 */

import { apiClient, getAccessToken, USE_MOCK_SERVICES } from "@/services/api/apiClient";
import { getGroupById, isBackendGroupId } from "@/services/api/groupService";
import type { Group, Invitation, CreateInvitationInput, InvitationValidation } from "@/types";

export function invitationLink(code: string): string {
  const origin =
    typeof window !== "undefined" ? window.location.origin : "http://localhost:5173";
  return `${origin}/join/${code}`;
}

// ── Guard ─────────────────────────────────────────────────────────────────────

export function canUseInvitationBackend(groupId?: string): boolean {
  if (USE_MOCK_SERVICES || !getAccessToken()) return false;
  return groupId === undefined || isBackendGroupId(groupId);
}

// ── Backend ↔ client mapping ──────────────────────────────────────────────────

interface BackendInvitation {
  id: string;
  groupId: string;
  invitedByUserId: string;
  code: string;
  email: string | null;
  status: string;
  link: string;
  expiresAt: string;
  acceptedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

function mapStatusToClient(s: string): Invitation["status"] {
  const m: Record<string, Invitation["status"]> = {
    PENDING: "pending",
    ACCEPTED: "accepted",
    DECLINED: "declined",
    REVOKED: "revoked",
    EXPIRED: "expired",
  };
  return m[s] ?? "pending";
}

function toClientInvitation(bi: BackendInvitation): Invitation {
  return {
    id: bi.id,
    groupId: bi.groupId,
    code: bi.code,
    inviteeName: bi.email ? bi.email.split("@")[0] ?? "Invitee" : "Open Link",
    inviteeEmail: bi.email ?? "",
    status: mapStatusToClient(bi.status),
    invitedAt: bi.createdAt,
    acceptedAt: bi.acceptedAt,
    expiresAt: bi.expiresAt,
    revokedAt: null,
  };
}

// ── API functions ─────────────────────────────────────────────────────────────

export async function getInvitations(groupId: string): Promise<Invitation[]> {
  const data = await apiClient.requestData<{ invitations: BackendInvitation[] }>(
    `/groups/${groupId}/invitations`
  );
  return data.invitations.map(toClientInvitation);
}

export async function createInvitation(
  groupId: string,
  input: CreateInvitationInput
): Promise<Invitation> {
  const body: Record<string, unknown> = {};
  if (input.inviteeEmail) body.email = input.inviteeEmail;

  const data = await apiClient.requestData<BackendInvitation>(
    `/groups/${groupId}/invitations`,
    { method: "POST", body }
  );
  return toClientInvitation(data);
}

export async function revokeInvitation(
  groupId: string,
  invitationId: string
): Promise<void> {
  await apiClient.requestData<BackendInvitation>(
    `/groups/${groupId}/invitations/${invitationId}`,
    { method: "DELETE" }
  );
}

export async function validateInvitation(
  code: string
): Promise<InvitationValidation & { group?: Group | null; invitation?: Invitation | null }> {
  try {
    const data = await apiClient.requestData<BackendInvitation>(
      `/invitations/${code}`,
      { skipAuthRefresh: true }
    );
    const group = await getGroupById(data.groupId).catch(() => null);
    return {
      valid: true,
      groupName: group?.name ?? "Secret Santa Group",
      group,
      invitation: toClientInvitation(data),
    };
  } catch (err: unknown) {
    const status = (err as { status?: number }).status;
    if (status === 404) return { valid: false, reason: "not_found" };
    if (status === 400) return { valid: false, reason: "expired" };
    return { valid: false, reason: "not_found" };
  }
}

export async function acceptInvitation(code: string): Promise<Invitation> {
  const data = await apiClient.requestData<BackendInvitation>(
    `/invitations/${code}/accept`,
    { method: "POST" }
  );
  return toClientInvitation(data);
}

export async function declineInvitation(code: string): Promise<Invitation> {
  const data = await apiClient.requestData<BackendInvitation>(
    `/invitations/${code}/decline`,
    { method: "POST" }
  );
  return toClientInvitation(data);
}
