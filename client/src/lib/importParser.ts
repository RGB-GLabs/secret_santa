import Papa from "papaparse";
import * as XLSX from "xlsx";
import type { Gender, ImportRow } from "@/types";
import { GENDER_LABELS } from "@/types/participant";
import { isEmail } from "./utils";

const MAX_FILE_SIZE = 2 * 1024 * 1024; // 2 MB
const ACCEPTED_EXTENSIONS = ["csv", "xlsx", "xls"];

export interface ParsedFileResult {
  rows: Record<string, string>[];
  missingColumns: string[];
  fileName: string;
}

export class ImportError extends Error {}

export function validateFile(file: File): void {
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (!ACCEPTED_EXTENSIONS.includes(extension)) {
    throw new ImportError(
      `Unsupported file type “.${extension}”. Please upload a CSV, XLSX, or XLS file.`
    );
  }
  if (file.size === 0) {
    throw new ImportError("The file is empty. Please choose a file with participant data.");
  }
  if (file.size > MAX_FILE_SIZE) {
    throw new ImportError(
      "The file is too large (over 2 MB). Split it into smaller batches."
    );
  }
}

/** Reads a CSV or Excel file into a list of raw records. */
export async function parseFile(file: File): Promise<ParsedFileResult> {
  const extension = file.name.split(".").pop()?.toLowerCase();

  let records: Record<string, string>[] = [];

  if (extension === "csv") {
    records = await parseCsv(file);
  } else {
    records = (await parseExcel(file)).records;
  }

  if (records.length === 0) {
    throw new ImportError("No data rows were found in the file.");
  }

  const normalized = records.map((record) => normalizeKeys(record));
  const first = normalized[0];
  const missing: string[] = [];
  if (!hasAnyKey(first, ["name"])) missing.push("Name");
  if (!hasAnyKey(first, ["id"])) missing.push("ID");
  if (missing.length > 0) {
    throw new ImportError(
      `The file is missing required column${missing.length > 1 ? "s" : ""}: ${missing.join(
        ", "
      )}. Please include Name, ID and (optionally) Gender, Email, Phone.`
    );
  }

  return { rows: normalized, missingColumns: [], fileName: file.name };
}

function parseCsv(file: File): Promise<Record<string, string>[]> {
  return new Promise((resolve, reject) => {
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (h) => h.trim(),
      complete: (result) => resolve(result.data),
      error: (err: unknown) =>
        reject(
          new ImportError(
            `Could not read the CSV file${err instanceof Error ? `: ${err.message}` : "."}`
          )
        ),
    });
  });
}

async function parseExcel(file: File): Promise<{
  records: Record<string, string>[];
  headers: string[];
}> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: "array" });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) throw new ImportError("The workbook contains no sheets.");
  const sheet = workbook.Sheets[sheetName];
  const records = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: "",
    raw: false,
  });
  return {
    records: records.map((r) => {
      const out: Record<string, string> = {};
      for (const [k, v] of Object.entries(r)) out[k] = String(v ?? "");
      return out;
    }),
    headers: records.length > 0 ? Object.keys(records[0]) : [],
  };
}

const KEY_MAP: Record<string, string> = {
  name: "name",
  fullname: "name",
  "full name": "name",
  participant: "name",
  participantname: "name",
  "participant name": "name",
  "first name": "name",
  firstname: "name",
  id: "id",
  participantid: "id",
  "participant id": "id",
  "id no": "id",
  idno: "id",
  "id number": "id",
  gender: "gender",
  sex: "gender",
  email: "email",
  "e-mail": "email",
  mail: "email",
  phone: "phone",
  phonenumber: "phone",
  "phone number": "phone",
  mobile: "phone",
  telephone: "phone",
  tel: "phone",
};

function normalizeKeys(record: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(record)) {
    const normalized = KEY_MAP[key.trim().toLowerCase()];
    if (normalized) out[normalized] = typeof value === "string" ? value.trim() : String(value ?? "");
  }
  return out;
}

function hasAnyKey(
  record: Record<string, string>,
  keys: string[]
): boolean {
  return keys.some((k) => record[k] !== undefined && record[k] !== "");
}

const GENDER_MAP: Record<string, Gender> = {
  male: "male",
  m: "male",
  man: "male",
  "m.": "male",
  female: "female",
  f: "female",
  woman: "female",
  "f.": "female",
  nonbinary: "non_binary",
  "non binary": "non_binary",
  "non-binary": "non_binary",
  nb: "non_binary",
  other: "other",
  "prefer not to say": "undisclosed",
  undisclosed: "undisclosed",
  "n/a": "undisclosed",
  na: "undisclosed",
  "": "undisclosed",
  "-": "undisclosed",
};

export function normalizeGender(value: string): Gender | null {
  const key = value.trim().toLowerCase();
  if (key in GENDER_MAP) return GENDER_MAP[key];
  return null;
}

/** Validates and annotates rows. `existingIds` are IDs already in the group. */
export function validateRows(
  rows: Record<string, string>[],
  existingIds: string[]
): ImportRow[] {
  const seenInFile = new Map<string, number>();
  const valid: ImportRow[] = [];

  rows.forEach((raw, index) => {
    const rowNumber = index + 2; // +1 for header, +1 for 1-based
    const name = (raw.name ?? "").trim();
    const id = (raw.id ?? "").trim().toUpperCase();
    const rawGender = (raw.gender ?? "").trim();
    const email = (raw.email ?? "").trim();
    const phone = (raw.phone ?? "").trim();

    const errors: string[] = [];

    const genderUnion = normalizeGender(rawGender);
    // Canonical display label once valid; keeps the raw value when invalid
    // so the user can see and fix what they entered.
    const gender = genderUnion ? GENDER_LABELS[genderUnion] : rawGender;

    if (!name) errors.push("Missing name");
    if (!id) errors.push("Missing ID");
    if (genderUnion === null) errors.push(`Invalid gender “${rawGender || "—"}”`);
    if (email && !isEmail(email)) errors.push("Invalid email");
    if (phone && !/^[+\d][\d\s\-()]{6,19}$/.test(phone)) errors.push("Invalid phone");

    const seen = seenInFile.get(id);
    if (id && seen !== undefined) {
      errors.push(`Duplicate ID in file (row ${seen})`);
    } else if (id) {
      seenInFile.set(id, rowNumber);
    }
    if (id && existingIds.includes(id)) errors.push("ID already exists in the group");

    valid.push({
      rowNumber,
      name,
      id,
      gender,
      email,
      phone,
      errors,
    });
  });

  return valid;
}

/** Re-validates a single edited row. */
export function revalidateRow(row: ImportRow, existingIds: string[]): ImportRow {
  const errors: string[] = [];
  if (!row.name.trim()) errors.push("Missing name");
  if (!row.id.trim()) errors.push("Missing ID");
  if (normalizeGender(row.gender) === null) errors.push(`Invalid gender “${row.gender || "—"}”`);
  if (row.email && !isEmail(row.email)) errors.push("Invalid email");
  if (row.phone && !/^[+\d][\d\s\-()]{6,19}$/.test(row.phone)) errors.push("Invalid phone");
  if (row.id.trim() && existingIds.includes(row.id.trim().toUpperCase())) {
    errors.push("ID already exists in the group");
  }
  return { ...row, errors, edited: true };
}

export function rowToImportInput(row: ImportRow): {
  name: string;
  id: string;
  gender: Gender;
  email?: string | null;
  phone?: string | null;
} {
  return {
    name: row.name.trim(),
    id: row.id.trim().toUpperCase(),
    gender: normalizeGender(row.gender) ?? "undisclosed",
    email: row.email || null,
    phone: row.phone || null,
  };
}

/** Builds and downloads the CSV template. */
export function downloadTemplate(backendFormat = false): void {
  const csv = backendFormat
    ? [
        "firstName,lastName,email,phone,gender",
        "Sara,Bekele,sara.b@example.com,+251911000101,FEMALE",
        "Daniel,Tesfaye,daniel.t@example.com,,MALE",
        "Alex,Kim,alex.k@example.com,+251911000103,NON_BINARY",
        "Ruth,Ayele,ruth.a@example.com,+251911000104,UNDISCLOSED",
      ].join("\n")
    : [
        "Name,ID,Gender,Email,Phone",
        "Sara Bekele,IMP-001,Female,sara.b@example.com,+251911000101",
        "Daniel Tesfaye,IMP-002,Male,daniel.t@example.com,",
        "Alex Kim,IMP-003,Non-binary,alex.k@example.com,+251911000103",
        "Ruth Ayele,IMP-004,Prefer not to say,,+251911000104",
        "Michael Tadesse,IMP-005,Other,michael.t@example.com,",
      ].join("\n");

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "secret-santa-participants-template.csv";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
