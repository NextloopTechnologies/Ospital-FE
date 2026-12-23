// Rules of the Documents tab: what can be chosen, what can upload, the checks, the filters and the paging.
import { COMMENT_FILE_ACCEPT, COMMENT_FILE_EXTENSIONS, COMMENT_MAX_FILE_BYTES } from "@/lib/commentAttachments";
import { DOCUMENT_STAGE_LABELS } from "@/lib/claimWorkflow";
import { MAX_FILES_PER_UPLOAD } from "@/services/files";
import type { ClaimDocument, DocumentStage } from "@/types/claimDetail";
import type { DocumentCheck, PendingFile } from "@/types/claimDocuments";

export const DOCUMENTS_ACCEPT = COMMENT_FILE_ACCEPT;
export const MAX_BATCH_FILES = MAX_FILES_PER_UPLOAD;
export const PAGE_SIZE = 6;

export const DROP_TITLE = "Drop files here";
export const DROP_HELP =
  "Pick many files at once, of different types: PDF, JPG, PNG, Word (DOC, DOCX) and Excel (XLS, XLSX). Up to 20 files in one upload.";
export const STAGE_HELP = "Stage is required for every file. Document type is optional: it is suggested from the page and can be changed.";
export const BUILD_HELP = "Puts the uploaded papers in the order TPA One asks for. No paper is written or changed.";
export const STAGE_NEEDED_TEXT = "Choose a stage to upload this file.";
export const NO_DOCUMENTS_MESSAGE = "No documents yet";

export const STAGE_OPTIONS: DocumentStage[] = ["PRE_AUTH", "QUERY", "ENHANCEMENT", "DISCHARGE"];

export const DOCUMENT_TYPE_OPTIONS = [
  "Pre-auth form",
  "ICP",
  "Clinic paper",
  "Current investigation",
  "Past investigation",
  "Medical report",
  "Investigation report",
  "Operation notes",
  "Discharge summary",
  "Final bill",
  "Reply letter",
  "Consent form",
  "Other",
];

// ── choosing files ─────────────────────────────────────────────────────────

const extensionOf = (name: string) => {
  const dot = name.lastIndexOf(".");
  return dot === -1 ? "" : name.slice(dot).toLowerCase();
};

const sameFile = (a: File, b: File) => a.name === b.name && a.size === b.size && a.lastModified === b.lastModified;

export type SelectionResult = { accepted: File[]; errors: string[]; duplicates: string[] };

/**
 * Checks a selection before anything is added to the list. One bad file, or too many files, refuses the whole selection,
 * so nothing is added silently. A file already waiting in the list is skipped and named.
 */
export function checkSelection(chosen: File[], pending: PendingFile[]): SelectionResult {
  const errors: string[] = [];
  const duplicates: string[] = [];
  const accepted: File[] = [];
  const waiting = pending.filter((p) => p.state !== "uploaded");

  for (const file of chosen) {
    if (!COMMENT_FILE_EXTENSIONS.includes(extensionOf(file.name))) errors.push(`${file.name}: this file type is not supported.`);
    else if (file.size === 0) errors.push(`${file.name}: the file is empty.`);
    else if (file.size > COMMENT_MAX_FILE_BYTES) errors.push(`${file.name}: the file is larger than ${COMMENT_MAX_FILE_BYTES / (1024 * 1024)} MB.`);
    else if ([...waiting.map((p) => p.file), ...accepted].some((f) => sameFile(f, file))) duplicates.push(file.name);
    else accepted.push(file);
  }
  if (waiting.length + accepted.length > MAX_BATCH_FILES) errors.push(`Up to ${MAX_BATCH_FILES} files can be chosen in one upload.`);
  return errors.length > 0 ? { accepted: [], errors, duplicates } : { accepted, errors, duplicates };
}

/** A starting value for the optional document type, read from the file name. null shows as "Not set". */
export function suggestDocumentType(fileName: string): string | null {
  const name = fileName.toLowerCase().replace(/[_\s]+/g, "-");
  const rules: [RegExp, string][] = [
    [/discharge-?summary/, "Discharge summary"],
    [/final-?bill/, "Final bill"],
    [/operation|ot-notes/, "Operation notes"],
    [/reply/, "Reply letter"],
    [/pre-?auth/, "Pre-auth form"],
    [/consent/, "Consent form"],
    [/clinic/, "Clinic paper"],
    [/lab|blood|x-?ray|ecg|scan-report|investigation/, "Current investigation"],
    [/medical-report/, "Medical report"],
  ];
  return rules.find(([pattern]) => pattern.test(name))?.[1] ?? null;
}

export function fileTypeLabel(fileName: string): string {
  const ext = extensionOf(fileName).slice(1);
  if (ext === "doc" || ext === "docx") return "Word";
  if (ext === "xls" || ext === "xlsx") return "Excel";
  if (ext === "jpeg") return "JPG";
  return ext ? ext.toUpperCase() : "File";
}

export function formatFileSize(bytes: number | null | undefined): string | null {
  if (typeof bytes !== "number" || !Number.isFinite(bytes) || bytes < 0) return null;
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** "PDF · 1.2 MB", or just the type when the size is not known. */
export const fileMeta = (fileName: string, size: number | null | undefined) =>
  [fileTypeLabel(fileName), formatFileSize(size)].filter(Boolean).join(" · ");

// ── the pending list ───────────────────────────────────────────────────────

/** A row may upload only with a stage, and only while it is waiting or after a failure. */
export const isUploadable = (p: PendingFile) => p.stage !== null && (p.state === "pending" || p.state === "failed");

export const needsStage = (p: PendingFile) => p.stage === null && (p.state === "pending" || p.state === "failed");

/** Sets the stage of every row still waiting. Rows whose stage the person picked are kept unless `force` is set. */
export function applyStageToAll(files: PendingFile[], stage: DocumentStage, force = false): PendingFile[] {
  return files.map((p) =>
    p.state === "uploaded" || p.state === "uploading" || (!force && p.stageChosen) ? p : { ...p, stage, stageChosen: false },
  );
}

/** True when some waiting row keeps its own stage, different from the one set for all. */
export const hasOwnStages = (files: PendingFile[], stage: DocumentStage) =>
  files.some((p) => p.stageChosen && p.stage !== stage && (p.state === "pending" || p.state === "failed"));

export function batchSummary(files: PendingFile[]): string {
  const uploaded = files.filter((p) => p.state === "uploaded").length;
  const uploading = files.filter((p) => p.state === "uploading").length;
  const attention = files.filter((p) => needsStage(p) || (p.state === "failed" && p.stage !== null)).length;
  return [
    `${files.length} ${files.length === 1 ? "file" : "files"} chosen`,
    `${uploaded} uploaded`,
    `${uploading} uploading`,
    `${attention} need attention`,
  ].join(" · ");
}

// ── checks before sending ──────────────────────────────────────────────────

export type RequiredPaper = { label: string; documentType: string; namePattern: RegExp };
export type CheckRules = {
  /** papers the insurer asks for with this procedure, each reported on its own when missing */
  procedurePapers: { label: string; documentType: string; namePattern: RegExp; reason: string }[];
  /** papers that together make up the basic file */
  basicPapers: RequiredPaper[];
  /** what the AI noticed on a paper; the paper is not Ready while this stands */
  findings: { documentId: string; text: string }[];
};

const matches = (doc: ClaimDocument, paper: { documentType: string; namePattern: RegExp }) =>
  doc.documentType === paper.documentType || paper.namePattern.test(doc.fileName.toLowerCase());

const listed = (words: string[]) => (words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`);
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** The checks, worked out from the documents on the claim, so they change as soon as a document does. */
export function buildChecks(documents: ClaimDocument[], rules: CheckRules): DocumentCheck[] {
  if (documents.length === 0) return [];
  const checks: DocumentCheck[] = [];
  const flagged = new Set(rules.findings.map((f) => f.documentId));

  for (const paper of rules.procedurePapers) {
    if (!documents.some((d) => matches(d, paper)))
      checks.push({ id: `missing-${paper.documentType}`, status: "missing", source: "auto", text: `${paper.label}. ${paper.reason}` });
  }
  const missingBasic = rules.basicPapers.filter((paper) => !documents.some((d) => matches(d, paper)));
  if (missingBasic.length > 0)
    checks.push({ id: "missing-basic", status: "missing", source: "auto", text: `${capital(listed(missingBasic.map((p) => p.label)))}.` });

  for (const finding of rules.findings) {
    const doc = documents.find((d) => d.id === finding.documentId);
    if (doc)
      checks.push({ id: `finding-${doc.id}`, status: "check", source: "ai", text: "The patient name on ", document: { id: doc.id, fileName: doc.fileName }, after: finding.text });
  }

  // present and with nothing left to look at
  const ready = [...rules.basicPapers, ...rules.procedurePapers].filter((paper) => documents.some((d) => matches(d, paper) && !flagged.has(d.id)));
  if (ready.length > 0) checks.push({ id: "ready", status: "ready", source: "auto", text: `${capital(listed(ready.map((p) => p.label)))}.` });
  return checks;
}

/** Document references in the insurer's order; papers of a kind the order does not name go last, oldest first. */
export function orderForClaimFile(documents: ClaimDocument[], order: string[]): string[] {
  const rank = (doc: ClaimDocument) => {
    const index = order.indexOf(doc.documentType ?? "");
    return index === -1 ? order.length : index;
  };
  const time = (doc: ClaimDocument) => (doc.date ? new Date(doc.date).getTime() || 0 : 0);
  return [...documents].sort((a, b) => rank(a) - rank(b) || time(a) - time(b)).map((d) => d.id);
}

// ── the uploaded table ─────────────────────────────────────────────────────

export type StageFilter = DocumentStage | "ALL";

export const filterChips = (documents: ClaimDocument[]): { key: StageFilter; label: string; count: number }[] => [
  { key: "ALL", label: "All", count: documents.length },
  ...STAGE_OPTIONS.map((stage) => ({ key: stage as StageFilter, label: DOCUMENT_STAGE_LABELS[stage], count: documents.filter((d) => d.stage === stage).length })),
];

export const filterByStage = (documents: ClaimDocument[], filter: StageFilter) =>
  filter === "ALL" ? documents : documents.filter((d) => d.stage === filter);
