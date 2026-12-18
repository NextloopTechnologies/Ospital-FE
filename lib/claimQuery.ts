import type { ClaimQuery, QueryItem, QueryType, ReplyStep } from "@/types/claimQuery";

// Rules of the Query tab. The UI uses them to show buttons and messages, and the service uses the same functions
// to refuse a step that is not allowed, so a button that is enabled by mistake still cannot skip a review.

export const QUERY_TYPE_LABELS: Record<QueryType, string> = {
  medical: "Medical",
  administrative: "Administrative",
  billing: "Billing",
};

export const isMedical = (query: Pick<ClaimQuery, "type">) => query.type === "medical";
export const isOpen = (query: Pick<ClaimQuery, "status">) => query.status === "open";

/** The number in "Query (n)": open queries only. */
export const countOpenQueries = (queries: Pick<ClaimQuery, "status">[]) => queries.filter(isOpen).length;

const timeOf = (value: string) => {
  const t = new Date(value).getTime();
  return Number.isNaN(t) ? 0 : t;
};

/** Newest received first. */
export const sortQueriesNewestFirst = <T extends Pick<ClaimQuery, "receivedAt">>(queries: T[]): T[] =>
  [...queries].sort((a, b) => timeOf(b.receivedAt) - timeOf(a.receivedAt));

/** The query to show first: the open one with the earliest deadline, else the newest. */
export function defaultQueryId(queries: ClaimQuery[]): string | null {
  const open = queries.filter(isOpen).sort((a, b) => (a.deadlineAt ? timeOf(a.deadlineAt) : Infinity) - (b.deadlineAt ? timeOf(b.deadlineAt) : Infinity));
  return open[0]?.id ?? sortQueriesNewestFirst(queries)[0]?.id ?? null;
}

// ── requested items ────────────────────────────────────────────────────────

/** Items that are not Done yet (missing, or waiting for a person to confirm). */
export const pendingItemCount = (items: Pick<QueryItem, "status">[]) => items.filter((item) => item.status !== "done").length;

export function itemsSummary(items: Pick<QueryItem, "status">[]): string {
  const pending = pendingItemCount(items);
  if (items.length === 0) return "The insurer did not ask for any items.";
  if (pending === 0) return "All requested items are complete.";
  return `${pending} ${pending === 1 ? "item" : "items"} still missing. Attach a file to each one, or confirm it if the file is already there.`;
}

export const ITEM_STATUS_LABELS = { missing: "Missing", check: "Check", done: "Done" } as const;

// ── reply workflow ─────────────────────────────────────────────────────────

export const REPLY_STEPS: { key: ReplyStep; label: string }[] = [
  { key: "drafted", label: "Reply drafted" },
  { key: "medical_review", label: "Medical review" },
  { key: "internal_review", label: "Internal review" },
  { key: "sent", label: "Sent to insurer" },
];

export type ReplyStepState = "completed" | "current" | "pending" | "skipped";

/** The four steps with their state. A non-medical query skips Medical review. A sent reply has every step completed. */
export function replySteps(query: Pick<ClaimQuery, "type" | "reply">): { key: ReplyStep; label: string; state: ReplyStepState }[] {
  const current = REPLY_STEPS.findIndex((s) => s.key === query.reply.currentStep);
  const sent = query.reply.currentStep === "sent";
  return REPLY_STEPS.map((step, index) => {
    if (step.key === "medical_review" && !isMedical(query)) return { ...step, state: "skipped" as const };
    const state: ReplyStepState = sent || index < current ? "completed" : index === current ? "current" : "pending";
    return { ...step, state };
  });
}

/** The step a reply moves to next, or null when it has been sent. Medical review is skipped for other queries. */
export function nextReplyStep(query: Pick<ClaimQuery, "type" | "reply">): ReplyStep | null {
  switch (query.reply.currentStep) {
    case "drafted":
      return isMedical(query) ? "medical_review" : "internal_review";
    case "medical_review":
      return "internal_review";
    case "internal_review":
      return "sent";
    default:
      return null;
  }
}

export const ADVANCE_LABELS: Record<Exclude<ReplyStep, "drafted">, string> = {
  medical_review: "Send for medical review",
  internal_review: "Send for internal review",
  sent: "Send to insurer",
};

export const SEND_RULE = "To send: attach every item and get the medical review.";

export type AdvanceCheck = { ok: true; next: ReplyStep; label: string } | { ok: false; reason: string; label: string | null };

/**
 * Whether the reply can move to its next step now. Every step needs a written reply and every requested item Done.
 * Because steps only move one at a time, a reply can reach "Send to insurer" only after the required reviews.
 */
export function checkAdvance(query: ClaimQuery): AdvanceCheck {
  const next = nextReplyStep(query);
  if (query.status !== "open" || !next) return { ok: false, reason: "This query has been answered. It cannot be changed.", label: null };
  const label = ADVANCE_LABELS[next as Exclude<ReplyStep, "drafted">];
  if (query.reply.draftText.trim() === "") return { ok: false, reason: "Write the reply first.", label };
  const pending = pendingItemCount(query.items);
  if (pending > 0) return { ok: false, reason: `${pending} ${pending === 1 ? "item is" : "items are"} not done yet.`, label };
  if (next === "sent" && isMedical(query) && query.reply.medicalReviewStatus !== "approved") {
    return { ok: false, reason: "The medical review is not complete.", label };
  }
  return { ok: true, next, label };
}

/** The review fields that go with a reply step, so the steps and the review statuses never disagree. */
export function reviewStatusesFor(query: Pick<ClaimQuery, "type">, step: ReplyStep) {
  const medical = isMedical(query);
  const order: ReplyStep[] = ["drafted", "medical_review", "internal_review", "sent"];
  const at = order.indexOf(step);
  return {
    medicalReviewStatus: !medical ? ("not_required" as const) : at > 1 ? ("approved" as const) : at === 1 ? ("in_review" as const) : ("pending" as const),
    internalReviewStatus: at === 3 ? ("approved" as const) : at === 2 ? ("in_review" as const) : ("pending" as const),
  };
}

// ── deadline ───────────────────────────────────────────────────────────────

export type ClockTone = "normal" | "amber" | "red";

/** Colour of the reply clock: normal with time to spare, amber within the last hour, red once it has passed. */
export const clockTone = (state: "ok" | "soon" | "expired" | undefined): ClockTone => (state === "expired" ? "red" : state === "soon" ? "amber" : "normal");
