import { Router } from "express";
import {
  getConversationMessagesController,
  getUnreadChatCountController,
  listConversationsController,
  markConversationReadController,
  sendMessageController,
} from "../controllers/chat.controller.js";
import { authenticate } from "../middleware/auth.middleware.js";

const chatRouter = Router();

chatRouter.use(authenticate);

chatRouter.get("/conversations", listConversationsController);
chatRouter.get("/unread-count", getUnreadChatCountController);
chatRouter.get(
  "/conversations/:conversationId/messages",
  getConversationMessagesController,
);
chatRouter.post(
  "/conversations/:conversationId/messages",
  sendMessageController,
);
chatRouter.patch(
  "/conversations/:conversationId/read",
  markConversationReadController,
);

export default chatRouter;
