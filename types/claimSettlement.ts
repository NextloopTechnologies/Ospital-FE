import type { PreventableBy } from "@/types/claimReconsideration";

// Shape of the data the Settlement tab needs. The tab only knows these types, so the mock service can be replaced by
// the real Settlement API (mapped into this shape) without touching the components.

/** The payment advice the insurer sent. `url` is the link to open it; the mock has none, like the sample claim documents. */
export type AdviceDocument = { id: string; fileName: string; url: string | null };

/** One payment from the insurer. One payment can cover many claims; `amount` is this claim's share. */
export type SettlementPayment = {
  id: string;
  /** ISO date */
  receivedAt: string;
  bankReference: string;
  advice: AdviceDocument | null;
  /** the other claim numbers the same payment covers */
  alsoCovers: string[];
  amount: number;
};

export type DeductionDecision = "undecided" | "accepted" | "disputed";

export type Deduction = {
  id: string;
  reason: string;
  amount: number;
  /** taken by the system (e.g. tax at source): accepted from the start and not editable */
  auto: boolean;
  /** when the deduction was received; the two-working-day limit counts from here */
  receivedAt: string;
  preventableBy: PreventableBy | null;
  decision: DeductionDecision;
};

/** The fee for the claim as the service worked it out from the amount paid. */
export type FeeDetails = {
  amount: number;
  cap: number;
  /** e.g. 5 for 5% */
  percent: number;
  /** the percentage of the amount paid, before the cap */
  percentAmount: number;
  amountPaid: number;
};

export type SettlementData = {
  claimed: number;
  approved: number;
  payments: SettlementPayment[];
  deductions: Deduction[];
  /** ISO dates the two durations are worked out from */
  dischargedAt: string | null;
  submittedAt: string | null;
  fee: FeeDetails;
  /** set once the claim is closed */
  closedAt: string | null;
};

export type DeductionContext = { id: string; reason: string; amount: number };
