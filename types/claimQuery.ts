// Query tab of the Claim Detail page: what the insurer/TPA asked, the items it wants, and the hospital's reply.
// The components know only these types, so the mock service can be replaced by the Query API (mapped into this shape).

export type QueryType = "medical" | "administrative" | "billing";
export type QueryStatus = "open" | "answered";

/** missing: no file yet. check: a file is there but a person must confirm it. done: attached or confirmed. */
export type QueryItemStatus = "missing" | "check" | "done";

export type QueryAttachment = {
  fileName: string;
  /** the same file in the Documents tab; the file is stored once, as a claim document */
  documentId: string | null;
};

export type QueryItem = {
  id: string;
  name: string;
  description: string | null;
  status: QueryItemStatus;
  attachment: QueryAttachment | null;
  /** why a "check" item needs a person to confirm it, e.g. "The report reads 'Sunita Roa'." */
  confirmationDetails: string | null;
  /** who confirmed a "check" item */
  confirmedBy?: string | null;
};

export type ReplyStep = "drafted" | "medical_review" | "internal_review" | "sent";
export type ReviewStatus = "not_required" | "pending" | "in_review" | "approved";

export type QueryReply = {
  /** the hospital's answer to the insurer; the insurer's own text is never stored here */
  draftText: string;
  /** where the reply is now */
  currentStep: ReplyStep;
  medicalReviewStatus: ReviewStatus;
  internalReviewStatus: ReviewStatus;
  /** ISO time it was sent to the insurer; null until a person sends it */
  sentAt: string | null;
};

export type ClaimQuery = {
  id: string;
  /** 1 for the first query on the claim */
  queryNumber: number;
  payerName: string;
  type: QueryType;
  /** the insurer's own reference, e.g. "TPA-Q-88231" */
  reference: string;
  /** ISO time the query arrived */
  receivedAt: string;
  /** ISO time by which the hospital must reply; null when there is no limit */
  deadlineAt: string | null;
  /** the insurer's wording exactly as received. Read-only everywhere. */
  originalText: string;
  /** minutes the query has been on the hospital's side */
  hospitalMinutes: number;
  /** true when the system calculated the hospital time */
  hospitalTimeAuto: boolean;
  /** minutes on the insurer's side; null while the clock is paused because the query is open */
  insurerMinutes: number | null;
  assignedTo: { name: string; role: string } | null;
  status: QueryStatus;
  items: QueryItem[];
  reply: QueryReply;
};
