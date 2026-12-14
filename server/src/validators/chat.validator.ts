import { z } from "zod";

export const conversationIdParamsSchema = z.object({
  conversationId: z.string().trim().min(1, "conversationId is required"),
});

export const listConversationsQuerySchema = z.object({
  groupId: z.string().trim().min(1).optional(),
});

export const listMessagesQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).default(100),
});

export const sendMessageSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, "Message body cannot be empty")
    .max(2000, "Message cannot exceed 2000 characters"),
});

export type SendMessageInput = z.infer<typeof sendMessageSchema>;
