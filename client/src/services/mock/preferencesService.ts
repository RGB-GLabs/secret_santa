import type {
  GiftPreferences,
  UpsertGiftPreferencesInput,
  User,
} from "@/types";
import { getMyAssignment } from "./assignmentService";
import { getAllParticipants } from "./participantService";
import { seedIfEmpty, writeCollection } from "./persistence";
import { SEED_PREFERENCES } from "./seed";

const PREFERENCES_KEY = "preferences";

function load(): GiftPreferences[] {
  return seedIfEmpty(PREFERENCES_KEY, () => SEED_PREFERENCES);
}

function save(items: GiftPreferences[]): void {
  writeCollection(PREFERENCES_KEY, items);
}

export function getMyPreferences(userId: string): GiftPreferences | null {
  return load().find((p) => p.userId === userId) ?? null;
}

export function upsertMyPreferences(
  user: User,
  input: UpsertGiftPreferencesInput
): GiftPreferences {
  const items = load();
  const idx = items.findIndex((p) => p.userId === user.id);
  const now = new Date().toISOString();

  const record: GiftPreferences = {
    userId: user.id,
    participantId: idx !== -1 ? items[idx].participantId : null,
    favoriteColors: input.favoriteColors,
    hobbies: input.hobbies.trim(),
    favoriteCategories: input.favoriteCategories,
    loveToReceive: input.loveToReceive.trim(),
    avoidReceiving: input.avoidReceiving.trim(),
    dietaryNotes: input.dietaryNotes.trim(),
    additionalNotes: input.additionalNotes.trim(),
    updatedAt: now,
  };

  if (idx !== -1) {
    items[idx] = record;
  } else {
    items.unshift(record);
  }
  save(items);
  return record;
}

/**
 * Visibility guard: returns a recipient's gift preferences ONLY if `giver`
 * is genuinely assigned to that recipient in `groupId`.
 */
export function getRecipientPreferencesForGiver(
  giver: User,
  groupId: string
): GiftPreferences | null {
  const assignment = getMyAssignment(giver, groupId);
  if (!assignment) return null;

  const recipientParticipant = getAllParticipants().find(
    (part) => part.id === assignment.recipientParticipantId
  );

  const items = load();
  return (
    items.find(
      (p) =>
        p.participantId === assignment.recipientParticipantId ||
        (recipientParticipant?.userId &&
          p.userId === recipientParticipant.userId)
    ) ?? null
  );
}
