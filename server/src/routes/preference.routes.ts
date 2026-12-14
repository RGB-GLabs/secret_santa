import { Router } from "express";
import {
  createMyPreferencesController,
  getMyPreferencesController,
  getRecipientPreferencesController,
  updateMyPreferencesController,
} from "../controllers/preference.controller.js";
import { requireKeriAuth } from "../middleware/keri-context.middleware.js";

const preferenceRouter = Router();

preferenceRouter.use(requireKeriAuth);

preferenceRouter.get("/me", getMyPreferencesController);
preferenceRouter.post("/me", createMyPreferencesController);
preferenceRouter.put("/me", updateMyPreferencesController);
preferenceRouter.get(
  "/groups/:groupId/recipient",
  getRecipientPreferencesController,
);

export default preferenceRouter;
