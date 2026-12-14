export interface GiftPreferences {
  userId: string | null;
  participantId: string | null;
  favoriteColors: string[];
  hobbies: string;
  favoriteCategories: string[];
  loveToReceive: string;
  avoidReceiving: string;
  dietaryNotes: string;
  additionalNotes: string;
  updatedAt: string;
}

export interface UpsertGiftPreferencesInput {
  favoriteColors: string[];
  hobbies: string;
  favoriteCategories: string[];
  loveToReceive: string;
  avoidReceiving: string;
  dietaryNotes: string;
  additionalNotes: string;
}

export const GIFT_CATEGORY_OPTIONS = [
  "Books & Stationery",
  "Coffee & Tea",
  "Tech & Gadgets",
  "Cozy Home & Candles",
  "Fashion & Accessories",
  "Art & Handmade",
  "Games & Puzzles",
  "Treats & Snacks",
] as const;

export const COLOR_SUGGESTIONS = [
  "Wine Red",
  "Forest Green",
  "Cream",
  "Gold",
  "Navy",
  "Charcoal",
  "Terracotta",
  "Sage",
] as const;
