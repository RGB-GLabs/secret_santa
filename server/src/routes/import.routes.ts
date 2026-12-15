import { Router } from "express";
import { importController } from "../controllers/import.controller.js";
import { authenticate } from "../middleware/auth.middleware.js";
import { uploadSingleFile } from "../middleware/upload.middleware.js";

// Mounted at /api/v1/groups — routes include :groupId prefix.

const importRouter = Router();

// All import routes require a valid access token
importRouter.use(authenticate);

// POST /api/v1/groups/:groupId/import/preview  — upload file and get a dry-run preview
importRouter.post("/:groupId/import/preview", uploadSingleFile, importController.preview);

// POST /api/v1/groups/:groupId/import/confirm  — commit the validated rows (JSON body)
importRouter.post("/:groupId/import/confirm", importController.confirm);

export default importRouter;
