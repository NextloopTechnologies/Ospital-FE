// Shape of the data the Reconsideration tab needs. The tab only knows these types, so the mock service can be
// replaced by the real Reconsideration API (mapped into this shape) without touching the components.

/** The fixed list of causes. Exactly one is recorded for every rejection. */
export type RejectionCause =
  | "missing_document"
  | "document_problem"
  | "eligibility"
  | "not_empanelled"
  | "medical_necessity"
  | "late_submission"
  | "tariff_difference"
  | "non_payable_items"
  | "room_rent"
  | "co_payment"
  | "duplicate"
  | "other";

export type PreventableBy = "hospital" | "claims_team" | "payer" | "not_preventable";

/** Whether a medical reviewer has confirmed the cause. Only "medical_necessity" needs it. */
export type CauseConfirmation = "not_required" | "pending" | "confirmed";

export type Rejection = {
  id: string;
  payerName: string;
  /** ISO date or date-time */
  rejectedAt: string;
  reference: string;
  /** last day the insurer accepts an appeal (date-only means the end of that day); null when there is no limit */
  appealDeadline: string | null;
  /** the insurer's own words, shown as received. Never edited. */
  originalReason: string;
  claimedAmount: number;
  paidAmount: number;
  /** the cause on record; null until one is chosen */
  cause: RejectionCause | null;
  causeSuggestedByAI: RejectionCause | null;
  preventableBy: PreventableBy | null;
  medicalReviewStatus: CauseConfirmation;
};

export type ReconStep = "drafted" | "medical_review" | "sent" | "decided";
export type MedicalReviewStatus = "pending" | "in_review" | "approved";

export type InsurerDecision = {
  decidedAt: string;
  outcome: "upheld" | "overturned";
  note: string | null;
};

/** Why the medical reviewer sent a letter back to be fixed, and who did it. */
export type ReturnedLetter = { by: string; reason: string; at: string };

/** The signed-in person, as the session knows them. */
export type ReviewActor = { name: string; role: string | null };

/** One reconsideration attempt (one row of "Review requests on this claim"). */
export type ReviewRequest = {
  id: string;
  attempt: number;
  letter: string;
  /** ids of claim documents attached as copies; the originals are never changed */
  selectedDocumentIds: string[];
  currentStep: ReconStep;
  medicalReviewStatus: MedicalReviewStatus;
  approvedBy: string | null;
  sentAt: string | null;
  insurerDecision: InsurerDecision | null;
  /** set while the letter is back with the writer after the medical reviewer sent it back; cleared when it goes to review again */
  returned: ReturnedLetter | null;
};

/** What the AI wrote for the first attempt. It is only a draft and is never sent by itself. */
export type AiDraft = { letter: string; suggestedDocumentIds: string[] };

export type WriteOffStatus = "pending_approval" | "approved" | "declined";

export type WriteOffProposal = {
  id: string;
  reason: string;
  status: WriteOffStatus;
  proposedAt: string;
  approvedBy: string | null;
};

export type Acceptance = { acceptedAt: string; acceptedBy: string; status: "accepted" };

export type ReconsiderationData = {
  /** null when the claim has no rejection */
  rejection: Rejection | null;
  requests: ReviewRequest[];
  aiDraft: AiDraft;
  acceptance: Acceptance | null;
  writeOff: WriteOffProposal | null;
};
