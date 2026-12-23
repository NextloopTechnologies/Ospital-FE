import type { StatusType } from "@/types/claims";

// Shape of the data the Claim Detail page needs. The page only knows this type, so the mock service can be
// replaced by the Claim API (mapped into this shape) without touching the components.

export type StageKey = "PRE_AUTH" | "ENHANCEMENT" | "DISCHARGE" | "SETTLEMENT" | "SETTLED";

/** Stage a document belongs to (the Documents table shows it as a chip). */
export type DocumentStage = "PRE_AUTH" | "ENHANCEMENT" | "QUERY" | "DISCHARGE";

export type ClaimDocument = {
  id: string;
  fileName: string;
  stage: DocumentStage;
  /** category such as "ICP" or "Clinic paper"; null when nobody set it */
  documentType: string | null;
  /** ISO date or date-time */
  date: string | null;
  /** link to open the file; the mock documents have none */
  url?: string | null;
  /** bytes; unknown for some documents added elsewhere */
  size?: number | null;
  uploadedBy?: string | null;
};

export type ClaimWorkflow = {
  /** the stage the claim is in now; null when the workflow is unknown */
  currentStage: StageKey | null;
  /** true once the claim is fully settled: every step is shown as completed */
  closed?: boolean;
  /** short note under each step, e.g. what was approved or what is pending */
  notes: Partial<Record<StageKey, string | null>>;
  /** what is happening now and what comes next */
  now?: string | null;
  next?: { text: string; /** true when the system does this step by itself */ auto?: boolean } | null;
  /** steps the system performs automatically, with an explanation to show */
  autoSteps: { stage: StageKey; text: string }[];
};

export type ClaimDetail = {
  id: string;
  refNumber: string | null;
  patientNumber: string | null;
  patientName: string | null;
  hospitalName: string | null;

  statusType: StatusType;
  /** label shown in the header chip */
  statusLabel: string | null;
  payerScheme: string | null;
  /** ISO time by which the payer must decide; null when there is no time limit */
  decisionDueAt: string | null;

  tpaName: string | null;
  insuranceCompany: string | null;
  admissionDate: string | null;
  doctorName: string | null;
  diagnosis: string | null;
  approvedAmount: number | null;
  assignee: string | null;

  workflow: ClaimWorkflow | null;
  queryCount: number;
  documents: ClaimDocument[];
};

export type ClaimDetailUpdate = { status?: StatusType };

