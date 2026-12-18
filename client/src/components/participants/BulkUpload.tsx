import { useRef, useState, type DragEvent } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileUp,
  Upload,
  X,
} from "lucide-react";
import type { Group, ImportRow } from "@/types";
import { GENDER_LABELS } from "@/types/participant";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useGroupStore } from "@/stores/groupStore";
import { toast } from "@/stores/toastStore";
import * as participantApiService from "@/services/api/participantService";
import {
  ImportError,
  downloadTemplate,
  normalizeGender,
  parseFile,
  revalidateRow,
  rowToImportInput,
  validateFile,
  validateRows,
} from "@/lib/importParser";
import { cn } from "@/lib/utils";

type PreviewFilter = "all" | "valid" | "invalid";

interface BulkUploadProps {
  group: Group;
  existingIds: string[];
  onImported: (count: number) => void;
}

export function BulkUpload({ group, existingIds, onImported }: BulkUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [filter, setFilter] = useState<PreviewFilter>("all");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [importing, setImporting] = useState(false);
  const [imported, setImported] = useState(false);
  const [importedCount, setImportedCount] = useState(0);

  const bulkImport = useGroupStore((s) => s.bulkImport);
  const refresh = useGroupStore((s) => s.refresh);
  const useBackend = participantApiService.canUseParticipantBackend(group.id);

  const validRows = rows.filter((r) => r.errors.length === 0);
  const invalidRows = rows.filter((r) => r.errors.length > 0);
  const duplicateRows = rows.filter((r) =>
    r.errors.some((e) => e.startsWith("Duplicate"))
  );

  const visibleRows = rows.filter((r) =>
    filter === "valid"
      ? r.errors.length === 0
      : filter === "invalid"
        ? r.errors.length > 0
        : true
  );

  const mapBackendPreviewToRows = (
    preview: participantApiService.ImportPreviewResponse
  ): ImportRow[] => {
    const toRow = (
      r: participantApiService.BackendImportRow,
      errors: string[]
    ): ImportRow => {
      const genderUnion = normalizeGender(r.gender ?? "") ?? "undisclosed";
      return {
        rowNumber: r.rowIndex,
        name: `${r.firstName} ${r.lastName}`.trim(),
        id: r.email,
        gender: GENDER_LABELS[genderUnion],
        email: r.email,
        phone: r.phone ?? "",
        errors,
      };
    };

    const groupedErrors = new Map<number, string[]>();
    for (const err of preview.errors) {
      const list = groupedErrors.get(err.rowIndex) ?? [];
      list.push(err.message);
      groupedErrors.set(err.rowIndex, list);
    }

    const mapped: ImportRow[] = [
      ...preview.valid.map((r) => toRow(r, [])),
      ...preview.duplicatesInFile.map((r) =>
        toRow(r, ["Duplicate email in file"])
      ),
      ...preview.duplicatesInGroup.map((r) =>
        toRow(r, ["Duplicate email already in group"])
      ),
      ...Array.from(groupedErrors.entries()).map(([rowIndex, msgs]) => ({
        rowNumber: rowIndex,
        name: "",
        id: "",
        gender: GENDER_LABELS.undisclosed,
        email: "",
        phone: "",
        errors: msgs,
      })),
    ];

    return mapped.sort((a, b) => a.rowNumber - b.rowNumber);
  };

  const handleFiles = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;

    setParsing(true);
    setImported(false);
    setImportedCount(0);
    setRows([]);
    try {
      validateFile(file);

      let validated: ImportRow[];
      let resolvedFileName = file.name;

      if (useBackend) {
        const preview = await participantApiService.importPreview(group.id, file);
        validated = mapBackendPreviewToRows(preview);
      } else {
        const result = await parseFile(file);
        resolvedFileName = result.fileName;
        const ids = [...existingIds];
        const participants = useGroupStore
          .getState()
          .participants.filter(
            (p) => p.groupId === group.id && p.registrationStatus !== "left"
          );
        const current = participants.map((p) => p.participantId.toUpperCase());
        validated = validateRows(result.rows, current.length ? current : ids);
      }

      setRows(validated);
      setFileName(resolvedFileName);
      const valid = validated.filter((r) => r.errors.length === 0).length;
      const invalid = validated.length - valid;
      toast.info(
        "File processed",
        `${valid} valid and ${invalid} invalid row${invalid === 1 ? "" : "s"} found.`
      );
    } catch (err) {
      toast.error(
        "Could not read file",
        err instanceof ImportError || err instanceof Error
          ? err.message
          : "Please check the file and try again."
      );
    } finally {
      setParsing(false);
    }
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    void handleFiles(e.dataTransfer.files);
  };

  const editRow = (index: number, patch: Partial<ImportRow>) => {
    setRows((prev) =>
      prev.map((row, i) => (i === index ? { ...row, ...patch } : row))
    );
  };

  const commitRow = (index: number) => {
    setRows((prev) =>
      prev.map((row, i) =>
        i === index ? revalidateRow(row, existingIds) : row
      )
    );
  };

  const doImport = async () => {
    setImporting(true);
    try {
      const result = await bulkImport(
        group.id,
        validRows.map(rowToImportInput)
      );
      setImportedCount(result.importedCount);
      setImported(true);
      onImported(result.importedCount);
      await refresh();
      if (result.skippedCount > 0) {
        toast.info(
          "Some rows were skipped",
          `${result.skippedCount} row${result.skippedCount === 1 ? "" : "s"} skipped — duplicate records.`
        );
      }
    } catch (err) {
      toast.error(
        "Import failed",
        err instanceof Error ? err.message : "Please try again."
      );
    } finally {
      setImporting(false);
      setConfirmOpen(false);
    }
  };

  const reset = () => {
    setRows([]);
    setFileName(null);
    setImported(false);
    setImportedCount(0);
    setFilter("all");
    if (inputRef.current) inputRef.current.value = "";
  };

  return (
    <div className="rounded-2xl border border-beige-dark/60 bg-white/60 shadow-soft">
      <div className="border-b border-beige-dark/50 bg-beige/30 px-6 py-5">
        <h2 className="font-display text-lg font-semibold text-charcoal">
          Bulk upload participants
        </h2>
        <p className="mt-0.5 text-sm text-charcoal-soft">
          Import many participants at once from a CSV or Excel file.
        </p>
      </div>

      <div className="space-y-5 p-6">
        {/* Instructions + template */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-xs leading-relaxed text-charcoal-soft">
            <p>
              Expected columns:{" "}
              {useBackend ? (
                <>
                  <strong className="text-charcoal">firstName</strong>,{" "}
                  <strong className="text-charcoal">lastName</strong>,{" "}
                  <strong className="text-charcoal">email</strong> (required), phone,
                  gender (optional).
                </>
              ) : (
                <>
                  <strong className="text-charcoal">Name</strong>,{" "}
                  <strong className="text-charcoal">ID</strong> (required), Gender,
                  Email, Phone (optional).
                </>
              )}{" "}
              Gender accepts: Male, Female, Non-binary, Other, Prefer not to say.
            </p>
            <p className="mt-1">
              CSV, XLSX, or XLS · up to {useBackend ? "5 MB" : "2 MB"} ·{" "}
              {useBackend ? "emails" : "IDs"} must be unique.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            icon={<Download size={14} />}
            onClick={() => {
              downloadTemplate(useBackend);
              toast.info("Template downloaded", "Fill it in and upload it below.");
            }}
          >
            Download template
          </Button>
        </div>

        {/* Drop zone / result */}
        {rows.length === 0 ? (
          <div
            role="button"
            tabIndex={0}
            aria-label="Upload participants file"
            onClick={() => inputRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") inputRef.current?.click();
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={onDrop}
            className={cn(
              "flex cursor-pointer flex-col items-center gap-3 rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-colors",
              dragOver
                ? "border-wine bg-wine/5"
                : "border-beige-dark bg-cream/60 hover:border-wine/50"
            )}
          >
            <input
              ref={inputRef}
              type="file"
              accept=".csv,.xlsx,.xls"
              className="sr-only"
              onChange={(e) => void handleFiles(e.target.files)}
            />
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-wine/10 text-wine">
              {parsing ? (
                <FileUp size={26} className="animate-pulse" aria-hidden="true" />
              ) : (
                <Upload size={26} aria-hidden="true" />
              )}
            </span>
            {parsing ? (
              <p className="text-sm font-medium text-charcoal">Reading your file…</p>
            ) : (
              <>
                <p className="text-sm font-medium text-charcoal">
                  Drag &amp; drop your file here, or click to browse
                </p>
                <p className="text-xs text-charcoal-soft">
                  Supported: .csv, .xlsx, .xls — up to 2 MB
                </p>
              </>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {/* File summary */}
            <div className="flex flex-col gap-3 rounded-xl border border-beige-dark/60 bg-cream/60 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-forest/10 text-forest">
                  <FileSpreadsheet size={18} aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-medium text-charcoal">{fileName}</p>
                  <p className="text-xs text-charcoal-soft">
                    {rows.length} rows · {validRows.length} valid ·{" "}
                    {invalidRows.length} invalid
                    {duplicateRows.length > 0 && ` · ${duplicateRows.length} duplicate`}
                  </p>
                </div>
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={reset}
                  disabled={imported}
                >
                  <X size={14} aria-hidden="true" />
                  Clear
                </Button>
                <Button
                  size="sm"
                  disabled={validRows.length === 0 || imported}
                  onClick={() => setConfirmOpen(true)}
                >
                  Import {validRows.length} participant
                  {validRows.length === 1 ? "" : "s"}
                </Button>
              </div>
            </div>

            {imported && (
              <div
                role="status"
                className="flex items-center gap-2.5 rounded-xl border border-forest/25 bg-forest/5 px-4 py-3 text-sm text-forest"
              >
                <CheckCircle2 size={16} aria-hidden="true" />
                Imported {importedCount} participant
                {importedCount === 1 ? "" : "s"} into “{group.name}”. Clear and
                upload a new file to import more — re-importing the same IDs is
                blocked to prevent duplicates.
              </div>
            )}

            {/* Filters */}
            <div className="flex gap-1.5" role="group" aria-label="Filter preview rows">
              {(
                [
                  ["all", `All (${rows.length})`],
                  ["valid", `Valid (${validRows.length})`],
                  ["invalid", `Invalid (${invalidRows.length})`],
                ] as [PreviewFilter, string][]
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setFilter(value)}
                  aria-pressed={filter === value}
                  className={cn(
                    "rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors",
                    filter === value
                      ? "border-wine bg-wine text-cream"
                      : "border-beige-dark bg-cream text-charcoal-soft hover:border-wine/50"
                  )}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Preview table (editable) */}
            <div className="overflow-x-auto rounded-xl border border-beige-dark/60 bg-white/50">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="border-b border-beige-dark/60 bg-beige/30 text-xs uppercase tracking-wide text-charcoal-soft">
                  <tr>
                    <th className="px-3 py-2.5">Row</th>
                    <th className="px-3 py-2.5">Name</th>
                    <th className="px-3 py-2.5">ID</th>
                    <th className="px-3 py-2.5">Gender</th>
                    <th className="px-3 py-2.5">Email</th>
                    <th className="px-3 py-2.5">Phone</th>
                    <th className="px-3 py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-beige-dark/40">
                  {visibleRows.map((row) => {
                    const index = rows.indexOf(row);
                    const invalid = row.errors.length > 0;
                    return (
                      <tr
                        key={`${row.rowNumber}-${index}`}
                        className={cn(invalid ? "bg-wine/[0.04]" : "")}
                      >
                        <td className="px-3 py-2 text-xs text-charcoal-faint">
                          {row.rowNumber}
                        </td>
                        <td className="px-1 py-1.5 min-w-[10rem]">
                          <input
                            value={row.name}
                            aria-label={`Name in row ${row.rowNumber}`}
                            onChange={(e) => editRow(index, { name: e.target.value })}
                            onBlur={() => commitRow(index)}
                            className={inputClass(invalid && !row.name)}
                          />
                        </td>
                        <td className="px-1 py-1.5 min-w-[7rem]">
                          <input
                            value={row.id}
                            aria-label={`ID in row ${row.rowNumber}`}
                            onChange={(e) => editRow(index, { id: e.target.value })}
                            onBlur={() => commitRow(index)}
                            className={cn(
                              "font-mono text-xs",
                              inputClass(invalid && !row.id)
                            )}
                          />
                        </td>
                        <td className="px-1 py-1.5 min-w-[9rem]">
                          <select
                            value={
                              Object.values(GENDER_LABELS).includes(row.gender)
                                ? row.gender
                                : "__invalid__"
                            }
                            aria-label={`Gender in row ${row.rowNumber}`}
                            onChange={(e) => editRow(index, { gender: e.target.value })}
                            onBlur={() => commitRow(index)}
                            className={cn(
                              "w-full rounded-lg border bg-white/70 px-2 py-1.5 text-xs",
                              invalid && row.gender && "border-wine/60"
                            )}
                          >
                            <option value="">—</option>
                            {Object.entries(GENDER_LABELS).map(([value, label]) => (
                              <option key={value} value={label}>
                                {label}
                              </option>
                            ))}
                            <option value="__invalid__">
                              {row.gender ? `${row.gender} (invalid)` : "Invalid"}
                            </option>
                          </select>
                        </td>
                        <td className="px-1 py-1.5 min-w-[11rem]">
                          <input
                            value={row.email}
                            aria-label={`Email in row ${row.rowNumber}`}
                            onChange={(e) => editRow(index, { email: e.target.value })}
                            onBlur={() => commitRow(index)}
                            className={cn(
                              "text-xs",
                              inputClass(!!(row.email && invalid))
                            )}
                          />
                        </td>
                        <td className="px-1 py-1.5 min-w-[9rem]">
                          <input
                            value={row.phone}
                            aria-label={`Phone in row ${row.rowNumber}`}
                            onChange={(e) => editRow(index, { phone: e.target.value })}
                            onBlur={() => commitRow(index)}
                            className={cn(
                              "text-xs",
                              inputClass(!!(row.phone && invalid))
                            )}
                          />
                        </td>
                        <td className="px-3 py-2">
                          {invalid ? (
                            <span
                              className="flex items-start gap-1.5 text-xs text-wine"
                              role="alert"
                            >
                              <AlertTriangle size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
                              <span>{row.errors.join(" · ")}</span>
                            </span>
                          ) : (
                            <span className="flex items-center gap-1.5 text-xs text-forest">
                              <CheckCircle2 size={13} aria-hidden="true" />
                              Valid
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-charcoal-faint">
              You can edit any cell — changes are re-validated as you leave the
              field. Only valid rows will be imported.
            </p>
          </div>
        )}
      </div>

      {/* Import confirmation */}
      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={doImport}
        title="Import participants"
        confirmLabel={`Import ${validRows.length}`}
        loading={importing}
        message={
          <>
            <dl className="space-y-1.5">
              <SummaryRow label="Total rows" value={rows.length} />
              <SummaryRow label="Valid rows" value={validRows.length} tone="forest" />
              <SummaryRow label="Invalid rows (skipped)" value={invalidRows.length} tone="wine" />
              <SummaryRow label="Duplicate rows" value={duplicateRows.length} />
              <SummaryRow
                label="Participants to import"
                value={validRows.length}
                tone="charcoal"
              />
            </dl>
            <p className="mt-3">
              Only valid records will be added to “{group.name}”.
            </p>
          </>
        }
      />
    </div>
  );
}

function inputClass(hasError: boolean): string {
  return cn(
    "w-full rounded-lg border bg-white/70 px-2 py-1.5 text-sm focus:outline-none",
    hasError ? "border-wine/70" : "border-transparent hover:border-beige-dark"
  );
}

function SummaryRow({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone?: "forest" | "wine" | "charcoal";
}) {
  const colors = {
    forest: "text-forest",
    wine: "text-wine",
    charcoal: "text-charcoal",
  };
  return (
    <div className="flex justify-between gap-6">
      <dt className="text-charcoal-soft">{label}</dt>
      <dd className={`font-semibold ${tone ? colors[tone] : "text-charcoal"}`}>
        {value}
      </dd>
    </div>
  );
}
