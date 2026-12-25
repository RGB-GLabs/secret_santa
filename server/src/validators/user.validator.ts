import { z } from "zod";
import { passwordSchema } from "./auth.validator.js";

const httpUrlSchema = z
  .string()
  .trim()
  .url("Profile picture must be a valid URL")
  .max(500, "Profile picture URL must not exceed 500 characters")
  .refine((value) => {
    try {
      const parsed = new URL(value);
      return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch {
      return false;
    }
  }, "Profile picture URL must use http or https");

export const updateProfileSchema = z
  .object({
    firstName: z
      .string()
      .trim()
      .min(1, "First name cannot be empty")
      .max(50, "First name must not exceed 50 characters")
      .optional(),
    lastName: z
      .string()
      .trim()
      .min(1, "Last name cannot be empty")
      .max(50, "Last name must not exceed 50 characters")
      .optional(),
    gender: z.enum(["MALE", "FEMALE"], {
      error: "Gender must be Female or Male",
    }).optional(),
    profilePicture: httpUrlSchema.nullable().optional(),
  })
  .strict()
  .refine(
    (data) =>
      data.firstName !== undefined ||
      data.lastName !== undefined ||
      data.gender !== undefined ||
      data.profilePicture !== undefined,
    {
      message: "At least one updatable field (firstName, lastName, gender, profilePicture) is required",
    },
  );

export const changePasswordSchema = z
  .object({
    currentPassword: z
      .string({ error: "Current password is required" })
      .min(1, "Current password is required")
      .max(128),
    newPassword: passwordSchema,
  })
  .strict();

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
