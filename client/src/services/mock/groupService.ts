import type { Activity, Group, Participant, User } from "@/types";
import type { CreateGroupInput, UpdateGroupInput } from "@/types";
import { GENDER_LABELS } from "@/types/participant";
import {
  generateId,
  generateInvitationCode,
  readCollection,
  seedIfEmpty,
  writeCollection,
} from "./persistence";
import { SEED_ACTIVITIES, SEED_GROUPS, SEED_PARTICIPANTS } from "./seed";

const GROUPS_KEY = "groups";
const PARTICIPANTS_KEY = "participants";
const ACTIVITIES_KEY = "activities";

export class GroupError extends Error {
  constructor(
    public code:
      | "not_found"
      | "forbidden"
      | "name_required"
      | "duplicate_code",
    message: string
  ) {
    super(message);
  }
}

function loadGroups(): Group[] {
  return seedIfEmpty(GROUPS_KEY, () => SEED_GROUPS);
}

function loadParticipants(): Participant[] {
  return seedIfEmpty(PARTICIPANTS_KEY, () => SEED_PARTICIPANTS);
}

function loadActivities(): Activity[] {
  return seedIfEmpty(ACTIVITIES_KEY, () => SEED_ACTIVITIES);
}

function saveGroups(groups: Group[]): void {
  writeCollection(GROUPS_KEY, groups);
}

export function logActivity(activity: Omit<Activity, "id" | "createdAt">): void {
  const activities = loadActivities();
  activities.unshift({
    ...activity,
    id: generateId("act"),
    createdAt: new Date().toISOString(),
  });
  writeCollection(ACTIVITIES_KEY, activities.slice(0, 200));
}

/* ------------------------------------------------------------------ */
/* Reads                                                                */
/* ------------------------------------------------------------------ */

export function getGroups(): Group[] {
  return loadGroups().sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export function getGroupById(groupId: string): Group | null {
  return loadGroups().find((g) => g.id === groupId) ?? null;
}

export function getGroupByInvitationCode(code: string): Group | null {
  const normalized = code.trim().toUpperCase();
  return loadGroups().find((g) => g.invitationCode === normalized) ?? null;
}

/** All groups a user administers or participates in. */
export function getGroupsForUser(user: User): Group[] {
  const groups = getGroups();
  const participants = loadParticipants();
  const memberships = new Set(
    participants
      .filter((p) => p.userId === user.id && p.registrationStatus !== "left")
      .map((p) => p.groupId)
  );
  return groups.filter((g) => g.ownerId === user.id || memberships.has(g.id));
}

export function getActivitiesForUser(user: User, limit = 8): Activity[] {
  const groups = new Set(getGroupsForUser(user).map((g) => g.id));
  return loadActivities()
    .filter((a) => (a.groupId ? groups.has(a.groupId) : true))
    .slice(0, limit);
}

export function getActivitiesForGroup(groupId: string, limit = 6): Activity[] {
  return loadActivities()
    .filter((a) => a.groupId === groupId)
    .slice(0, limit);
}

/** The participant record linking a user to a group, if any. */
export function getMembership(userId: string, groupId: string): Participant | null {
  return (
    loadParticipants().find(
      (p) => p.groupId === groupId && p.userId === userId && p.registrationStatus !== "left"
    ) ?? null
  );
}

/** Derived statistics for a user's dashboard. */
export interface UserStats {
  totalGroups: number;
  activeGroups: number;
  pendingInvitations: number;
  completedExchanges: number;
}

export function getUserStats(user: User): UserStats {
  const groups = getGroupsForUser(user);
  const pendingInvitations = countPendingInvitationsForUser(user);
  return {
    totalGroups: groups.length,
    activeGroups: groups.filter(
      (g) =>
        g.status === "registration_open" ||
        g.status === "registration_closed" ||
        g.status === "draw_completed"
    ).length,
    pendingInvitations,
    completedExchanges: groups.filter((g) => g.status === "exchange_completed").length,
  };
}

// Local import to avoid a circular dependency at module-eval time.
function countPendingInvitationsForUser(user: User): number {
  const invitations = readCollection<
    import("@/types/invitation").Invitation
  >("invitations");
  if (!invitations) return 0;
  return invitations.filter(
    (i) =>
      i.inviteeEmail.toLowerCase() === user.email.toLowerCase() &&
      i.status === "pending" &&
      new Date(i.expiresAt) > new Date()
  ).length;
}

/** Upcoming milestones (deadline / draw / exchange) across a user's groups. */
export interface UpcomingEvent {
  groupId: string;
  groupName: string;
  avatar: string;
  label: string;
  date: string;
}

export function getUpcomingEvents(user: User, limit = 6): UpcomingEvent[] {
  const now = Date.now();
  const events: UpcomingEvent[] = [];
  for (const group of getGroupsForUser(user)) {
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

/* ------------------------------------------------------------------ */
/* Writes                                                               */
/* ------------------------------------------------------------------ */

export function createGroup(user: User, input: CreateGroupInput): Group {
  const groups = loadGroups();

  let code = generateInvitationCode();
  while (groups.some((g) => g.invitationCode === code)) {
    code = generateInvitationCode();
  }

  const now = new Date().toISOString();
  const group: Group = {
    ...input,
    id: generateId("grp"),
    currency: "ETB",
    invitationCode: code,
    ownerId: user.id,
    createdAt: now,
    updatedAt: now,
  };
  groups.unshift(group);
  saveGroups(groups);

  // The creator is automatically an administrator member (rule 3).
  const participants = loadParticipants();
  participants.push({
    id: generateId("prt"),
    groupId: group.id,
    fullName: user.fullName,
    participantId: `ADM-001`,
    gender: "undisclosed",
    email: user.email,
    phone: null,
    role: "admin",
    userId: user.id,
    registrationStatus: "admin",
    paymentStatus: group.paymentRequired ? "waived" : "not_required",
    joinedAt: now,
  });
  writeCollection(PARTICIPANTS_KEY, participants);

  logActivity({
    groupId: group.id,
    actorName: user.fullName,
    type: "group_created",
    message: `${user.fullName} created the group “${group.name}”.`,
  });

  return group;
}

export function updateGroup(
  groupId: string,
  actor: User,
  input: UpdateGroupInput
): Group {
  const groups = loadGroups();
  const index = groups.findIndex((g) => g.id === groupId);
  if (index === -1) throw new GroupError("not_found", "Group not found.");
  if (groups[index].ownerId !== actor.id) {
    throw new GroupError("forbidden", "Only the administrator can edit this group.");
  }
  const updated: Group = {
    ...groups[index],
    ...input,
    updatedAt: new Date().toISOString(),
  };
  groups[index] = updated;
  saveGroups(groups);

  // Payment toggle rippled to participants that don't have a decided status.
  if (input.paymentRequired === false) {
    const participants = loadParticipants();
    let changed = false;
    for (const p of participants) {
      if (p.groupId === groupId && p.registrationStatus !== "left" && p.paymentStatus !== "not_required") {
        if (p.registrationStatus === "admin" || p.registrationStatus === "registered") {
          p.paymentStatus = "not_required";
          changed = true;
        } else if (p.paymentStatus === "pending") {
          p.paymentStatus = "not_required";
          changed = true;
        }
      }
    }
    if (changed) writeCollection(PARTICIPANTS_KEY, participants);
  }

  logActivity({
    groupId,
    actorName: actor.fullName,
    type: "group_updated",
    message: `${actor.fullName} updated the settings of “${updated.name}”.`,
  });

  return updated;
}

export function deleteGroup(groupId: string, actor: User): void {
  const groups = loadGroups();
  const group = groups.find((g) => g.id === groupId);
  if (!group) throw new GroupError("not_found", "Group not found.");
  if (group.ownerId !== actor.id) {
    throw new GroupError("forbidden", "Only the administrator can delete this group.");
  }
  saveGroups(groups.filter((g) => g.id !== groupId));
  writeCollection(
    PARTICIPANTS_KEY,
    loadParticipants().filter((p) => p.groupId !== groupId)
  );
  const invitations = readCollection<import("@/types/invitation").Invitation>("invitations") ?? [];
  writeCollection(
    "invitations",
    invitations.filter((i) => i.groupId !== groupId)
  );
  writeCollection(
    ACTIVITIES_KEY,
    loadActivities().filter((a) => a.groupId !== groupId)
  );
}

/** Convenience: gender labels for participant display (avoids UI imports). */
export const genderLabel = (g: Participant["gender"]): string => GENDER_LABELS[g];
