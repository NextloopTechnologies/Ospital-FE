import type { ClaimDocument, ClaimWorkflow, DocumentStage, StageKey } from "@/types/claimDetail";

export const STAGES: { key: StageKey; label: string }[] = [
  { key: "PRE_AUTH", label: "Pre-Auth" },
  { key: "ENHANCEMENT", label: "Enhancement" },
  { key: "DISCHARGE", label: "Discharge" },
  { key: "SETTLEMENT", label: "Settlement" },
  { key: "SETTLED", label: "Settled" },
];

export type StepState = "completed" | "current" | "upcoming";

export type WorkflowStep = {
  key: StageKey;
  label: string;
  number: number;
  state: StepState;
  /** completed: what happened; current: what is going on; upcoming: "Not started" */
  note: string;
  auto: boolean;
};

const NOT_STARTED = "Not started";

/**
 * Works out each step's state from the workflow data: steps before the current stage are completed,
 * the current stage is current, the rest are not started. Nothing about the active step is fixed in the UI.
 */
export function deriveSteps(workflow: ClaimWorkflow | null | undefined): WorkflowStep[] {
  const currentIndex = workflow?.currentStage ? STAGES.findIndex((s) => s.key === workflow.currentStage) : -1;
  return STAGES.map((stage, index) => {
    const state: StepState = workflow?.closed
      ? "completed"
      : currentIndex === -1
        ? "upcoming"
        : index < currentIndex
          ? "completed"
          : index === currentIndex
            ? "current"
            : "upcoming";
    const given = workflow?.notes?.[stage.key]?.trim();
    const note = state === "upcoming" ? NOT_STARTED : given || (state === "completed" ? "Completed" : "In progress");
    return {
      key: stage.key,
      label: stage.label,
      number: index + 1,
      state,
      note,
      auto: !!workflow?.autoSteps?.some((a) => a.stage === stage.key),
    };
  });
}

export const DOCUMENT_STAGE_LABELS: Record<DocumentStage, string> = {
  PRE_AUTH: "Pre-Auth",
  ENHANCEMENT: "Enhancement",
  QUERY: "Query",
  DISCHARGE: "Discharge",
};

const timeOf = (doc: ClaimDocument) => {
  const t = doc.date ? new Date(doc.date).getTime() : NaN;
  return Number.isNaN(t) ? -Infinity : t;
};

/** Newest first; documents without a date go last; equal dates keep their original order. */
export function sortDocumentsNewestFirst(documents: ClaimDocument[]): ClaimDocument[] {
  return documents
    .map((doc, index) => ({ doc, index }))
    .sort((a, b) => timeOf(b.doc) - timeOf(a.doc) || a.index - b.index)
    .map(({ doc }) => doc);
}
