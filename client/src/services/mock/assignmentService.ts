import type {
  Assignment,
  DrawHistoryEntry,
  DrawReadiness,
  DrawRun,
  DrawWarning,
  Gender,
  Group,
  MatchingPolicy,
  MyAssignmentView,
  OrganizerAssignmentEntry,
  Participant,
  User,
} from "@/types";
import { DEFAULT_MATCHING_POLICY } from "@/types/assignment";
import { getGroupById, getGroupsForUser, logActivity, updateGroup } from "./groupService";
import { getParticipants } from "./participantService";
import {
  generateId,
  seedIfEmpty,
  writeCollection,
} from "./persistence";
import { SEED_ASSIGNMENTS, SEED_DRAWS } from "./seed";

const DRAWS_KEY = "draws";
const ASSIGNMENTS_KEY = "assignments";

export class AssignmentError extends Error {
  constructor(
    public code:
      | "forbidden"
      | "not_ready"
      | "already_drawn"
      | "insufficient_participants"
      | "matching_impossible",
    message: string
  ) {
    super(message);
  }
}

function loadDraws(): DrawRun[] {
  return seedIfEmpty(DRAWS_KEY, () => SEED_DRAWS);
}

function saveDraws(draws: DrawRun[]): void {
  writeCollection(DRAWS_KEY, draws);
}

function loadAssignments(): Assignment[] {
  return seedIfEmpty(ASSIGNMENTS_KEY, () => SEED_ASSIGNMENTS);
}

function saveAssignments(assignments: Assignment[]): void {
  writeCollection(ASSIGNMENTS_KEY, assignments);
}

function shuffle<T>(items: T[], rng: () => number = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Classic O(N^3) Hungarian algorithm (minimum-cost perfect matching)
 * on an N x N matrix. Returns column index assigned to each row.
 */
function hungarianMinCost(cost: number[][]): number[] {
  const n = cost.length;
  const u = new Array<number>(n + 1).fill(0);
  const v = new Array<number>(n + 1).fill(0);
  const p = new Array<number>(n + 1).fill(0);
  const way = new Array<number>(n + 1).fill(0);

  for (let i = 1; i <= n; i++) {
    p[0] = i;
    let j0 = 0;
    const minv = new Array<number>(n + 1).fill(Infinity);
    const used = new Array<boolean>(n + 1).fill(false);

    do {
      used[j0] = true;
      const i0 = p[j0];
      let delta = Infinity;
      let j1 = 0;

      for (let j = 1; j <= n; j++) {
        if (used[j]) continue;
        const cur = cost[i0 - 1][j - 1] - u[i0] - v[j];
        if (cur < minv[j]) {
          minv[j] = cur;
          way[j] = j0;
        }
        if (minv[j] < delta) {
          delta = minv[j];
          j1 = j;
        }
      }

      for (let j = 0; j <= n; j++) {
        if (used[j]) {
          u[p[j]] += delta;
          v[j] -= delta;
        } else {
          minv[j] -= delta;
        }
      }
      j0 = j1;
    } while (p[j0] !== 0);

    do {
      const j1 = way[j0];
      p[j0] = p[j1];
      j0 = j1;
    } while (j0 !== 0);
  }

  const assignment = new Array<number>(n).fill(-1);
  for (let j = 1; j <= n; j++) {
    if (p[j] > 0) {
      assignment[p[j] - 1] = j - 1;
    }
  }
  return assignment;
}

function isCrossGenderPair(a: Gender, b: Gender): boolean {
  if (a === "undisclosed" || b === "undisclosed") return false;
  return a !== b;
}

export interface ComputedMatch {
  giver: Participant;
  recipient: Participant;
  isCrossGender: boolean;
}

/**
 * Pure weighted bipartite matching engine.
 * - Prohibits self-assignment (cost = FORBIDDEN).
 * - Maximizes cross-gender pairs (cost = 0) over same-gender pairs (cost = 100).
 * - Randomizes equally suitable solutions via Fisher-Yates pre-shuffling.
 */
export function computeOptimalMatching(
  eligible: Participant[],
  policy: MatchingPolicy = DEFAULT_MATCHING_POLICY,
  rng: () => number = Math.random
): ComputedMatch[] {
  if (eligible.length < 2) {
    throw new AssignmentError(
      "insufficient_participants",
      "At least 2 eligible participants are required to run a draw."
    );
  }

  const givers = shuffle(eligible, rng);
  const recipients = shuffle(eligible, rng);
  const n = givers.length;
  const FORBIDDEN = 1_000_000_000;
  const SAME_GENDER_COST = policy.maximizeCrossGender ? 100 : 0;

  const cost: number[][] = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => {
      const g = givers[i];
      const r = recipients[j];
      if (g.id === r.id) return FORBIDDEN;
      const cross = isCrossGenderPair(g.gender, r.gender);
      if (!cross && !policy.allowSameGenderFallback) {
        return FORBIDDEN;
      }
      return cross ? 0 : SAME_GENDER_COST;
    })
  );

  const matchedCols = hungarianMinCost(cost);
  const results: ComputedMatch[] = [];

  for (let i = 0; i < n; i++) {
    const col = matchedCols[i];
    if (col < 0 || cost[i][col] >= FORBIDDEN) {
      throw new AssignmentError(
        "matching_impossible",
        "No valid matching exists under the current strict gender policy. Enable same-gender fallback or adjust participants."
      );
    }
    const giver = givers[i];
    const recipient = recipients[col];
    results.push({
      giver,
      recipient,
      isCrossGender: isCrossGenderPair(giver.gender, recipient.gender),
    });
  }

  return results;
}

export function getEligibleParticipants(
  group: Group,
  participants: Participant[],
  _policy: MatchingPolicy = DEFAULT_MATCHING_POLICY
): Participant[] {
  return participants.filter((p) => {
    if (p.groupId !== group.id) return false;
    if (p.registrationStatus === "left") {
      return false;
    }
    return true;
  });
}

export function getDrawReadiness(
  group: Group,
  participants: Participant[],
  policy: MatchingPolicy = DEFAULT_MATCHING_POLICY
): DrawReadiness {
  const active = participants.filter(
    (p) => p.groupId === group.id && p.registrationStatus !== "left"
  );
  const registered = active.filter(
    (p) => p.registrationStatus === "registered" || p.registrationStatus === "admin"
  );
  const eligible = getEligibleParticipants(group, participants, policy);
  const incompleteInfoCount = registered.filter(
    (p) => !p.fullName.trim() || !p.participantId.trim() || p.gender === "undisclosed"
  ).length;

  const genderDistribution: Record<Gender, number> = {
    male: 0,
    female: 0,
    non_binary: 0,
    other: 0,
    undisclosed: 0,
  };
  for (const p of eligible) {
    genderDistribution[p.gender] += 1;
  }

  const warnings: DrawWarning[] = [];

  if (group.status === "draw_completed" || group.status === "exchange_completed") {
    warnings.push({
      code: "already_drawn",
      severity: "blocker",
      message: "A Secret Santa draw has already been completed for this group.",
    });
  }
  if (eligible.length < 2) {
    warnings.push({
      code: "insufficient_participants",
      severity: "blocker",
      message: `Only ${eligible.length} eligible participant${eligible.length === 1 ? "" : "s"} available. At least 2 are required to run a draw.`,
    });
  } else if (eligible.length < 3) {
    warnings.push({
      code: "recommended_minimum",
      severity: "warning",
      message: "Fewer than 3 eligible participants — participants will know who drew them.",
    });
  }

  if (incompleteInfoCount > 0) {
    warnings.push({
      code: "incomplete_info",
      severity: "warning",
      message: `${incompleteInfoCount} participant${incompleteInfoCount === 1 ? " has" : "s have"} undisclosed gender or incomplete info, which may reduce cross-gender matching.`,
    });
  }

  if (group.status === "registration_open") {
    warnings.push({
      code: "registration_open",
      severity: "warning",
      message: "Registration is still open. Running the draw will close registration automatically.",
    });
  }

  const hasBlocker = warnings.some((w) => w.severity === "blocker");

  return {
    totalRegistered: registered.length,
    eligibleCount: eligible.length,
    incompleteInfoCount,
    genderDistribution,
    ready: !hasBlocker,
    warnings,
  };
}

export function executeDraw(
  actor: User,
  group: Group,
  participants: Participant[],
  policy: MatchingPolicy = DEFAULT_MATCHING_POLICY
): { draw: DrawRun; participantCount: number; crossGenderMatches: number; sameGenderMatches: number } {
  if (group.ownerId !== actor.id) {
    throw new AssignmentError("forbidden", "Only the group administrator can run the draw.");
  }

  const readiness = getDrawReadiness(group, participants, policy);
  if (!readiness.ready) {
    const blocker = readiness.warnings.find((w) => w.severity === "blocker");
    throw new AssignmentError("not_ready", blocker?.message ?? "Group is not ready for the draw.");
  }

  const existingDraws = loadDraws();
  if (existingDraws.some((d) => d.groupId === group.id)) {
    throw new AssignmentError("already_drawn", "This group has already completed its draw.");
  }

  const eligible = getEligibleParticipants(group, participants, policy);
  const matches = computeOptimalMatching(eligible, policy);

  const now = new Date().toISOString();
  const drawId = generateId("drw");
  const crossGenderMatches = matches.filter((m) => m.isCrossGender).length;
  const sameGenderMatches = matches.length - crossGenderMatches;

  const draw: DrawRun = {
    id: drawId,
    groupId: group.id,
    executedByUserId: actor.id,
    executedByName: actor.fullName,
    participantCount: matches.length,
    crossGenderMatches,
    sameGenderMatches,
    policy,
    executedAt: now,
  };

  const newAssignments: Assignment[] = matches.map((m) => ({
    id: generateId("asg"),
    drawId,
    groupId: group.id,
    giverParticipantId: m.giver.id,
    giverUserId: m.giver.userId,
    recipientParticipantId: m.recipient.id,
    recipientUserId: m.recipient.userId,
    recipientName: m.recipient.fullName,
    recipientGender: m.recipient.gender,
    isCrossGender: m.isCrossGender,
    isRevealed: false,
    revealedAt: null,
    createdAt: now,
  }));

  saveDraws([draw, ...existingDraws]);
  saveAssignments([...newAssignments, ...loadAssignments()]);

  updateGroup(group.id, actor, { status: "draw_completed" });
  logActivity({
    groupId: group.id,
    actorName: actor.fullName,
    type: "draw_completed",
    message: `${actor.fullName} completed the Secret Santa draw for “${group.name}” (${matches.length} matched).`,
  });

  return {
    draw,
    participantCount: matches.length,
    crossGenderMatches,
    sameGenderMatches,
  };
}

export function getDrawForGroup(groupId: string): DrawRun | null {
  return loadDraws().find((d) => d.groupId === groupId) ?? null;
}

export function getAllDraws(): DrawRun[] {
  return loadDraws();
}

/**
 * Privacy-safe projection: returns ONLY the signed-in user's own recipient
 * for a given group. Never exposes other participants' assignments or giver IDs.
 */
export function getMyAssignment(
  user: User,
  groupId: string
): MyAssignmentView | null {
  const match = loadAssignments().find(
    (a) => a.groupId === groupId && a.giverUserId === user.id
  );
  if (!match) return null;
  return {
    id: match.id,
    groupId: match.groupId,
    drawId: match.drawId,
    recipientParticipantId: match.recipientParticipantId,
    recipientName: match.recipientName,
    recipientGender: match.recipientGender,
    isRevealed: match.isRevealed,
    revealedAt: match.revealedAt,
  };
}

export function getMyAssignments(user: User): MyAssignmentView[] {
  return loadAssignments()
    .filter((a) => a.giverUserId === user.id)
    .map((a) => ({
      id: a.id,
      groupId: a.groupId,
      drawId: a.drawId,
      recipientParticipantId: a.recipientParticipantId,
      recipientName: a.recipientName,
      recipientGender: a.recipientGender,
      isRevealed: a.isRevealed,
      revealedAt: a.revealedAt,
    }));
}

export function revealMyAssignment(
  user: User,
  groupId: string
): MyAssignmentView | null {
  const assignments = loadAssignments();
  const idx = assignments.findIndex(
    (a) => a.groupId === groupId && a.giverUserId === user.id
  );
  if (idx === -1) return null;

  if (!assignments[idx].isRevealed) {
    assignments[idx] = {
      ...assignments[idx],
      isRevealed: true,
      revealedAt: new Date().toISOString(),
    };
    saveAssignments(assignments);
  }

  const match = assignments[idx];
  return {
    id: match.id,
    groupId: match.groupId,
    drawId: match.drawId,
    recipientParticipantId: match.recipientParticipantId,
    recipientName: match.recipientName,
    recipientGender: match.recipientGender,
    isRevealed: match.isRevealed,
    revealedAt: match.revealedAt,
  };
}

export function getOrganizerAssignments(
  user: User,
  groupId: string
): OrganizerAssignmentEntry[] {
  const group = getGroupById(groupId);
  if (!group || group.ownerId !== user.id) {
    return [];
  }
  const byParticipantId = new Map(
    getParticipants(groupId).map((p) => [p.id, p])
  );
  return loadAssignments()
    .filter((a) => a.groupId === groupId)
    .map((a) => {
      const giver = byParticipantId.get(a.giverParticipantId);
      return {
        id: a.id,
        giverParticipantId: a.giverParticipantId,
        giverName: giver?.fullName ?? "Participant",
        giverGender: giver?.gender ?? "undisclosed",
        recipientParticipantId: a.recipientParticipantId,
        recipientName: a.recipientName,
        recipientGender: a.recipientGender,
        isCrossGender: a.isCrossGender,
        isRevealed: a.isRevealed,
        revealedAt: a.revealedAt,
      };
    });
}

/**
 * Aggregate draw history for the user's groups (never leaks giver/recipient pairs).
 */
export function getDrawHistoryForUser(user: User): DrawHistoryEntry[] {
  const userGroups = getGroupsForUser(user);
  const groupMap = new Map(userGroups.map((g) => [g.id, g]));
  return loadDraws()
    .filter((d) => groupMap.has(d.groupId))
    .map((d) => {
      const g = groupMap.get(d.groupId)!;
      return {
        drawId: d.id,
        groupId: g.id,
        groupName: g.name,
        groupAvatar: g.avatar,
        groupStatus: g.status,
        executedAt: d.executedAt,
        exchangeDate: g.exchangeDate,
        participantCount: d.participantCount,
        crossGenderMatches: d.crossGenderMatches,
        sameGenderMatches: d.sameGenderMatches,
      };
    })
    .sort(
      (a, b) =>
        new Date(b.executedAt).getTime() - new Date(a.executedAt).getTime()
    );
}

/**
 * Diagnostic helper to verify matching rules on balanced and unbalanced datasets.
 */
export function runMatchingSelfTest(): {
  balancedPassed: boolean;
  unequalPassed: boolean;
} {
  const make = (id: string, gender: Gender): Participant => ({
    id,
    groupId: "test",
    fullName: id,
    participantId: id,
    gender,
    email: null,
    phone: null,
    role: "participant",
    userId: null,
    registrationStatus: "registered",
    joinedAt: new Date().toISOString(),
  });

  const balanced = [
    make("m1", "male"),
    make("m2", "male"),
    make("f1", "female"),
    make("f2", "female"),
  ];
  const resBalanced = computeOptimalMatching(balanced);
  const balancedPassed =
    resBalanced.length === 4 &&
    resBalanced.every((m) => m.giver.id !== m.recipient.id && m.isCrossGender) &&
    new Set(resBalanced.map((m) => m.recipient.id)).size === 4;

  const unequal = [
    make("m1", "male"),
    make("m2", "male"),
    make("m3", "male"),
    make("f1", "female"),
  ];
  const resUnequal = computeOptimalMatching(unequal);
  const unequalPassed =
    resUnequal.length === 4 &&
    resUnequal.every((m) => m.giver.id !== m.recipient.id) &&
    new Set(resUnequal.map((m) => m.recipient.id)).size === 4 &&
    resUnequal.filter((m) => m.isCrossGender).length === 2;

  return { balancedPassed, unequalPassed };
}
