// Shared rules for the Add New Claim draft: which fields exist, which are required, when a value counts as
// filled, and how fields extracted by the AI chat are merged into the form state. Pure functions, no React.
// Fill Form and AI Chat both read and write the same `claimInputs` object, so everything here works on that object.

export const PAYER_TYPES = ["Insurance (TPA)", "PM-JAY", "Cash"];
export const ADMISSION_TYPES = ["Emergency", "Planned"];
export const ROOM_CATEGORIES = ["General ward", "Semi-private", "Private", "ICU"];
export const DEFAULT_ROOM = "General ward";

/**
 * Form fields that exist in the claim form state but are NOT part of the claim API payload today.
 * They are removed before the claim is sent (see omitUiOnly), so the existing payload does not change.
 */
export const UI_ONLY_KEYS = ["payerType", "policyNumber", "admissionType", "roomCategory", "patientNameDraft"] as const;

export function omitUiOnly<T extends Record<string, any>>(inputs: T): Omit<T, (typeof UI_ONLY_KEYS)[number]> {
  const copy: Record<string, any> = { ...inputs };
  for (const key of UI_ONLY_KEYS) delete copy[key];
  return copy as Omit<T, (typeof UI_ONLY_KEYS)[number]>;
}

export type DraftKey =
  | "patient"
  | "doctor"
  | "payerType"
  | "policyNumber"
  | "admissionType"
  | "admittedOn"
  | "diagnosis"
  | "tpa"
  | "insuranceCompany"
  | "room"
  | "estimate";

export type DraftField = { key: DraftKey; label: string; required: boolean };

/** Order of the "Captured so far" list: the seven required fields, then the optional ones. */
export const DRAFT_FIELDS: DraftField[] = [
  { key: "patient", label: "Patient", required: true },
  { key: "doctor", label: "Doctor", required: true },
  { key: "payerType", label: "Payer type", required: true },
  { key: "policyNumber", label: "Policy / beneficiary no.", required: true },
  { key: "admissionType", label: "Admission type", required: true },
  { key: "admittedOn", label: "Admitted on", required: true },
  { key: "diagnosis", label: "Diagnosis", required: true },
  { key: "tpa", label: "TPA", required: false },
  { key: "insuranceCompany", label: "Insurance company", required: false },
  { key: "room", label: "Room", required: false },
  { key: "estimate", label: "Estimate (Rs)", required: false },
];

export const REQUIRED_FIELDS = DRAFT_FIELDS.filter((f) => f.required);

/** Key of each draft field in the shared form state. */
export const STATE_KEY: Record<DraftKey, string> = {
  patient: "patientId",
  doctor: "doctorName",
  payerType: "payerType",
  policyNumber: "policyNumber",
  admissionType: "admissionType",
  admittedOn: "dateOfAdmission",
  diagnosis: "diagnosis",
  tpa: "tpaName",
  insuranceCompany: "insuranceCompany",
  room: "roomCategory",
  estimate: "provisionalAmount",
};

/** Field names in the parser response. */
export type ExtractedFields = Partial<{
  patientName: string;
  doctorName: string;
  payerType: string;
  policyNumber: string;
  admissionType: string;
  /** ISO 8601 date-time */
  admissionDateTime: string;
  diagnosis: string;
  tpaName: string;
  insuranceCompany: string;
  roomCategory: string;
  /** amount in rupees, digits only */
  estimate: string;
}>;

const EXTRACTED_TO_DRAFT: Record<keyof ExtractedFields, DraftKey> = {
  patientName: "patient",
  doctorName: "doctor",
  payerType: "payerType",
  policyNumber: "policyNumber",
  admissionType: "admissionType",
  admissionDateTime: "admittedOn",
  diagnosis: "diagnosis",
  tpaName: "tpa",
  insuranceCompany: "insuranceCompany",
  roomCategory: "room",
  estimate: "estimate",
};

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

/** "Dr." / "DR. " with no name is still empty. */
export const isDoctorFilled = (value: unknown) => text(value).replace(/^dr\.?\s*/i, "").length >= 2;

const isDate = (value: unknown) => text(value) !== "" && !Number.isNaN(Date.parse(text(value)));

const inList = (list: string[], value: unknown) => list.includes(text(value));

/** Case-insensitive lookup in an option list; returns the option as the list spells it. */
export const matchOption = (options: string[], value: unknown) =>
  options.find((option) => option.toLowerCase() === text(value).toLowerCase());

/** Same rules the form uses to decide that a required field has a usable value. */
export function isDraftFilled(inputs: Record<string, any>, key: DraftKey): boolean {
  const value = inputs?.[STATE_KEY[key]];
  switch (key) {
    case "patient":
      return text(value) !== "";
    case "doctor":
      return isDoctorFilled(value);
    case "payerType":
      return inList(PAYER_TYPES, value);
    case "admissionType":
      return inList(ADMISSION_TYPES, value);
    case "admittedOn":
      return isDate(value);
    case "room":
      return text(value === undefined ? DEFAULT_ROOM : value) !== "";
    default:
      return text(value) !== "";
  }
}

export const missingRequired = (inputs: Record<string, any>): DraftField[] =>
  REQUIRED_FIELDS.filter((field) => !isDraftFilled(inputs, field.key));

export const requiredProgress = (inputs: Record<string, any>) => {
  const total = REQUIRED_FIELDS.length;
  const done = total - missingRequired(inputs).length;
  return { done, total, complete: done === total, percent: Math.round((done / total) * 100) };
};

/** "02 Dec 2026, 10:00"; the time is left out when it is midnight (the date picker stores midnight). */
export function formatAdmitted(iso: unknown): string {
  if (!isDate(iso)) return "";
  const date = new Date(text(iso));
  const day = date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
  if (date.getHours() === 0 && date.getMinutes() === 0) return day;
  const time = date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false });
  return `${day}, ${time}`;
}

export const formatEstimate = (value: unknown) => {
  const raw = text(value).replace(/,/g, "");
  const n = Number(raw);
  return raw !== "" && Number.isFinite(n) ? `Rs ${n.toLocaleString("en-IN")}` : text(value);
};

export type DraftRow = DraftField & {
  /** text shown next to the label ("" when nothing is captured) */
  value: string;
  filled: boolean;
  /** shown under the value, e.g. when a patient was named but is not selected yet */
  hint?: string;
};

/** One row per field for the "Captured so far" panel, read from the shared form state. */
export function readDraft(inputs: Record<string, any>, patientLabel = ""): DraftRow[] {
  return DRAFT_FIELDS.map((field) => {
    const raw = inputs?.[STATE_KEY[field.key]];
    const filled = isDraftFilled(inputs, field.key);
    let value = "";
    let hint: string | undefined;
    switch (field.key) {
      case "patient":
        value = filled ? patientLabel || "Selected patient" : text(inputs?.patientNameDraft);
        if (!filled && value) hint = "Not in your patient list yet. Pick or add them in the form.";
        break;
      case "doctor":
        value = filled ? text(raw) : "";
        break;
      case "admittedOn":
        value = filled ? formatAdmitted(raw) : "";
        break;
      case "estimate":
        value = filled ? formatEstimate(raw) : "";
        break;
      case "room":
        value = filled ? text(raw === undefined ? DEFAULT_ROOM : raw) : "";
        break;
      default:
        value = filled ? text(raw) : "";
    }
    return { ...field, value, filled, hint };
  });
}

export type ApplyOptions = {
  /** State keys the user edited by hand. The chat never overwrites these. */
  manualKeys?: ReadonlySet<string>;
  /** Patient found for extracted.patientName, if any. */
  patientId?: string;
  tpaOptions?: string[];
  insuranceOptions?: string[];
};

export type ApplyResult = {
  next: Record<string, any>;
  /** draft fields the chat filled or updated */
  applied: DraftKey[];
  /** draft fields the chat found but left alone because the user set them by hand */
  keptManual: DraftKey[];
  /** draft fields the chat found but whose value is not usable (e.g. an unknown payer type) */
  unrecognised: DraftKey[];
};

/** Normalises one extracted value to what the form stores, or "" when it cannot be used. */
function normalise(key: DraftKey, value: string, options: ApplyOptions): string {
  const v = text(value);
  if (!v) return "";
  switch (key) {
    case "payerType":
      return matchOption(PAYER_TYPES, v) ?? "";
    case "admissionType":
      return matchOption(ADMISSION_TYPES, v) ?? "";
    case "room":
      return matchOption(ROOM_CATEGORIES, v) ?? "";
    case "tpa":
      return matchOption(options.tpaOptions ?? [], v) ?? "";
    case "insuranceCompany":
      return matchOption(options.insuranceOptions ?? [], v) ?? "";
    case "admittedOn":
      return isDate(v) ? new Date(v).toISOString() : "";
    case "estimate":
      return /^\d+(\.\d+)?$/.test(v.replace(/,/g, "")) ? v.replace(/,/g, "") : "";
    default:
      return v;
  }
}

/**
 * Merges fields from the parser into the shared form state. Only fields the parser actually returned are
 * touched; a later message can update an earlier AI value, but a field the user edited by hand is never overwritten.
 */
export function applyExtracted(inputs: Record<string, any>, extracted: ExtractedFields, options: ApplyOptions = {}): ApplyResult {
  const next = { ...inputs };
  const applied: DraftKey[] = [];
  const keptManual: DraftKey[] = [];
  const unrecognised: DraftKey[] = [];
  const manual = options.manualKeys ?? new Set<string>();

  for (const [name, raw] of Object.entries(extracted ?? {})) {
    const key = EXTRACTED_TO_DRAFT[name as keyof ExtractedFields];
    if (!key || !text(raw)) continue;

    if (key === "patient") {
      if (manual.has(STATE_KEY.patient)) {
        keptManual.push(key);
        continue;
      }
      next.patientNameDraft = text(raw);
      // a new patient name replaces the previous AI choice; the id stays empty until the name matches a real patient
      next.patientId = options.patientId ?? "";
      applied.push(key);
      continue;
    }

    const value = normalise(key, String(raw), options);
    if (!value) {
      unrecognised.push(key);
      continue;
    }
    if (manual.has(STATE_KEY[key])) {
      keptManual.push(key);
      continue;
    }
    next[STATE_KEY[key]] = value;
    applied.push(key);
  }
  return { next, applied, keptManual, unrecognised };
}
