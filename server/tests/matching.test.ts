import { describe, expect, it } from "vitest";
import type { Gender } from "../src/generated/prisma/client.js";
import { computeOptimalMatching, type ComputedMatch } from "../src/services/matching.service.js";
import { DEFAULT_MATCHING_POLICY, type DrawParticipant } from "../src/types/draw.types.js";

function makeParticipant(id: string, gender: Gender): DrawParticipant {
  return {
    id,
    groupId: "11111111-1111-4111-8111-111111111111",
    fullName: `Participant ${id}`,
    participantId: id,
    gender,
    role: "participant",
    userId: null,
    registrationStatus: "registered",
    paymentStatus: "not_required",
  };
}

function createSeededRng(seed = 42): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x1_0000_0000;
  };
}

function assertValidBijection(
  participants: readonly DrawParticipant[],
  matches: readonly ComputedMatch[],
) {
  expect(matches).toHaveLength(participants.length);

  const givers = new Set(matches.map((m) => m.giver.id));
  const recipients = new Set(matches.map((m) => m.recipient.id));

  expect(givers.size).toBe(participants.length);
  expect(recipients.size).toBe(participants.length);

  for (const participant of participants) {
    expect(givers.has(participant.id)).toBe(true);
    expect(recipients.has(participant.id)).toBe(true);
  }

  for (const match of matches) {
    expect(match.giver.id).not.toBe(match.recipient.id);
  }
}

describe("Phase 4 — Secret Santa Matching Algorithm", () => {
  it("achieves 100% male/female cross-gender matches when balanced", () => {
    const participants = [
      makeParticipant("m1", "male"),
      makeParticipant("m2", "male"),
      makeParticipant("m3", "male"),
      makeParticipant("f1", "female"),
      makeParticipant("f2", "female"),
      makeParticipant("f3", "female"),
    ];

    const matches = computeOptimalMatching(participants, DEFAULT_MATCHING_POLICY);
    assertValidBijection(participants, matches);

    const crossCount = matches.filter((m) => m.isCrossGender).length;
    expect(crossCount).toBe(6);
  });

  it("maximizes male/female cross-gender matches and falls back to same-gender when counts differ", () => {
    // 3 males + 1 female -> theoretical maximum of male<->female edges is 2
    const participants = [
      makeParticipant("m1", "male"),
      makeParticipant("m2", "male"),
      makeParticipant("m3", "male"),
      makeParticipant("f1", "female"),
    ];

    const matches = computeOptimalMatching(participants, DEFAULT_MATCHING_POLICY);
    assertValidBijection(participants, matches);

    const crossCount = matches.filter((m) => m.isCrossGender).length;
    const sameCount = matches.length - crossCount;
    expect(crossCount).toBe(2);
    expect(sameCount).toBe(2);
  });

  it("supports all-same-gender groups when fallback is enabled", () => {
    const participants = [
      makeParticipant("f1", "female"),
      makeParticipant("f2", "female"),
      makeParticipant("f3", "female"),
    ];

    const matches = computeOptimalMatching(participants, DEFAULT_MATCHING_POLICY);
    assertValidBijection(participants, matches);
    expect(matches.every((m) => !m.isCrossGender)).toBe(true);
  });

  it("handles non_binary, other, and undisclosed genders neutrally without assumptions", () => {
    // 2 males, 1 female, 1 non_binary -> max M<->F is 2, NB bridges neutrally without forcing M->M
    const mixed = [
      makeParticipant("m1", "male"),
      makeParticipant("m2", "male"),
      makeParticipant("f1", "female"),
      makeParticipant("nb1", "non_binary"),
    ];

    const mixedMatches = computeOptimalMatching(mixed, DEFAULT_MATCHING_POLICY);
    assertValidBijection(mixed, mixedMatches);
    expect(mixedMatches.filter((m) => m.isCrossGender)).toHaveLength(2);

    // Pure non-binary / other / undisclosed group works even when binary same-gender fallback is disabled
    const diverse = [
      makeParticipant("nb1", "non_binary"),
      makeParticipant("nb2", "non_binary"),
      makeParticipant("o1", "other"),
      makeParticipant("u1", "undisclosed"),
    ];

    const diverseMatches = computeOptimalMatching(diverse, {
      ...DEFAULT_MATCHING_POLICY,
      allowSameGenderFallback: false,
    });
    assertValidBijection(diverse, diverseMatches);
  });

  it("breaks ties randomly across multiple optimal matchings", () => {
    const participants = [
      makeParticipant("m1", "male"),
      makeParticipant("m2", "male"),
      makeParticipant("f1", "female"),
      makeParticipant("f2", "female"),
    ];

    const seenSignatures = new Set<string>();
    for (let i = 0; i < 20; i += 1) {
      const matches = computeOptimalMatching(participants, DEFAULT_MATCHING_POLICY);
      assertValidBijection(participants, matches);
      expect(matches.filter((m) => m.isCrossGender)).toHaveLength(4);

      const sig = matches
        .map((m) => `${m.giver.id}->${m.recipient.id}`)
        .sort()
        .join("|");
      seenSignatures.add(sig);
    }

    // With 2 males and 2 females there are 4 distinct optimal 100%-cross-gender matchings
    expect(seenSignatures.size).toBeGreaterThan(1);
  });

  it("produces deterministic output when given a seeded RNG", () => {
    const participants = [
      makeParticipant("m1", "male"),
      makeParticipant("m2", "male"),
      makeParticipant("f1", "female"),
      makeParticipant("f2", "female"),
    ];

    const run1 = computeOptimalMatching(
      participants,
      DEFAULT_MATCHING_POLICY,
      createSeededRng(12345),
    );
    const run2 = computeOptimalMatching(
      participants,
      DEFAULT_MATCHING_POLICY,
      createSeededRng(12345),
    );

    expect(run1.map((m) => `${m.giver.id}->${m.recipient.id}`)).toEqual(
      run2.map((m) => `${m.giver.id}->${m.recipient.id}`),
    );
  });

  it("rejects impossible configurations and edge cases cleanly", () => {
    // 0 participants
    expect(() => computeOptimalMatching([])).toThrow(/at least 2/i);

    // 1 participant
    expect(() => computeOptimalMatching([makeParticipant("solo", "female")])).toThrow(
      /at least 2/i,
    );

    // Duplicate IDs
    expect(() =>
      computeOptimalMatching([makeParticipant("dup", "male"), makeParticipant("dup", "female")]),
    ).toThrow(/duplicate/i);

    // 2 males with allowSameGenderFallback = false
    expect(() =>
      computeOptimalMatching([makeParticipant("m1", "male"), makeParticipant("m2", "male")], {
        ...DEFAULT_MATCHING_POLICY,
        allowSameGenderFallback: false,
      }),
    ).toThrow(/no valid matching exists/i);

    // Unequal binary counts (2M, 1F) with allowSameGenderFallback = false
    expect(() =>
      computeOptimalMatching(
        [
          makeParticipant("m1", "male"),
          makeParticipant("m2", "male"),
          makeParticipant("f1", "female"),
        ],
        { ...DEFAULT_MATCHING_POLICY, allowSameGenderFallback: false },
      ),
    ).toThrow(/no valid matching exists/i);

    // 2M + 1NB with allowSameGenderFallback = false (at least one M->M required -> impossible)
    expect(() =>
      computeOptimalMatching(
        [
          makeParticipant("m1", "male"),
          makeParticipant("m2", "male"),
          makeParticipant("nb1", "non_binary"),
        ],
        { ...DEFAULT_MATCHING_POLICY, allowSameGenderFallback: false },
      ),
    ).toThrow(/no valid matching exists/i);
  });

  it("handles large groups efficiently while preserving all invariants", () => {
    const large: DrawParticipant[] = [];
    for (let i = 0; i < 60; i += 1) {
      const genders: Gender[] = ["male", "female", "non_binary", "other", "undisclosed"];
      large.push(makeParticipant(`p${i}`, genders[i % genders.length]!));
    }

    const matches = computeOptimalMatching(large, DEFAULT_MATCHING_POLICY);
    assertValidBijection(large, matches);
  });
});
