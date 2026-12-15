import type { NextFunction, Request, Response } from "express";
import { importService } from "../services/import.service.js";
import { sendSuccess } from "../utils/api-response.js";
import { AppError } from "../utils/app-error.js";
import { importRowSchema } from "../validators/group.validator.js";
import { ZodError } from "zod";
import type { ImportRow } from "../types/group.types.js";
import { getUserId } from "./group.controller.js";

export const importController = {
  async preview(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = getUserId(req);
      const groupId = String(req.params.groupId);

      if (!req.file) {
        throw new AppError("No file uploaded", 400);
      }

      const result = await importService.preview(
        groupId,
        userId,
        req.file.buffer,
        req.file.mimetype,
      );
      sendSuccess(res, 200, "Import preview generated", result);
    } catch (err) {
      next(err);
    }
  },

  async confirm(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = getUserId(req);
      const groupId = String(req.params.groupId);
      const { rows } = req.body as { rows: unknown[] };

      if (!Array.isArray(rows) || rows.length === 0) {
        throw new AppError("No rows provided to import", 400);
      }

      const validRows: ImportRow[] = [];
      const errors: { rowIndex: number; field: string; message: string }[] = [];

      rows.forEach((row, i) => {
        try {
          const parsed = importRowSchema.parse(row);
          validRows.push({
            rowIndex: i,
            firstName: parsed.firstName,
            lastName: parsed.lastName,
            email: parsed.email,
            phone: parsed.phone,
            gender: parsed.gender,
          });
        } catch (e) {
          if (e instanceof ZodError) {
            e.issues.forEach((issue) => {
              errors.push({
                rowIndex: i,
                field: String(issue.path[0] ?? "row"),
                message: issue.message,
              });
            });
          }
        }
      });

      if (errors.length > 0) {
        throw new AppError(
          "Some rows failed validation",
          400,
          errors.map((e) => ({ field: `row${e.rowIndex}.${e.field}`, message: e.message })),
        );
      }

      const result = await importService.confirm(groupId, userId, validRows);
      sendSuccess(res, 200, "Import completed successfully", result);
    } catch (err) {
      next(err);
    }
  },
};
