import { Router } from "express";
import {
  getConversationMessagesController,
  getUnreadChatCountController,
  listConversationsController,
  markConversationReadController,
  sendMessageController,
} from "../controllers/chat.controller.js";
import { requireKeriAuth } from "../middleware/keri-context.middleware.js";

const chatRouter = Router();

chatRouter.use(requireKeriAuth);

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
