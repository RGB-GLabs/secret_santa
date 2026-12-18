/**
 * Phase 3 — Participants & Bulk Import API service.
 * Wraps `/api/v1/groups/:groupId/participants` and
 * `/api/v1/groups/:groupId/import/*` endpoints.
 */

import { apiClient, getAccessToken, USE_MOCK_SERVICES } from "@/services/api/apiClient";
import { isBackendGroupId } from "@/services/api/groupService";
import type { Participant, AddParticipantInput, UpdateParticipantInput } from "@/types";

// ── Guard ─────────────────────────────────────────────────────────────────────

export function canUseParticipantBackend(groupId: string): boolean {
  if (USE_MOCK_SERVICES || !getAccessToken()) return false;
  return isBackendGroupId(groupId);
}

// ── Backend ↔ client mapping ──────────────────────────────────────────────────

interface BackendParticipant {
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

function mapRegStatus(s: string): Participant["registrationStatus"] {
  const m: Record<string, Participant["registrationStatus"]> = {
    PENDING: "pending",
    REGISTERED: "registered",
    CONFIRMED: "registered",
    WITHDRAWN: "left",
  };
  return m[s] ?? "pending";
}

function mapPayStatus(s: string): Participant["paymentStatus"] {
  const m: Record<string, Participant["paymentStatus"]> = {
    UNPAID: "pending",
    PENDING: "pending",
    PAID: "paid",
    REJECTED: "pending",
  };
  return m[s] ?? "pending";
}

function mapGender(s: string): Participant["gender"] {
  const m: Record<string, Participant["gender"]> = {
    MALE: "male",
    FEMALE: "female",
    NON_BINARY: "non_binary",
    UNDISCLOSED: "undisclosed",
    OTHER: "other",
  };
  return m[s] ?? "undisclosed";
}

function toClientParticipant(bp: BackendParticipant): Participant {
  return {
    id: bp.id,
    groupId: bp.groupId,
    fullName: `${bp.firstName} ${bp.lastName}`.trim(),
    participantId: bp.id.slice(0, 8).toUpperCase(),
    gender: mapGender(bp.gender),
    email: bp.email,
    phone: bp.phone,
    role: "participant",
    userId: bp.userId,
    registrationStatus: mapRegStatus(bp.registrationStatus),
    paymentStatus: mapPayStatus(bp.paymentStatus),
    joinedAt: bp.createdAt,
  };
}

function mapGenderToBackend(g: Participant["gender"] | undefined): string {
  const m: Record<string, string> = {
    male: "MALE",
    female: "FEMALE",
    non_binary: "NON_BINARY",
    undisclosed: "UNDISCLOSED",
    other: "UNDISCLOSED",
  };
  return g ? (m[g] ?? "UNDISCLOSED") : "UNDISCLOSED";
}

// ── API functions ─────────────────────────────────────────────────────────────

export interface ParticipantListQuery {
  search?: string;
  registrationStatus?: string;
  paymentStatus?: string;
  gender?: string;
  sortBy?: string;
  order?: "asc" | "desc";
  page?: number;
  limit?: number;
}

export async function getParticipants(
  groupId: string,
  query?: ParticipantListQuery
): Promise<Participant[]> {
  const params = new URLSearchParams();
  if (query?.search) params.set("search", query.search);
  if (query?.registrationStatus) params.set("registrationStatus", query.registrationStatus);
  if (query?.paymentStatus) params.set("paymentStatus", query.paymentStatus);
  if (query?.gender) params.set("gender", query.gender);
  if (query?.sortBy) params.set("sortBy", query.sortBy);
  if (query?.order) params.set("order", query.order);
  if (query?.page) params.set("page", String(query.page));
  if (query?.limit) params.set("limit", String(query.limit));

  const qs = params.toString();
  const data = await apiClient.requestData<{
    participants: BackendParticipant[];
    total: number;
  }>(`/groups/${groupId}/participants${qs ? `?${qs}` : ""}`);
  return data.participants.map(toClientParticipant);
}

export async function addParticipant(
  groupId: string,
  input: AddParticipantInput
): Promise<Participant> {
  // Split fullName into firstName / lastName for the backend
  const parts = input.fullName.trim().split(/\s+/);
  const firstName = parts[0] ?? input.fullName;
  const lastName = parts.slice(1).join(" ") || firstName;

  const body = {
    firstName,
    lastName,
    email: input.email ?? `${input.participantId.toLowerCase()}@placeholder.local`,
    phone: input.phone ?? undefined,
    gender: mapGenderToBackend(input.gender),
  };

  const data = await apiClient.requestData<BackendParticipant>(
    `/groups/${groupId}/participants`,
    { method: "POST", body }
  );
  return toClientParticipant(data);
}

export async function updateParticipant(
  groupId: string,
  participantId: string,
  input: UpdateParticipantInput
): Promise<Participant> {
  const body: Record<string, unknown> = {};
  if (input.fullName !== undefined) {
    const parts = input.fullName.trim().split(/\s+/);
    body.firstName = parts[0] ?? input.fullName.trim();
    body.lastName = parts.slice(1).join(" ") || body.firstName;
  }
  if (input.gender !== undefined) body.gender = mapGenderToBackend(input.gender);
  if (input.email !== undefined) body.email = input.email;
  if (input.phone !== undefined) body.phone = input.phone;
  if (input.registrationStatus !== undefined) {
    const m: Record<string, string> = {
      pending: "PENDING",
      registered: "REGISTERED",
      left: "WITHDRAWN",
      admin: "CONFIRMED",
    };
    body.registrationStatus = m[input.registrationStatus] ?? "PENDING";
  }
  if (input.paymentStatus !== undefined) {
    const m: Record<string, string> = {
      pending: "PENDING",
      paid: "PAID",
      not_required: "UNPAID",
      waived: "UNPAID",
    };
    body.paymentStatus = m[input.paymentStatus] ?? "UNPAID";
  }

  const data = await apiClient.requestData<BackendParticipant>(
    `/groups/${groupId}/participants/${participantId}`,
    { method: "PATCH", body }
  );
  return toClientParticipant(data);
}

export async function removeParticipant(
  groupId: string,
  participantId: string
): Promise<void> {
  await apiClient.requestData<null>(
    `/groups/${groupId}/participants/${participantId}`,
    { method: "DELETE" }
  );
}

// ── Bulk import ───────────────────────────────────────────────────────────────

export interface BackendImportRow {
  rowIndex: number;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  gender?: string;
}

export interface ImportPreviewResponse {
  valid: BackendImportRow[];
  duplicatesInFile: BackendImportRow[];
  duplicatesInGroup: BackendImportRow[];
  errors: Array<{ rowIndex: number; field: string; message: string }>;
  totalRows: number;
}

export interface ImportConfirmResponse {
  imported: number;
  skipped: number;
}

export async function importPreview(
  groupId: string,
  file: File
): Promise<ImportPreviewResponse> {
  const form = new FormData();
  form.append("file", file);
  const data = await apiClient.requestData<ImportPreviewResponse>(
    `/groups/${groupId}/import/preview`,
    { method: "POST", body: form }
  );
  return data;
}

export async function importConfirm(
  groupId: string,
  rows: ImportPreviewResponse["valid"]
): Promise<ImportConfirmResponse> {
  const data = await apiClient.requestData<ImportConfirmResponse>(
    `/groups/${groupId}/import/confirm`,
    { method: "POST", body: { rows } }
  );
  return data;
}
