import { Router } from "express";
import * as userController from "../controllers/user.controller.js";
import { authenticate } from "../middleware/auth.middleware.js";
import { validateBody } from "../middleware/validate.middleware.js";
import { avatarUploadLimiter } from "../middleware/rate-limit.middleware.js";
import { uploadAvatarImage } from "../middleware/upload.middleware.js";
import { changePasswordSchema, updateProfileSchema } from "../validators/user.validator.js";

const userRouter = Router();

userRouter.use(authenticate);

userRouter.get("/me", userController.getMe);
userRouter.patch("/me", validateBody(updateProfileSchema), userController.updateMe);
userRouter.post(
  "/me/avatar",
  avatarUploadLimiter,
  uploadAvatarImage,
  userController.uploadAvatar,
);
userRouter.patch(
  "/me/password",
  validateBody(changePasswordSchema),
  userController.changeMyPassword,
);

export default userRouter;
