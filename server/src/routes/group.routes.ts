import { Router } from "express";
import { groupController } from "../controllers/group.controller.js";
import { authenticate } from "../middleware/auth.middleware.js";

const groupRouter = Router();

// All group routes require a valid access token
groupRouter.use(authenticate);

// POST   /api/v1/groups              — create a group
groupRouter.post("/", groupController.createGroup);

// GET    /api/v1/groups              — list my groups
groupRouter.get("/", groupController.listMyGroups);

// GET    /api/v1/groups/:groupId     — get a single group
groupRouter.get("/:groupId", groupController.getGroup);

// PATCH  /api/v1/groups/:groupId     — update group name/status/dates etc.
groupRouter.patch("/:groupId", groupController.updateGroup);

// DELETE /api/v1/groups/:groupId     — archive group
groupRouter.delete("/:groupId", groupController.deleteGroup);

// PATCH  /api/v1/groups/:groupId/settings — update group settings
groupRouter.patch("/:groupId/settings", groupController.updateSettings);

export default groupRouter;
