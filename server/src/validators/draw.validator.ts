import { z } from "zod";

export const groupIdParamSchema = z.object({
  groupId: z.string().uuid("Invalid group ID format"),
});

const optionalBooleanQuerySchema = z
  .enum(["true", "false"])
  .optional()
  .transform((val) => {
    if (val === undefined) return undefined;
    return val === "true";
  });

export const readinessQuerySchema = z
  .object({
    maximizeCrossGender: optionalBooleanQuerySchema,
    allowSameGenderFallback: optionalBooleanQuerySchema,
    requirePaidIfEnabled: optionalBooleanQuerySchema,
  })
  .strict();

export const executeDrawBodySchema = z
  .object({
    maximizeCrossGender: z.boolean().optional(),
    allowSameGenderFallback: z.boolean().optional(),
    requirePaidIfEnabled: z.boolean().optional(),
    revealAt: z
      .string()
      .datetime({ message: "revealAt must be a valid ISO-8601 datetime" })
      .transform((value) => new Date(value))
      .nullable()
      .optional(),
  })
  .strict()
  .optional()
  .default({});

export type GroupIdParam = z.infer<typeof groupIdParamSchema>;
export type ReadinessQuery = z.infer<typeof readinessQuerySchema>;
export type ExecuteDrawBody = z.infer<typeof executeDrawBodySchema>;
