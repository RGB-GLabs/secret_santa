import {
  apiClient,
  getAccessToken,
  USE_MOCK_SERVICES,
} from "@/services/api/apiClient";
import * as mockPreferencesService from "@/services/mock/preferencesService";
import type {
  GiftPreferences,
  UpsertGiftPreferencesInput,
  User,
} from "@/types";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function canUseBackend(groupId?: string): boolean {
  if (USE_MOCK_SERVICES || !getAccessToken()) return false;
  return groupId === undefined || UUID_REGEX.test(groupId);
}

interface BackendPreferenceRecord {
  id: string;
  userId: string;
  favoriteColors: string[];
  hobbies: string;
  favoriteCategories: string[];
  loveToReceive: string;
  avoidReceiving: string;
  dietaryNotes: string;
  additionalNotes: string;
  createdAt: string;
  updatedAt: string;
}

function toClientPreferences(
  row: BackendPreferenceRecord | null
): GiftPreferences | null {
  if (!row) return null;
  return {
    userId: row.userId,
    participantId: null,
    favoriteColors: row.favoriteColors ?? [],
    hobbies: row.hobbies ?? "",
    favoriteCategories: row.favoriteCategories ?? [],
    loveToReceive: row.loveToReceive ?? "",
    avoidReceiving: row.avoidReceiving ?? "",
    dietaryNotes: row.dietaryNotes ?? "",
    additionalNotes: row.additionalNotes ?? "",
    updatedAt: row.updatedAt,
  };
}

export async function getMyPreferences(
  userId: string
): Promise<GiftPreferences | null> {
  if (!canUseBackend()) {
    return mockPreferencesService.getMyPreferences(userId);
  }

  const data = await apiClient.requestData<{
    preference: BackendPreferenceRecord | null;
  }>("/preferences/me");
  return toClientPreferences(data.preference);
}

export async function upsertMyPreferences(
  user: User,
  input: UpsertGiftPreferencesInput
): Promise<GiftPreferences> {
  if (!canUseBackend()) {
    return mockPreferencesService.upsertMyPreferences(user, input);
  }

  const payload = {
    favoriteColors: input.favoriteColors,
    hobbies: input.hobbies.trim(),
    favoriteCategories: input.favoriteCategories,
    loveToReceive: input.loveToReceive.trim(),
    avoidReceiving: input.avoidReceiving.trim(),
    dietaryNotes: input.dietaryNotes.trim(),
    additionalNotes: input.additionalNotes.trim(),
  };

  const data = await apiClient.requestData<{
    preference: BackendPreferenceRecord;
  }>("/preferences/me", {
    method: "PUT",
    body: payload,
  });
  return toClientPreferences(data.preference)!;
}

export async function getRecipientPreferencesForGiver(
  giver: User,
  groupId: string
): Promise<GiftPreferences | null> {
  if (!canUseBackend(groupId)) {
    return mockPreferencesService.getRecipientPreferencesForGiver(giver, groupId);
  }

  try {
    const data = await apiClient.requestData<{
      recipientName: string;
      preferences: BackendPreferenceRecord | null;
    }>(`/preferences/groups/${groupId}/recipient`);
    return toClientPreferences(data.preferences);
  } catch {
    return null;
  }
}
