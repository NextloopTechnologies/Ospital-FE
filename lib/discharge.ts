import { formatDuration, formatReceived, formatRs, timeLeft } from "@/lib/format";
import { clockTone, type ClockTone } from "@/lib/claimQuery";
import type { CheckKey, DischargeActor, DischargeCheck, DischargeData, DischargeStep, FinalBill } from "@/types/claimDischarge";

// Rules of the Discharge tab. The UI uses them to show buttons and messages, and the service uses the same functions
// to refuse a step that is not allowed, so a button that is enabled by mistake still cannot send a failed discharge.

export const DISCHARGE_HELP = "Discharge: send the final papers and bill for the insurer's final approval.";
export const NO_DISCHARGE_MESSAGE = "Discharge has not started on this claim";
export const CHECKS_FOOTER = "A failed check blocks sending. Only a team lead can override it, with a written reason.";
export const CLOCK_NOT_STARTED = "Starts when you send";

/** "3 hours after sending", worked out from the limit in the data. */
export function insurerLimitText(limitMinutes: number): string {
  const hours = limitMinutes / 60;
  return Number.isInteger(hours) ? `${hours} ${hours === 1 ? "hour" : "hours"} after sending` : `${formatDuration(limitMinutes)} after sending`;
}

// ── roles ──────────────────────────────────────────────────────────────────

/** The app has no "team lead" role of its own. Managers and admins count, as they do for other approvals. */
export const TEAM_LEAD_ROLES = ["HOSPITAL_MANAGER", "ADMIN", "SUPER_ADMIN"];

/** `role` can hold several roles separated by commas, as the session cookie does. */
export const isTeamLead = (role: string | null | undefined) => (role ?? "").split(",").some((r) => TEAM_LEAD_ROLES.includes(r.trim()));

// ── the bill ───────────────────────────────────────────────────────────────

export const billTotal = (bill: Pick<FinalBill, "heads">) => bill.heads.reduce((sum, head) => sum + head.amount, 0);
/** Positive when the bill is above what the insurer approved. */
export const billDifference = (bill: FinalBill) => billTotal(bill) - bill.approvedAmount;
export const billExceedsApproved = (bill: FinalBill) => billDifference(bill) > 0;

export const billOverMessage = (bill: FinalBill) =>
  `The bill is ${formatRs(billDifference(bill))} above the approved ${formatRs(bill.approvedAmount)}. Raise an enhancement or tell the patient.`;

// ── the checks ─────────────────────────────────────────────────────────────

export type CheckKind = "document" | "name" | "bill";

export const CHECK_DEFS: Record<CheckKey, { name: string; kind: CheckKind; documentType: string | null; ai: boolean }> = {
  discharge_summary: { name: "Signed discharge summary", kind: "document", documentType: "Discharge summary", ai: false },
  final_bill: { name: "Final bill attached", kind: "document", documentType: "Final bill", ai: false },
  operation_notes: { name: "Operation notes attached", kind: "document", documentType: "Operation notes", ai: false },
  patient_name: { name: "Patient name is the same on every paper", kind: "name", documentType: null, ai: true },
  bill_vs_approved: { name: "Final bill against the approved amount", kind: "bill", documentType: null, ai: false },
  consent: { name: "Patient consent attached", kind: "document", documentType: "Consent form", ai: false },
};

export const CHECK_ORDER: CheckKey[] = ["discharge_summary", "final_bill", "operation_notes", "patient_name", "bill_vs_approved", "consent"];

export const CHECK_STATUS_LABELS = { pass: "Pass", fail: "Fail", check: "Check" } as const;

export type CheckAction = "view" | "add_file" | "confirm";
export const CHECK_ACTION_LABELS: Record<CheckAction, string> = { view: "View", add_file: "Add file", confirm: "Hospital confirms" };

/**
 * The result of each check, worked out from what is on the claim. A paper check passes when the paper is attached.
 * The name check passes when the papers agree or a person confirmed it. The bill check compares the bill heads with the
 * approved amount. Papers and confirmations already on the claim are kept, so running the checks again loses nothing.
 */
export function evaluateChecks(data: Pick<DischargeData, "checks" | "bill">): DischargeCheck[] {
  return data.checks.map((check) => {
    const kind = CHECK_DEFS[check.key].kind;
    const status =
      kind === "document" ? (check.document ? "pass" : "fail") : kind === "name" ? (check.confirmedBy || !check.note ? "pass" : "check") : billExceedsApproved(data.bill) ? "check" : "pass";
    return { ...check, status };
  });
}

export const summarizeChecks = (checks: Pick<DischargeCheck, "status">[]) => ({
  pass: checks.filter((c) => c.status === "pass").length,
  fail: checks.filter((c) => c.status === "fail").length,
  check: checks.filter((c) => c.status === "check").length,
});

/** "1 fail · 2 to check", or "All checks passed". */
export function checksSummaryText(checks: Pick<DischargeCheck, "status">[]): string {
  const { fail, check } = summarizeChecks(checks);
  const parts = [fail > 0 ? `${fail} fail` : null, check > 0 ? `${check} to check` : null].filter(Boolean);
  return parts.length > 0 ? parts.join(" · ") : "All checks passed";
}

export const failedChecks = (checks: DischargeCheck[]) => checks.filter((c) => c.status === "fail");

/** What the button on a row does. Once the discharge is sent the papers are read-only: only View is left. */
export function checkAction(check: DischargeCheck, sent: boolean): CheckAction | null {
  const kind = CHECK_DEFS[check.key].kind;
  if (check.status === "pass") return check.document ? "view" : null;
  if (sent) return null;
  if (check.status === "fail") return kind === "document" ? "add_file" : null;
  return kind === "name" ? "confirm" : null; // an informational check (the bill) has no button
}

const PAPER_MISSING: Partial<Record<CheckKey, string>> = {
  discharge_summary: "The signed discharge summary is not attached yet.",
  final_bill: "The final bill is not attached yet.",
  operation_notes: "The operation notes are not attached yet.",
  consent: "The patient's signed consent is not attached yet.",
};

/** The line under the check name. It follows the result, so it never disagrees with the chip. */
export function describeCheck(check: DischargeCheck, bill: FinalBill): string {
  const kind = CHECK_DEFS[check.key].kind;
  if (kind === "document") {
    if (check.document) return check.detail ?? `${check.document.fileName} is attached.`;
    return check.detail ? `${check.detail} Nothing is attached yet.` : (PAPER_MISSING[check.key] ?? "The paper is not attached yet.");
  }
  if (kind === "bill") return check.status === "check" ? billOverMessage(bill) : `The bill is within the approved ${formatRs(bill.approvedAmount)}.`;
  if (check.status === "check") return check.note ?? "The names on the papers differ.";
  return check.confirmedBy ? `Confirmed by ${check.confirmedBy}.` : "The name is the same on every paper.";
}

// ── override and sending ───────────────────────────────────────────────────

export const OVERRIDE_HELP = "A team lead lets a failed check through. The reason is kept on the claim and shown in Comments and history.";

/** True when a recorded override covers every check that fails now. */
export const overrideCovers = (data: Pick<DischargeData, "checks" | "override">): boolean => {
  const failed = failedChecks(data.checks);
  return failed.length > 0 && data.override !== null && failed.every((c) => data.override!.coveredKeys.includes(c.key));
};

export type Check = { ok: true } | { ok: false; reason: string };

/** Whether the discharge can be sent now: not twice, and not while a check fails without a team lead override. */
export function checkSend(data: Pick<DischargeData, "sentAt" | "checks" | "override">): Check {
  if (data.sentAt) return { ok: false, reason: "This discharge has already been sent to the insurer." };
  const failed = failedChecks(data.checks);
  if (failed.length > 0 && !overrideCovers(data)) {
    return { ok: false, reason: `Sending is blocked: ${failed.map((c) => CHECK_DEFS[c.key].name).join(", ")}.` };
  }
  return { ok: true };
}

/** Whether this person may record an override now, and with this reason. */
export function checkOverride(data: Pick<DischargeData, "sentAt" | "checks" | "override">, actor: DischargeActor, reason: string): Check {
  if (!isTeamLead(actor.role)) return { ok: false, reason: "Only a team lead can override a failed check." };
  if (data.sentAt) return { ok: false, reason: "This discharge has already been sent to the insurer." };
  if (reason.trim() === "") return { ok: false, reason: "Write the reason for the override." };
  if (failedChecks(data.checks).length === 0) return { ok: false, reason: "There is no failed check to override." };
  if (overrideCovers(data)) return { ok: false, reason: "An override is already recorded." };
  return { ok: true };
}

/** The line on the left of the action bar. */
export function actionBarMessage(data: Pick<DischargeData, "sentAt" | "checks" | "override">): string {
  if (data.sentAt) return `Sent for final approval on ${formatReceived(data.sentAt)}.`;
  const send = checkSend(data);
  if (send.ok === false) return send.reason;
  if (overrideCovers(data)) return "A team lead override is on record. Sending is allowed.";
  const { check } = summarizeChecks(data.checks);
  return check > 0 ? `Ready to send. ${check} ${check === 1 ? "check needs" : "checks need"} a look.` : "Ready to send.";
}

export const overrideLine = (override: NonNullable<DischargeData["override"]>) =>
  `Overridden by ${override.by.name} on ${formatReceived(override.at)}: ${override.reason}`;

// ── progress and clock ─────────────────────────────────────────────────────

export const DISCHARGE_STEPS: { key: DischargeStep; label: string }[] = [
  { key: "papers_ready", label: "Papers ready" },
  { key: "sent", label: "Sent to insurer" },
  { key: "final_approval", label: "Final approval" },
  { key: "claim_submitted", label: "Claim submitted" },
  { key: "paid", label: "Paid" },
];

export type DischargeStepState = "completed" | "current" | "pending";

/** The five steps with their state: those before the current step are completed, and a paid claim has them all done. */
export function dischargeSteps(step: DischargeStep): { key: DischargeStep; label: string; state: DischargeStepState }[] {
  const current = DISCHARGE_STEPS.findIndex((s) => s.key === step);
  return DISCHARGE_STEPS.map((s, index) => ({
    ...s,
    state: step === "paid" || index < current ? "completed" : index === current ? "current" : "pending",
  }));
}

/** The end of the insurer's time, from the moment the papers were actually sent. */
export const insurerDeadline = (sentAt: string, limitMinutes: number) => new Date(new Date(sentAt).getTime() + limitMinutes * 60_000).toISOString();

/** The insurer clock: not started before sending, then the time left from the real send time. */
export function insurerClock(data: Pick<DischargeData, "step" | "sentAt" | "deadlineAt">, now: Date): { text: string; tone: ClockTone } {
  if (!data.sentAt || !data.deadlineAt) return { text: CLOCK_NOT_STARTED, tone: "normal" };
  if (data.step === "claim_submitted" || data.step === "paid") return { text: "The insurer has answered", tone: "normal" };
  const left = timeLeft(data.deadlineAt, now);
  if (!left) return { text: CLOCK_NOT_STARTED, tone: "normal" };
  return { text: left.text, tone: clockTone(left.state) };
}
