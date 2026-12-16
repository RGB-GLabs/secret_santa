import crypto from "node:crypto";
import type { Gender } from "../generated/prisma/client.js";
import {
  DEFAULT_MATCHING_POLICY,
  type DrawParticipant,
  type MatchingPolicy,
} from "../types/draw.types.js";
import { AppError } from "../utils/app-error.js";

export interface ComputedMatch {
  giver: DrawParticipant;
  recipient: DrawParticipant;
  isCrossGender: boolean;
}

const FORBIDDEN_COST = 1_000_000_000_000;
const NEUTRAL_GENDER_COST = 500_000;
const SAME_GENDER_COST = 1_000_000;
const TIE_BREAKER_SCALE = 100;

function cryptoRandomFloat(): number {
  return crypto.randomInt(0, 1_000_000) / 1_000_000;
}

/**
 * Fisher-Yates shuffle using a cryptographically random generator by default.
 */
export function shuffleItems<T>(items: readonly T[], rng: () => number = cryptoRandomFloat): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const temp = copy[i]!;
    copy[i] = copy[j]!;
    copy[j] = temp;
  }
  return copy;
}

/**
 * Returns true only for explicit male<->female cross-gender pairs.
 */
export function isMaleFemaleCrossGender(a: Gender, b: Gender): boolean {
  return (a === "male" && b === "female") || (a === "female" && b === "male");
}

/**
 * Returns true only for explicit binary same-gender pairs (male->male or female->female).
 * Non-binary, other, and undisclosed categories are handled neutrally without assumptions.
 */
export function isStrictSameGender(a: Gender, b: Gender): boolean {
  return (a === "male" && b === "male") || (a === "female" && b === "female");
}

/**
 * Classic O(N^3) Hungarian algorithm (Kuhn-Munkres) for minimum-cost perfect matching
 * on an N x N cost matrix. Returns the matched column index for each row.
 */
export function hungarianMinCost(cost: readonly (readonly number[])[]): number[] {
  const n = cost.length;
  if (n === 0) {
    return [];
  }

  const u = new Array<number>(n + 1).fill(0);
  const v = new Array<number>(n + 1).fill(0);
  const p = new Array<number>(n + 1).fill(0);
  const way = new Array<number>(n + 1).fill(0);

  for (let i = 1; i <= n; i += 1) {
    p[0] = i;
    let j0 = 0;
    const minv = new Array<number>(n + 1).fill(Number.POSITIVE_INFINITY);
    const used = new Array<boolean>(n + 1).fill(false);

    do {
      used[j0] = true;
      const i0 = p[j0]!;
      let delta = Number.POSITIVE_INFINITY;
      let j1 = 0;

      for (let j = 1; j <= n; j += 1) {
        if (used[j]) {
          continue;
        }
        const cur = cost[i0 - 1]![j - 1]! - u[i0]! - v[j]!;
        if (cur < minv[j]!) {
          minv[j] = cur;
          way[j] = j0;
        }
        if (minv[j]! < delta) {
          delta = minv[j]!;
          j1 = j;
        }
      }

      for (let j = 0; j <= n; j += 1) {
        if (used[j]) {
          u[p[j]!] = u[p[j]!]! + delta;
          v[j] = v[j]! - delta;
        } else {
          minv[j] = minv[j]! - delta;
        }
      }

      j0 = j1;
    } while (p[j0] !== 0);

    do {
      const j1 = way[j0]!;
      p[j0] = p[j1]!;
      j0 = j1;
    } while (j0 !== 0);
  }

  const assignment = new Array<number>(n).fill(-1);
  for (let j = 1; j <= n; j += 1) {
    if (p[j]! > 0) {
      assignment[p[j]! - 1] = j - 1;
    }
  }

  return assignment;
}

/**
 * Computes a randomized, one-to-one Secret Santa matching:
 * - Prohibits self-assignment.
 * - Guarantees every participant gives once and receives once.
 * - Maximizes male/female cross-gender pairs when mathematically possible.
 * - Supports same-gender fallback when enabled.
 * - Handles non_binary, other, and undisclosed genders neutrally without assumptions.
 * - Uses Fisher-Yates shuffling + sub-tier random tie-breaking so equally optimal
 *   solutions are chosen uniformly without sacrificing optimality.
 */
export function computeOptimalMatching(
  eligible: readonly DrawParticipant[],
  policy: MatchingPolicy = DEFAULT_MATCHING_POLICY,
  rng: () => number = cryptoRandomFloat,
): ComputedMatch[] {
  if (eligible.length < 2) {
    throw new AppError("At least 2 eligible participants are required to run a draw", 400);
  }

  const uniqueIds = new Set(eligible.map((p) => p.id));
  if (uniqueIds.size !== eligible.length) {
    throw new AppError("Duplicate participant entries detected in draw input", 400);
  }

  const givers = shuffleItems(eligible, rng);
  const recipients = shuffleItems(eligible, rng);
  const n = givers.length;

  const cost: number[][] = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (__, j) => {
      const giver = givers[i]!;
      const recipient = recipients[j]!;

      if (giver.id === recipient.id) {
        return FORBIDDEN_COST;
      }

      const sameBinaryGender = isStrictSameGender(giver.gender, recipient.gender);
      if (sameBinaryGender && !policy.allowSameGenderFallback) {
        return FORBIDDEN_COST;
      }

      const tieBreaker = Math.floor(rng() * TIE_BREAKER_SCALE);

      if (!policy.maximizeCrossGender) {
        return tieBreaker;
      }

      if (isMaleFemaleCrossGender(giver.gender, recipient.gender)) {
        return tieBreaker;
      }

      if (sameBinaryGender) {
        return SAME_GENDER_COST + tieBreaker;
      }

      // Non-binary, other, or undisclosed pairs are weighted neutrally
      return NEUTRAL_GENDER_COST + tieBreaker;
    }),
  );

  const matchedColumns = hungarianMinCost(cost);
  const results: ComputedMatch[] = [];
  const seenGivers = new Set<string>();
  const seenRecipients = new Set<string>();

  for (let i = 0; i < n; i += 1) {
    const col = matchedColumns[i] ?? -1;
    if (col < 0 || cost[i]![col]! >= FORBIDDEN_COST) {
      throw new AppError(
        "No valid matching exists under the current gender policy. Enable same-gender fallback or adjust participants.",
        422,
      );
    }

    const giver = givers[i]!;
    const recipient = recipients[col]!;

    if (giver.id === recipient.id || seenGivers.has(giver.id) || seenRecipients.has(recipient.id)) {
      throw new AppError("Matching invariant check failed", 500);
    }

    seenGivers.add(giver.id);
    seenRecipients.add(recipient.id);

    results.push({
      giver,
      recipient,
      isCrossGender: isMaleFemaleCrossGender(giver.gender, recipient.gender),
    });
  }

  return results;
}
