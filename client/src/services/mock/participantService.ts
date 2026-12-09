import type {
  AddParticipantInput,
  Group,
  Participant,
  UpdateParticipantInput,
  User,
} from "@/types";
import { GENDER_LABELS } from "@/types/participant";
import { getGroupById, logActivity } from "./groupService";
import {
  generateId,
  seedIfEmpty,
  writeCollection,
} from "./persistence";
import { SEED_PARTICIPANTS } from "./seed";

const PARTICIPANTS_KEY = "participants";

export class ParticipantError extends Error {
  constructor(
    public code:
      | "not_found"
      | "duplicate_id"
      | "forbidden"
      | "admin_protected"
      | "invalid_input",
    message: string
  ) {
    super(message);
  }
}

function load(): Participant[] {
  return seedIfEmpty(PARTICIPANTS_KEY, () => SEED_PARTICIPANTS);
}

function save(participants: Participant[]): void {
  writeCollection(PARTICIPANTS_KEY, participants);
}

/** Only the group administrator may manage participants. */
export function assertManager(user: User, group: Group): void {
  if (group.ownerId !== user.id) {
    throw new ParticipantError(
      "forbidden",
      "Only the group administrator can manage participants."
    );
  }
}

export function getParticipants(groupId: string): Participant[] {
  return load()
    .filter((p) => p.groupId === groupId && p.registrationStatus !== "left")
    .sort((a, b) => new Date(a.joinedAt).getTime() - new Date(b.joinedAt).getTime());
}

export function getParticipantById(participantRowId: string): Participant | null {
  return load().find((p) => p.id === participantRowId) ?? null;
}

export function findByParticipantId(
  groupId: string,
  participantId: string
): Participant | null {
  const normalized = participantId.trim().toUpperCase();
  return (
    load().find(
      (p) =>
        p.groupId === groupId &&
        p.registrationStatus !== "left" &&
        p.participantId.toUpperCase() === normalized
    ) ?? null
  );
}

export function isMember(userId: string, groupId: string): boolean {
  return load().some(
    (p) =>
      p.groupId === groupId && p.userId === userId && p.registrationStatus !== "left"
  );
}

export interface AddOptions {
  /** Skip duplicate errors and return existing row instead (used by joins). */
  skipIfExists?: boolean;
}

export function addParticipant(
  actor: User,
  group: Group,
  input: AddParticipantInput,
  options: AddOptions = {}
): Participant {
  assertManager(actor, group);

  const participantId = input.participantId.trim().toUpperCase();
  if (!input.fullName.trim()) {
    throw new ParticipantError("invalid_input", "Full name is required.");
  }
  if (!participantId) {
    throw new ParticipantError("invalid_input", "Participant ID is required.");
  }
  const existing = findByParticipantId(group.id, participantId);
  if (existing) {
    if (options.skipIfExists) return existing;
    throw new ParticipantError(
      "duplicate_id",
      `Participant ID “${participantId}” is already used in this group.`
    );
  }

  const participants = load();
  const participant: Participant = {
    id: generateId("prt"),
    groupId: group.id,
    fullName: input.fullName.trim(),
    participantId,
    gender: input.gender,
    email: input.email?.trim() || null,
    phone: input.phone?.trim() || null,
    role: input.role ?? "participant",
    userId: input.userId ?? null,
    registrationStatus: input.registrationStatus ?? "pending",
    paymentStatus: group.paymentRequired
      ? input.registrationStatus === "admin"
        ? "waived"
        : "pending"
      : "not_required",
    joinedAt: new Date().toISOString(),
  };
  participants.push(participant);
  save(participants);

  logActivity({
    groupId: group.id,
    actorName: actor.fullName,
    type: "participant_added",
    message: `${actor.fullName} added ${participant.fullName} (${participantId}) to “${group.name}”.`,
  });

  return participant;
}

export function updateParticipant(
  actor: User,
  group: Group,
  participantRowId: string,
  input: UpdateParticipantInput
): Participant {
  assertManager(actor, group);

  const participants = load();
  const index = participants.findIndex((p) => p.id === participantRowId);
  if (index === -1 || participants[index].groupId !== group.id) {
    throw new ParticipantError("not_found", "Participant not found in this group.");
  }

  if (input.participantId !== undefined) {
    const normalized = input.participantId.trim().toUpperCase();
    const clash = findByParticipantId(group.id, normalized);
    if (clash && clash.id !== participantRowId) {
      throw new ParticipantError(
        "duplicate_id",
        `Participant ID “${normalized}” is already used in this group.`
      );
    }
    input.participantId = normalized;
  }

  const updated: Participant = {
    ...participants[index],
    ...input,
  };
  participants[index] = updated;
  save(participants);

  logActivity({
    groupId: group.id,
    actorName: actor.fullName,
    type: "group_updated",
    message: `${actor.fullName} updated ${updated.fullName}'s details.`,
  });

  return updated;
}

export function removeParticipant(
  actor: User,
  group: Group,
  participantRowId: string
): void {
  assertManager(actor, group);

  const participants = load();
  const participant = participants.find((p) => p.id === participantRowId);
  if (!participant || participant.groupId !== group.id) {
    throw new ParticipantError(
      "not_found",
      "This participant does not belong to the selected group."
    );
  }
  if (participant.userId === group.ownerId) {
    throw new ParticipantError(
      "admin_protected",
      "The group administrator cannot be removed."
    );
  }

  save(participants.filter((p) => p.id !== participantRowId));

  logActivity({
    groupId: group.id,
    actorName: actor.fullName,
    type: "participant_removed",
    message: `${actor.fullName} removed ${participant.fullName} from “${group.name}”.`,
  });
}

/** A participant leaves the group on their own (only before the draw). */
export function leaveGroup(
  participant: Participant,
  group: Group
): void {
  if (group.status === "draw_completed" || group.status === "exchange_completed") {
    throw new ParticipantError(
      "forbidden",
      "You can no longer leave this group — the draw has been completed."
    );
  }
  const participants = load();
  const index = participants.findIndex((p) => p.id === participant.id);
  if (index === -1) throw new ParticipantError("not_found", "Membership not found.");
  participants[index].registrationStatus = "left";
  save(participants);

  logActivity({
    groupId: group.id,
    actorName: participant.fullName,
    type: "participant_removed",
    message: `${participant.fullName} left “${group.name}”.`,
  });
}

export interface BulkImportRowInput {
  name: string;
  id: string;
  gender: Participant["gender"];
  email?: string | null;
  phone?: string | null;
}

export function bulkImportParticipants(
  actor: User,
  group: Group,
  rows: BulkImportRowInput[]
): { imported: Participant[]; skipped: { id: string; reason: string }[] } {
  assertManager(actor, group);

  const imported: Participant[] = [];
  const skipped: { id: string; reason: string }[] = [];
  const participants = load();
  const takenIds = new Set(
    participants
      .filter((p) => p.groupId === group.id && p.registrationStatus !== "left")
      .map((p) => p.participantId.toUpperCase())
  );
  const now = new Date().toISOString();

  for (const row of rows) {
    const normalized = row.id.trim().toUpperCase();
    if (!row.name.trim() || !normalized) {
      skipped.push({ id: row.id, reason: "Missing name or ID" });
      continue;
    }
    if (takenIds.has(normalized)) {
      skipped.push({ id: normalized, reason: "Participant ID already exists" });
      continue;
    }
    const participant: Participant = {
      id: generateId("prt"),
      groupId: group.id,
      fullName: row.name.trim(),
      participantId: normalized,
      gender: row.gender,
      email: row.email?.trim() || null,
      phone: row.phone?.trim() || null,
      role: "participant",
      userId: null,
      registrationStatus: "pending",
      paymentStatus: group.paymentRequired ? "pending" : "not_required",
      joinedAt: now,
    };
    participants.push(participant);
    takenIds.add(normalized);
    imported.push(participant);
  }

  if (imported.length > 0) {
    save(participants);
    logActivity({
      groupId: group.id,
      actorName: actor.fullName,
      type: "bulk_imported",
      message: `${actor.fullName} imported ${imported.length} participants into “${group.name}”.`,
    });
  }

  return { imported, skipped };
}

/** Marks a participant's payment as received (mock). */
export function markPayment(
  participantRowId: string,
  status: Participant["paymentStatus"]
): Participant | null {
  const participants = load();
  const index = participants.findIndex((p) => p.id === participantRowId);
  if (index === -1) return null;
  participants[index].paymentStatus = status;
  save(participants);
  return participants[index];
}

export const genderOptions = Object.entries(GENDER_LABELS).map(([value, label]) => ({
  value: value as Participant["gender"],
  label,
}));

export function groupById(groupId: string): Group | null {
  return getGroupById(groupId);
}

/**
 * A user joins a group themselves (via invitation or join code).
 * No admin rights required — but duplicate memberships are blocked.
 * Returns the new participant record.
 */
export function addJoinedParticipant(user: User, group: Group): Participant {
  if (group.ownerId === user.id || isMember(user.id, group.id)) {
    throw new ParticipantError(
      "duplicate_id",
      "You are already a member of this group."
    );
  }

  const participants = load();
  const participant: Participant = {
    id: generateId("prt"),
    groupId: group.id,
    fullName: user.fullName,
    participantId: generateNextJoinId(group.id),
    gender: "undisclosed",
    email: user.email,
    phone: null,
    role: "participant",
    userId: user.id,
    registrationStatus: "registered",
    paymentStatus: group.paymentRequired ? "pending" : "not_required",
    joinedAt: new Date().toISOString(),
  };
  participants.push(participant);
  save(participants);

  logActivity({
    groupId: group.id,
    actorName: user.fullName,
    type: "participant_joined",
    message: `${user.fullName} joined “${group.name}”.`,
  });

  return participant;
}

/** Generates the next sequence id like "J-007" for a group. */
function generateNextJoinId(groupId: string): string {
  const existing = load().filter((p) => p.groupId === groupId);
  let n = existing.length + 1;
  let candidate = `J-${String(n).padStart(3, "0")}`;
  const taken = new Set(existing.map((p) => p.participantId.toUpperCase()));
  while (taken.has(candidate.toUpperCase())) {
    n += 1;
    candidate = `J-${String(n).padStart(3, "0")}`;
  }
  return candidate;
}

/** Every non-left participant record across all groups. */
export function getAllParticipants(): Participant[] {
  return load().filter((p) => p.registrationStatus !== "left");
}
