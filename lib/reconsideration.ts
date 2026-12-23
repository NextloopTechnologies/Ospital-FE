import type {
  CauseConfirmation,
  PreventableBy,
  ReconStep,
  ReconsiderationData,
  Rejection,
  RejectionCause,
  ReviewRequest,
} from "@/types/claimReconsideration";

// Rules of the Reconsideration tab. The UI uses them to enable buttons and show messages, and the service uses the
// same functions to refuse a step that is not allowed, so a button that is enabled by mistake still cannot skip a review.

export const RECONSIDERATION_HELP = "Reconsideration: ask the insurer to review a rejection.";
export const NO_REJECTION_MESSAGE = "No rejection on this claim";
export const CAUSE_HELP = "One cause from a fixed list is recorded for every rejection. A medical reviewer confirms medical-necessity causes.";

export const CAUSES: { value: RejectionCause; label: string }[] = [
  { value: "missing_document", label: "Missing document" },
  { value: "document_problem", label: "Document problem" },
  { value: "eligibility", label: "Eligibility" },
  { value: "not_empanelled", label: "Not empanelled or not covered" },
  { value: "medical_necessity", label: "Medical necessity" },
  { value: "late_submission", label: "Late submission" },
  { value: "tariff_difference", label: "Tariff or package difference" },
  { value: "non_payable_items", label: "Non-payable items" },
  { value: "room_rent", label: "Room-rent proportion" },
  { value: "co_payment", label: "Co-payment or limit" },
  { value: "duplicate", label: "Duplicate" },
  { value: "other", label: "Other" },
];

export const PREVENTABLE_OPTIONS: { value: PreventableBy; label: string }[] = [
  { value: "hospital", label: "Hospital" },
  { value: "claims_team", label: "Claims team" },
  { value: "payer", label: "Payer" },
  { value: "not_preventable", label: "Not preventable" },
];

export const isCause = (value: unknown): value is RejectionCause => CAUSES.some((c) => c.value === value);
export const isPreventableBy = (value: unknown): value is PreventableBy => PREVENTABLE_OPTIONS.some((o) => o.value === value);
export const causeLabel = (cause: RejectionCause | null) => CAUSES.find((c) => c.value === cause)?.label ?? null;
export const preventableLabel = (value: PreventableBy | null) => PREVENTABLE_OPTIONS.find((o) => o.value === value)?.label ?? null;

// ── medical-necessity confirmation ─────────────────────────────────────────

export const MEDICAL_CAUSE: RejectionCause = "medical_necessity";

/** The confirmation state that goes with a cause. Choosing "Medical necessity" is never a confirmation by itself. */
export const confirmationFor = (cause: RejectionCause | null, current: CauseConfirmation): CauseConfirmation =>
  cause !== MEDICAL_CAUSE ? "not_required" : current === "confirmed" ? "confirmed" : "pending";

/** True while a medical-necessity cause has not been confirmed by the medical reviewer. */
export const causeNeedsConfirmation = (rejection: Pick<Rejection, "cause" | "medicalReviewStatus">) =>
  rejection.cause === MEDICAL_CAUSE && rejection.medicalReviewStatus !== "confirmed";

// ── appeal window ──────────────────────────────────────────────────────────

export type AppealTone = "amber" | "red" | "overdue";
export type AppealWindow = { text: string; tone: AppealTone; daysLeft: number };

/** A date-only value is read as that local day; anything else as the moment it names. */
function dayOf(value: string): Date | null {
  const dateOnly = value.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const date = dateOnly ? new Date(+dateOnly[1], +dateOnly[2] - 1, +dateOnly[3]) : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/**
 * Calendar days left to appeal, worked out from the deadline in the data (never hardcoded) and today's date.
 * Amber while there are days left, red on the last day, "closed" once the deadline day has passed.
 */
export function appealWindow(deadline: string | null | undefined, now: Date = new Date()): AppealWindow | null {
  if (!deadline) return null;
  const due = dayOf(deadline);
  if (!due) return null;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const daysLeft = Math.round((due.getTime() - today.getTime()) / 86_400_000);
  if (daysLeft < 0) return { text: "Appeal window closed", tone: "overdue", daysLeft };
  if (daysLeft === 0) return { text: "Appeal window: last day", tone: "red", daysLeft };
  return { text: `Appeal window: ${daysLeft} ${daysLeft === 1 ? "day" : "days"} left`, tone: "amber", daysLeft };
}

// ── requests ───────────────────────────────────────────────────────────────

/** Newest attempt first. */
export const sortRequestsNewestFirst = <T extends Pick<ReviewRequest, "attempt">>(requests: T[]): T[] =>
  [...requests].sort((a, b) => b.attempt - a.attempt);

/** The attempt being worked on: the newest one. */
export const activeRequest = (requests: ReviewRequest[]): ReviewRequest | null => sortRequestsNewestFirst(requests)[0] ?? null;

/** The letter can be edited until it goes to the medical reviewer, who reviews a fixed text. */
export const isLetterEditable = (data: Pick<ReconsiderationData, "acceptance">, request: Pick<ReviewRequest, "currentStep"> | null) =>
  !data.acceptance && (request === null || request.currentStep === "drafted");

export const DECISION_LABELS = { upheld: "Rejection upheld", overturned: "Claim approved" } as const;

// ── the letter workflow ────────────────────────────────────────────────────

export const RECON_STEPS: { key: ReconStep; label: string }[] = [
  { key: "drafted", label: "Letter drafted" },
  { key: "medical_review", label: "Medical review" },
  { key: "sent", label: "Sent to insurer" },
  { key: "decided", label: "Insurer decision" },
];

export type StepState = "completed" | "current" | "pending";

/** True once a person has approved the letter and, when the cause is medical, the cause too. */
export function isMedicallyCleared(request: Pick<ReviewRequest, "medicalReviewStatus">, rejection: Pick<Rejection, "cause" | "medicalReviewStatus">) {
  return request.medicalReviewStatus === "approved" && !causeNeedsConfirmation(rejection);
}

/** The four steps with their state, driven by the request (and the confirmation of a medical cause). */
export function reconSteps(
  request: Pick<ReviewRequest, "currentStep" | "medicalReviewStatus"> | null,
  rejection: Pick<Rejection, "cause" | "medicalReviewStatus">,
): { key: ReconStep; label: string; state: StepState }[] {
  // index of the step being worked on; 4 means every step is done
  let current = 0;
  if (request) {
    if (request.currentStep === "decided") current = 4;
    else if (request.currentStep === "sent") current = 3;
    else if (request.currentStep === "medical_review") current = isMedicallyCleared(request, rejection) ? 2 : 1;
  }
  return RECON_STEPS.map((step, index) => ({ ...step, state: index < current ? "completed" : index === current ? "current" : "pending" }));
}

// ── who may review ─────────────────────────────────────────────────────────

/** The app has no doctor role yet. These are the role names the medical reviewer is expected to carry in the session. */
export const MEDICAL_REVIEWER_ROLES = ["DOCTOR", "MEDICAL_REVIEWER"];

/** `role` can hold several roles separated by commas, as the session cookie does. */
export const isMedicalReviewer = (role: string | null | undefined) => (role ?? "").split(",").some((r) => MEDICAL_REVIEWER_ROLES.includes(r.trim()));

export const REVIEWER_ONLY_TEXT = "Only the medical reviewer (a doctor) can approve a letter or send it back.";

export const checkReviewer = (actor: { role: string | null } | null | undefined): SimpleCheck =>
  actor && isMedicalReviewer(actor.role) ? { ok: true } : { ok: false, reason: REVIEWER_ONLY_TEXT };

export const RETURN_HELP = "Tell the writer what to fix. The letter goes back to the draft step and can be edited again.";

export const checkReturnReason = (reason: string): SimpleCheck =>
  reason.trim() === "" ? { ok: false, reason: "Write what needs to be fixed." } : { ok: true };

// ── another appeal ─────────────────────────────────────────────────────────

export const NEW_APPEAL_HELP = "The insurer upheld the rejection. You can appeal again with a new letter while the appeal window is open.";

/**
 * A new attempt can start once the insurer has upheld the newest one, the rejection was not accepted, and the appeal
 * window (when the insurer sets one) is still open. An attempt that is still being worked on is never replaced.
 */
export function checkNewAppeal(data: Pick<ReconsiderationData, "rejection" | "requests" | "acceptance">, now: Date = new Date()): SimpleCheck {
  if (!data.rejection) return { ok: false, reason: "This claim has no rejection." };
  if (data.acceptance) return { ok: false, reason: "The rejection was accepted. The claim is closed." };
  const request = activeRequest(data.requests);
  if (!request || request.currentStep !== "decided") return { ok: false, reason: "The current request has not been answered yet." };
  if (request.insurerDecision?.outcome !== "upheld") return { ok: false, reason: "The insurer approved the claim. There is nothing to appeal." };
  if (appealWindow(data.rejection.appealDeadline, now)?.tone === "overdue") return { ok: false, reason: "The appeal window is closed." };
  return { ok: true };
}

export type ReconAction = "request_review" | "confirm_review" | "send";
export type ReconCheck = { ok: true; action: ReconAction; label: string } | { ok: false; reason: string; label: string | null };

export const RECON_ACTION_LABELS: Record<ReconAction, string> = {
  request_review: "Send for medical review",
  confirm_review: "Confirm medical review",
  send: "Send to insurer",
};

export const MEDICAL_REVIEW_HELP = "The medical reviewer approves the medical argument before it is sent.";

/**
 * What the main button does now, and whether it may be used. Nothing is sent without a letter, at least one paper,
 * a cause, and (for the last step) the medical review. Steps move one at a time, so the review cannot be skipped.
 * Choosing "Medical necessity" asks the reviewer to confirm the cause; it never counts as confirmed by itself.
 */
export function checkReconAction(input: {
  request: Pick<ReviewRequest, "currentStep" | "medicalReviewStatus"> | null;
  rejection: Pick<Rejection, "cause" | "medicalReviewStatus">;
  letter: string;
  selectedDocumentIds: string[];
  closed?: boolean;
  /** true only when the signed-in person is a medical reviewer; only they can confirm the review */
  isReviewer?: boolean;
}): ReconCheck {
  const { request, rejection, letter, selectedDocumentIds } = input;
  const step: ReconStep = request?.currentStep ?? "drafted";
  if (input.closed) return { ok: false, reason: "The rejection was accepted. The claim is closed.", label: null };
  if (step === "sent") return { ok: false, reason: "Sent to the insurer. Waiting for its answer.", label: null };
  if (step === "decided") return { ok: false, reason: "The insurer has answered this request.", label: null };

  let action: ReconAction = "request_review";
  if (step === "medical_review") action = isMedicallyCleared(request!, rejection) ? "send" : "confirm_review";
  const label = RECON_ACTION_LABELS[action];

  if (action === "confirm_review" && !input.isReviewer) return { ok: false, reason: REVIEWER_ONLY_TEXT, label };
  if (rejection.cause === null) return { ok: false, reason: "Choose the cause of the rejection first.", label };
  if (letter.trim() === "") return { ok: false, reason: "Write the letter first.", label };
  if (selectedDocumentIds.length === 0) return { ok: false, reason: "Select at least one paper to attach.", label };
  return { ok: true, action, label };
}

/** One short line saying what the request is waiting for. */
export function reconStatusText(request: ReviewRequest | null, rejection: Pick<Rejection, "cause" | "medicalReviewStatus">): string {
  if (request?.currentStep === "drafted" && request.returned) return `Sent back by ${request.returned.by}: ${request.returned.reason} Fix the letter and send it for medical review again.`;
  if (!request || request.currentStep === "drafted") return "Not sent yet. Nothing goes to the insurer until a person sends it.";
  if (request.currentStep === "decided") return "The insurer has answered.";
  if (request.currentStep === "sent") return "Sent to the insurer. Waiting for its answer.";
  if (request.medicalReviewStatus !== "approved") return "Medical review pending. The letter cannot be sent until the medical reviewer approves it.";
  if (causeNeedsConfirmation(rejection)) return "Medical review pending. The medical reviewer must confirm the cause “Medical necessity”.";
  return "Medical review done. The letter is ready to send to the insurer.";
}

// ── accept and write-off ───────────────────────────────────────────────────

export const ACCEPT_TEXT = "The claim is closed as rejected. The cause is kept for the monthly report so the same loss can be prevented next time.";
export const ACCEPT_CONFIRM_TEXT = "The claim will be closed as rejected. This cannot be undone. The cause stays on record for the monthly report.";
export const WRITE_OFF_HELP = "Needs approval from the hospital administrator. Nothing is written off until they approve.";

export type SimpleCheck = { ok: true } | { ok: false; reason: string };

export const checkWriteOffReason = (reason: string): SimpleCheck =>
  reason.trim() === "" ? { ok: false, reason: "Write the reason for the write-off." } : { ok: true };

export const checkAccept = (rejection: Pick<Rejection, "cause">): SimpleCheck =>
  rejection.cause === null ? { ok: false, reason: "Choose the cause first. It is kept for the monthly report." } : { ok: true };
