import type { NextFunction, Request, Response } from "express";
import { chatService } from "../services/chat.service.js";
import { emitNewChatMessage } from "../sockets/index.js";
import { sendSuccess } from "../utils/api-response.js";
import { AppError } from "../utils/app-error.js";
import {
  conversationIdParamsSchema,
  listConversationsQuerySchema,
  listMessagesQuerySchema,
  sendMessageSchema,
} from "../validators/chat.validator.js";

function requireActorId(req: Request): string {
  if (!req.user?.id) {
    throw new AppError("Authentication required", 401);
  }
  return req.user.id;
}

export async function listConversationsController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireActorId(req);
    const { groupId } = listConversationsQuerySchema.parse(req.query);
    const conversations = await chatService.listConversations(userId, groupId);
    sendSuccess(res, 200, "Conversations retrieved", { conversations });
  } catch (err) {
    next(err);
  }
}

export async function getUnreadChatCountController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireActorId(req);
    const unreadCount = await chatService.getTotalUnreadCount(userId);
    sendSuccess(res, 200, "Unread chat count retrieved", { unreadCount });
  } catch (err) {
    next(err);
  }
}

export async function getConversationMessagesController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireActorId(req);
    const { conversationId } = conversationIdParamsSchema.parse(req.params);
    const { limit } = listMessagesQuerySchema.parse(req.query);
    const result = await chatService.getMessages(userId, conversationId, limit);
    sendSuccess(res, 200, "Messages retrieved", result);
  } catch (err) {
    next(err);
  }
}

export async function sendMessageController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireActorId(req);
    const { conversationId } = conversationIdParamsSchema.parse(req.params);
    const { body } = sendMessageSchema.parse(req.body);
    const result = await chatService.sendMessage(userId, conversationId, body);

    emitNewChatMessage({
      senderUserId: userId,
      peerUserId: result.peerUserId,
      senderView: result.senderView,
      peerView: result.peerView,
    });

    sendSuccess(res, 201, "Message sent", { message: result.senderView });
  } catch (err) {
    next(err);
  }
}

export async function markConversationReadController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireActorId(req);
    const { conversationId } = conversationIdParamsSchema.parse(req.params);
    const result = await chatService.markAsRead(userId, conversationId);
    sendSuccess(res, 200, "Conversation marked as read", result);
  } catch (err) {
    next(err);
  }
}
