import { formatRs } from "@/lib/format";
import type { Deduction, DeductionDecision, FeeDetails, SettlementData, SettlementPayment } from "@/types/claimSettlement";

// Rules of the Settlement tab. The UI uses them to show buttons and messages, and the service uses the same functions
// to refuse a step that is not allowed, so a button that is enabled by mistake still cannot close the claim early.

export const SETTLEMENT_HELP = "Settlement: the insurer's payment, what was deducted and why.";
export const PAYMENT_NOTE = "Matched by the insurer's reference, then by amount and date.";
export const PAYMENT_FOOTER = "One payment can cover many claims. This claim's share is shown.";
export const NO_PAYMENT_MESSAGE = "No payment received yet";
export const NO_PAYMENT_TITLE = "No payment yet";
export const NO_PAYMENT_TEXT = "When the insurer pays, upload the payment advice. The money is matched to this claim and every deduction is listed.";
/** how an uploaded payment advice is filed among the claim's documents */
export const PAYMENT_ADVICE_STAGE = "DISCHARGE" as const;
export const PAYMENT_ADVICE_TYPE = "Payment advice";
export const NO_DEDUCTIONS_MESSAGE = "No deductions on this claim";
export const DEDUCTION_NOTE = "Give each one a cause and say who could have prevented it within 2 working days.";
export const TIME_NOTE = "The two are never added together, so the insurer's delay is not blamed on the hospital.";
export const DECISION_DAYS = 2;

// ── the numbers ────────────────────────────────────────────────────────────

/** This claim's share of every payment received. */
export const totalPaid = (payments: Pick<SettlementPayment, "amount">[]) => payments.reduce((sum, p) => sum + p.amount, 0);
export const totalDeducted = (deductions: Pick<Deduction, "amount">[]) => deductions.reduce((sum, d) => sum + d.amount, 0);
/** What was claimed and has not been paid. Never below zero. */
export const shortBy = (data: Pick<SettlementData, "claimed" | "payments">) => Math.max(0, data.claimed - totalPaid(data.payments));

// ── decisions ──────────────────────────────────────────────────────────────

export const DECISION_LABELS: Record<Exclude<DeductionDecision, "undecided">, string> = { accepted: "Accepted", disputed: "Disputed" };
export const isDecided = (deduction: Pick<Deduction, "decision">) => deduction.decision !== "undecided";
export const undecidedCount = (deductions: Pick<Deduction, "decision">[]) => deductions.filter((d) => !isDecided(d)).length;

/** "3 to decide", or null when every deduction is decided. */
export const toDecideText = (deductions: Pick<Deduction, "decision">[]) => {
  const n = undecidedCount(deductions);
  return n > 0 ? `${n} to decide` : null;
};

export type Check = { ok: true } | { ok: false; reason: string };

/** Whether this person may pick who could have prevented it. Not for automatic deductions or a closed claim. */
export function checkPreventable(data: Pick<SettlementData, "closedAt">, deduction: Pick<Deduction, "auto">): Check {
  if (data.closedAt) return { ok: false, reason: "This claim is closed. Nothing can be changed." };
  if (deduction.auto) return { ok: false, reason: "This deduction is taken automatically. It cannot be changed." };
  return { ok: true };
}

/** Accept, dispute or change a decision: not for automatic deductions or a closed claim. */
export const checkDecision = checkPreventable;

/** The claim can close only when every deduction is decided (an automatic one counts as accepted), and only once. */
export function checkClose(data: Pick<SettlementData, "closedAt" | "deductions">): Check {
  if (data.closedAt) return { ok: false, reason: "This claim is already closed." };
  const n = undecidedCount(data.deductions);
  if (n > 0) return { ok: false, reason: `Decide on ${n} ${n === 1 ? "deduction" : "deductions"} to close the claim.` };
  return { ok: true };
}

/** The line on the left of the action bar. */
export function closeMessage(data: Pick<SettlementData, "closedAt" | "deductions">): string {
  if (data.closedAt) return "This claim is closed.";
  const check = checkClose(data);
  return check.ok === false ? check.reason : "Every deduction is decided. You can close the claim.";
}

// ── the two working days ───────────────────────────────────────────────────

const dayOf = (value: string | Date): Date | null => {
  const text = typeof value === "string" ? value.trim() : "";
  const dateOnly = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const date = value instanceof Date ? value : dateOnly ? new Date(+dateOnly[1], +dateOnly[2] - 1, +dateOnly[3]) : new Date(text);
  return Number.isNaN(date.getTime()) ? null : new Date(date.getFullYear(), date.getMonth(), date.getDate());
};

/** Monday to Friday. The app has no holiday calendar, so a holiday still counts as a working day. */
export const isWorkingDay = (date: Date) => date.getDay() !== 0 && date.getDay() !== 6;

/** The date `days` working days after `from` (weekends skipped). */
export function addWorkingDays(from: string | Date, days: number): Date | null {
  const start = dayOf(from);
  if (!start) return null;
  const date = new Date(start);
  let left = days;
  while (left > 0) {
    date.setDate(date.getDate() + 1);
    if (isWorkingDay(date)) left -= 1;
  }
  return date;
}

/** The last day to decide: two working days after the deduction was received. */
export const decisionDeadline = (receivedAt: string) => addWorkingDays(receivedAt, DECISION_DAYS);

/** An undecided deduction is overdue once the day after its deadline has come. A decided one never is. */
export function isOverdue(deduction: Pick<Deduction, "receivedAt" | "decision">, now: Date = new Date()): boolean {
  if (isDecided(deduction)) return false;
  const deadline = decisionDeadline(deduction.receivedAt);
  const today = dayOf(now);
  return deadline !== null && today !== null && today.getTime() > deadline.getTime();
}

// ── where the time went ────────────────────────────────────────────────────

/** Whole calendar days from one date to another; null when either is missing. */
export function daysBetween(from: string | null | undefined, to: string | null | undefined): number | null {
  const a = from ? dayOf(from) : null;
  const b = to ? dayOf(to) : null;
  return a && b ? Math.max(0, Math.round((b.getTime() - a.getTime()) / 86_400_000)) : null;
}

/** The first payment: the insurer's time ends when it paid. */
export const firstPaymentDate = (payments: Pick<SettlementPayment, "receivedAt">[]): string | null =>
  [...payments].map((p) => p.receivedAt).sort((a, b) => (dayOf(a)?.getTime() ?? 0) - (dayOf(b)?.getTime() ?? 0))[0] ?? null;

/** The hospital's days (discharge to submission) and the insurer's days (submission to payment), kept apart on purpose. */
export function timeWent(data: Pick<SettlementData, "dischargedAt" | "submittedAt" | "payments">) {
  return {
    hospitalDays: daysBetween(data.dischargedAt, data.submittedAt),
    insurerDays: daysBetween(data.submittedAt, firstPaymentDate(data.payments)),
  };
}

// ── the fee ────────────────────────────────────────────────────────────────

/** The lower of the cap and the percentage of what was paid. Nothing is charged until something is paid. */
export function calculateFee(input: { amountPaid: number; cap: number; percent: number }): FeeDetails {
  const percentAmount = Math.round((input.amountPaid * input.percent) / 100);
  return { ...input, percentAmount, amount: input.amountPaid > 0 ? Math.min(input.cap, percentAmount) : 0 };
}

/** The explanation under the fee, worded from the values the service returned. */
export const feeExplanation = (fee: FeeDetails) =>
  `The lower of ${formatRs(fee.cap)} and ${fee.percent}% of the amount paid (${fee.percent}% is ${formatRs(fee.percentAmount)}). Charged once, on the first payment. Rejected claims carry no fee. The claims team never holds claim money.`;
