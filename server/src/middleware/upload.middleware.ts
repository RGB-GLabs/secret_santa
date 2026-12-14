import type { NextFunction, Request, Response } from "express";
import multer, { MulterError } from "multer";
import { AppError } from "../utils/app-error.js";

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_MIMETYPES = new Set([
  "text/csv",
  "application/csv",
  "application/vnd.ms-excel",                                          // .xls
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", // .xlsx
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE_BYTES },
  fileFilter(_req, file, cb) {
    if (ALLOWED_MIMETYPES.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new AppError("Only CSV and Excel files are accepted (.csv, .xls, .xlsx)", 400));
    }
  },
});

/**
 * Middleware that accepts a single file under the field name "file".
 * Rejects files over 5 MB or with an unsupported MIME type.
 */
export function uploadSingleFile(req: Request, res: Response, next: NextFunction): void {
  upload.single("file")(req, res, (err) => {
    if (err instanceof MulterError) {
      if (err.code === "LIMIT_FILE_SIZE") {
        return next(new AppError("File size exceeds the 5 MB limit", 400));
      }
      return next(new AppError(`File upload error: ${err.message}`, 400));
    }
    if (err) {
      return next(err);
    }
    next();
  });
}
