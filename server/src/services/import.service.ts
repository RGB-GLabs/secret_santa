import { read as xlsxRead, utils as xlsxUtils } from "xlsx";
import { ZodError } from "zod";
import { prisma as db } from "../config/database.js";
import { AppError } from "../utils/app-error.js";
import type {
  ImportConfirmResponse,
  ImportPreviewResponse,
  ImportRow,
  ImportRowError,
} from "../types/group.types.js";
import { importRowSchema } from "../validators/group.validator.js";
import { MemberRole } from "../generated/prisma/enums.js";

async function assertAdmin(groupId: string, userId: string): Promise<void> {
  const membership = await db.groupMembership.findUnique({
    where: { groupId_userId: { groupId, userId } },
  });
  if (!membership) throw new AppError("You are not a member of this group", 403);
  if (membership.role !== MemberRole.ADMIN) {
    throw new AppError("Only group admins can manage bulk imports", 403);
  }
}

// ── Helpers ───────────────────────────────────────────────────────────────────

const REQUIRED_COLUMNS = ["firstName", "lastName", "email"] as const;
const GENDER_MAP: Record<string, string> = {
  male: "MALE",
  female: "FEMALE",
  non_binary: "NON_BINARY",
  nonbinary: "NON_BINARY",
  "non-binary": "NON_BINARY",
  undisclosed: "UNDISCLOSED",
  other: "UNDISCLOSED",
};

function normaliseGender(raw: string | undefined): string {
  if (!raw || typeof raw !== "string") return "UNDISCLOSED";
  return GENDER_MAP[raw.trim().toLowerCase()] ?? "UNDISCLOSED";
}

function parseBuffer(buffer: Buffer, _mimetype: string): Record<string, string>[] {
  const workbook = xlsxRead(buffer, { type: "buffer", raw: false });
  const sheet = workbook.Sheets[workbook.SheetNames[0]!];
  if (!sheet) throw new AppError("The uploaded file contains no sheets", 400);
  const rows = xlsxUtils.sheet_to_json<Record<string, string>>(sheet, { defval: "" });
  return rows;
}

function validateHeaders(rows: Record<string, string>[]): void {
  if (rows.length === 0) throw new AppError("The uploaded file contains no data rows", 400);
  const headers = Object.keys(rows[0]!).map((k) => String(k).trim());
  const missing = REQUIRED_COLUMNS.filter(
    (col) => !headers.some((h) => h.trim().toLowerCase() === col.toLowerCase()),
  );
  if (missing.length > 0) {
    throw new AppError(
      `Missing required columns: ${missing.join(", ")}`,
      400,
      missing.map((f) => ({ field: f, message: `Column "${f}" is required` })),
    );
  }
}

function normaliseRow(
  raw: Record<string, string>,
  index: number,
): { data: ImportRow; errors: ImportRowError[] } {
  // Find values case-insensitively
  const get = (key: string): string => {
    const found = Object.entries(raw).find(([k]) => k.trim().toLowerCase() === key.toLowerCase());
    const val = found?.[1];
    if (val === null || val === undefined) return "";
    return String(val).trim();
  };

  const candidate = {
    firstName: get("firstName"),
    lastName: get("lastName"),
    email: get("email"),
    phone: get("phone") || undefined,
    gender: get("gender") || undefined,
  };

  const errors: ImportRowError[] = [];

  try {
    importRowSchema.parse(candidate);
  } catch (e) {
    if (e instanceof ZodError) {
      e.issues.forEach((issue) => {
        errors.push({
          rowIndex: index,
          field: String(issue.path[0] ?? "row"),
          message: issue.message,
        });
      });
    }
  }

  const data: ImportRow = {
    rowIndex: index,
    firstName: candidate.firstName,
    lastName: candidate.lastName,
    email: candidate.email.toLowerCase(),
    phone: candidate.phone,
    gender: candidate.gender,
  };

  return { data, errors };
}

// ── Service ───────────────────────────────────────────────────────────────────

export const importService = {
  async preview(
    groupId: string,
    userId: string,
    buffer: Buffer,
    mimetype: string,
  ): Promise<ImportPreviewResponse> {
    // Verify group exists and caller is a group admin
    const group = await db.group.findUnique({ where: { id: groupId } });
    if (!group) throw new AppError("Group not found", 404);
    await assertAdmin(groupId, userId);

    const rawRows = parseBuffer(buffer, mimetype);
    validateHeaders(rawRows);

    const valid: ImportRow[] = [];
    const duplicatesInFile: ImportRow[] = [];
    const duplicatesInGroup: ImportRow[] = [];
    const errors: ImportRowError[] = [];

    const seenEmails = new Set<string>();

    // Fetch existing emails in group once
    const existingParticipants = await db.participant.findMany({
      where: { groupId },
      select: { email: true },
    });
    const existingEmails = new Set(existingParticipants.map((p) => p.email.toLowerCase()));

    rawRows.forEach((raw, i) => {
      const index = i + 2; // 1-based + header row
      const { data, errors: rowErrors } = normaliseRow(raw, index);

      if (rowErrors.length > 0) {
        errors.push(...rowErrors);
        return;
      }

      const email = data.email;

      if (seenEmails.has(email)) {
        duplicatesInFile.push(data);
        return;
      }
      seenEmails.add(email);

      if (existingEmails.has(email)) {
        duplicatesInGroup.push(data);
        return;
      }

      valid.push(data);
    });

    return {
      valid,
      duplicatesInFile,
      duplicatesInGroup,
      errors,
      totalRows: rawRows.length,
    };
  },

  async confirm(
    groupId: string,
    userId: string,
    rows: ImportRow[],
  ): Promise<ImportConfirmResponse> {
    const group = await db.group.findUnique({ where: { id: groupId } });
    if (!group) throw new AppError("Group not found", 404);
    await assertAdmin(groupId, userId);

    if (rows.length === 0) {
      return { imported: 0, skipped: 0 };
    }

    // Re-check duplicates at commit time (race condition guard)
    const emails = rows.map((r) => r.email.toLowerCase());
    const existing = await db.participant.findMany({
      where: { groupId, email: { in: emails } },
      select: { email: true },
    });
    const existingSet = new Set(existing.map((p) => p.email.toLowerCase()));

    const toInsert = rows.filter((r) => !existingSet.has(r.email.toLowerCase()));
    const skipped = rows.length - toInsert.length;

    if (toInsert.length > 0) {
      await db.participant.createMany({
        data: toInsert.map((r) => ({
          groupId,
          firstName: r.firstName,
          lastName: r.lastName,
          email: r.email.toLowerCase(),
          phone: r.phone ?? null,
          gender: normaliseGender(r.gender),
        })),
        skipDuplicates: true,
      });
    }

    return { imported: toInsert.length, skipped };
  },
};
