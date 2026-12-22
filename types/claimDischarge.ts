// Shape of the data the Discharge tab needs. The tab only knows these types, so the mock service can be replaced by
// the real Discharge API (mapped into this shape) without touching the components.

/** Where the discharge is. The first step is ours; the others move when the insurer acts. */
export type DischargeStep = "papers_ready" | "sent" | "final_approval" | "claim_submitted" | "paid";

export type CheckKey = "discharge_summary" | "final_bill" | "operation_notes" | "patient_name" | "bill_vs_approved" | "consent";
export type CheckStatus = "pass" | "fail" | "check";

/** A paper on the claim. It points at the claim's own document record; the check never copies or edits the file. */
export type CheckDocument = { id: string; fileName: string };

export type DischargeCheck = {
  key: CheckKey;
  status: CheckStatus;
  /** the paper the check is about, when it has one */
  document: CheckDocument | null;
  /** set when a person confirmed a "check" result */
  confirmedBy: string | null;
  /** what the automatic check found, e.g. the names it saw; null when there is nothing to add */
  note: string | null;
  /** what the system read from the paper, or why it is needed; shown under the check name. Cleared when a new paper is added. */
  detail: string | null;
};

export type BillHead = {
  key: string;
  label: string;
  /** e.g. "Semi-private, 4 days" */
  detail: string | null;
  amount: number;
};

export type FinalBill = {
  heads: BillHead[];
  /** the amount the insurer approved for the claim */
  approvedAmount: number;
};

/** A team lead lets a failed check through, with a written reason. */
export type DischargeOverride = {
  reason: string;
  by: { name: string; role: string };
  at: string;
  /** the failed checks it covers; a check that fails later is not covered */
  coveredKeys: CheckKey[];
};

export type DischargeData = {
  step: DischargeStep;
  treatingDoctor: string | null;
  /** how long the hospital took to prepare the papers, worked out by the system */
  preparationMinutes: number;
  /** how long the insurer has after the papers are sent */
  insurerLimitMinutes: number;
  /** when it was sent, and the end of the insurer's time; null before sending */
  sentAt: string | null;
  deadlineAt: string | null;
  checks: DischargeCheck[];
  bill: FinalBill;
  override: DischargeOverride | null;
};

/** Who is acting. The real service reads this from the session; the mock needs it to enforce the role rule. */
export type DischargeActor = { name: string; role: string | null };
