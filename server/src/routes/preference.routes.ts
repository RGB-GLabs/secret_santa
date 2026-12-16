import { Router } from "express";
import {
  createMyPreferencesController,
  getMyPreferencesController,
  getRecipientPreferencesController,
  updateMyPreferencesController,
} from "../controllers/preference.controller.js";
import { authenticate } from "../middleware/auth.middleware.js";

const preferenceRouter = Router();

preferenceRouter.use(authenticate);

preferenceRouter.get("/me", getMyPreferencesController);
preferenceRouter.post("/me", createMyPreferencesController);
preferenceRouter.put("/me", updateMyPreferencesController);
preferenceRouter.get(
  "/groups/:groupId/recipient",
  getRecipientPreferencesController,
);

export default preferenceRouter;
