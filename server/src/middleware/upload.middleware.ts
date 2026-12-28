import type { NextFunction, Request, Response } from "express";
import multer from "multer";
import { env } from "../config/env.js";
import { AppError } from "../utils/app-error.js";

const ALLOWED_IMAGE_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

const avatarUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.MAX_AVATAR_SIZE_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, callback) => {
    if (!ALLOWED_IMAGE_MIME_TYPES.has(file.mimetype.toLowerCase())) {
      callback(new AppError("Profile picture must be a PNG, JPG, or WebP image.", 400));
      return;
    }
    callback(null, true);
  },
});

const maxAvatarMb = Math.max(1, Math.round((env.MAX_AVATAR_SIZE_BYTES / (1024 * 1024)) * 10) / 10);

export function uploadAvatarImage(req: Request, res: Response, next: NextFunction): void {
  avatarUpload.single("avatar")(req, res, (error: unknown) => {
    if (error instanceof multer.MulterError) {
      if (error.code === "LIMIT_FILE_SIZE") {
        next(new AppError(`Profile picture must be ${maxAvatarMb} MB or smaller.`, 400));
        return;
      }
      next(new AppError("Invalid profile picture upload.", 400));
      return;
    }

    if (error) {
      next(error);
      return;
    }

    if (!req.file) {
      next(new AppError("Choose an image file to upload as your profile picture.", 400));
      return;
    }

    next();
  });
}
