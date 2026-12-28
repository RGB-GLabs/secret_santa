import { z } from "zod";

const preferenceFields = {
  favoriteColors: z.array(z.string().trim().min(1).max(40)).max(15),
  hobbies: z.string().trim().max(500),
  favoriteCategories: z.array(z.string().trim().min(1).max(60)).max(15),
  loveToReceive: z.string().trim().max(1000),
  avoidReceiving: z.string().trim().max(1000),
  dietaryNotes: z.string().trim().max(500),
  additionalNotes: z.string().trim().max(1000),
};

export const upsertPreferenceSchema = z.object({
  favoriteColors: preferenceFields.favoriteColors.default([]),
  hobbies: preferenceFields.hobbies.default(""),
  favoriteCategories: preferenceFields.favoriteCategories.default([]),
  loveToReceive: preferenceFields.loveToReceive.default(""),
  avoidReceiving: preferenceFields.avoidReceiving.default(""),
  dietaryNotes: preferenceFields.dietaryNotes.default(""),
  additionalNotes: preferenceFields.additionalNotes.default(""),
});

export const updatePreferenceSchema = z.object({
  favoriteColors: preferenceFields.favoriteColors.optional(),
  hobbies: preferenceFields.hobbies.optional(),
  favoriteCategories: preferenceFields.favoriteCategories.optional(),
  loveToReceive: preferenceFields.loveToReceive.optional(),
  avoidReceiving: preferenceFields.avoidReceiving.optional(),
  dietaryNotes: preferenceFields.dietaryNotes.optional(),
  additionalNotes: preferenceFields.additionalNotes.optional(),
});

export const groupPreferenceParamsSchema = z.object({
  groupId: z.string().trim().min(1, "groupId is required"),
});

export type UpsertPreferenceInput = z.infer<typeof upsertPreferenceSchema>;
export type UpdatePreferenceInput = z.infer<typeof updatePreferenceSchema>;
