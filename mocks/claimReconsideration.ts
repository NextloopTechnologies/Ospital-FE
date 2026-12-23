// MOCK data for the Reconsideration tab. Replace by mapping the Reconsideration API response into `ReconsiderationData`.
// The papers a letter can attach are the claim's own documents (see mocks/claimDetail.ts), referenced by id.
import type { ReconsiderationData, ReviewRequest } from "@/types/claimReconsideration";

const pad = (n: number) => String(n).padStart(2, "0");
const dateOnly = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const daysFrom = (now: Date, days: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + days);

export const AI_LETTER = `To the Claims Review Team, TPA One

Subject: Request to review the rejection of claim ID25326001 (Sunita Patil)

The claim was rejected on 06 Dec 2026 (ref TPAO-RJ-5521) because the admission was not found medically necessary. The attached papers show six weeks of pain despite medicines and physiotherapy (clinic paper), grade 4 changes on the investigations and the treating doctor's reasons for choosing surgery.

We request you to review the decision and approve the claim of Rs 2,96,400.

Pune Pilot Hospital A`;

/** The AI's pick from the claim's documents: pre-auth form, clinic paper, blood report and admission note. */
export const AI_SUGGESTED_DOCUMENT_IDS = ["d1", "d2", "d3", "d8"];

export const REVIEWER_NAME = "Dr. Meera Iyer";

const draftRequest = (): ReviewRequest => ({
  id: "rr-1",
  attempt: 1,
  letter: AI_LETTER,
  selectedDocumentIds: [...AI_SUGGESTED_DOCUMENT_IDS],
  currentStep: "drafted",
  medicalReviewStatus: "pending",
  approvedBy: null,
  sentAt: null,
  insurerDecision: null,
  returned: null,
});

/**
 * A rejected claim with the letter drafted but not sent (the first Figma screen). `now` makes the appeal window
 * 5 days away. Other states are built from this one: see `buildScenario`.
 */
export function buildDemoReconsideration(now: Date = new Date()): ReconsiderationData {
  return {
    rejection: {
      id: "rej-1",
      payerName: "TPA One",
      rejectedAt: "2026-12-06",
      reference: "TPAO-RJ-5521",
      appealDeadline: dateOnly(daysFrom(now, 5)),
      originalReason:
        "The admission is not found medically necessary. The records do not show that medicines and physiotherapy were tried first.\nThe insurer will look again if new records or a reasoned letter are sent within the appeal window.",
      claimedAmount: 296400,
      paidAmount: 0,
      cause: "medical_necessity",
      causeSuggestedByAI: "medical_necessity",
      preventableBy: "hospital",
      medicalReviewStatus: "pending",
    },
    requests: [draftRequest()],
    aiDraft: { letter: AI_LETTER, suggestedDocumentIds: [...AI_SUGGESTED_DOCUMENT_IDS] },
    acceptance: null,
    writeOff: null,
  };
}

/**
 * The states the tab can be in, picked by a claim id that starts with the scenario name (for demos and tests):
 * no-rejection, no-request, medical-pending, medical-done, sent, decided, upheld, history, accepted, writeoff-pending.
 * Any other id gives the demo state. Ids that start with "scenario-" and end in "-error" only change the service.
 */
export function buildScenario(claimId: string, now: Date = new Date()): ReconsiderationData {
  const data = buildDemoReconsideration(now);
  const is = (name: string) => claimId.startsWith(`scenario-${name}`);
  const request = data.requests[0];
  const sentAt = new Date(now.getTime() - 24 * 3600_000).toISOString();

  if (is("no-rejection")) return { ...data, rejection: null, requests: [] };
  if (is("no-request")) return { ...data, requests: [] };
  if (is("medical-pending")) {
    Object.assign(request, { currentStep: "medical_review", medicalReviewStatus: "in_review" });
  } else if (is("medical-done")) {
    Object.assign(request, { currentStep: "medical_review", medicalReviewStatus: "approved", approvedBy: REVIEWER_NAME });
    data.rejection!.medicalReviewStatus = "confirmed";
  } else if (is("sent")) {
    Object.assign(request, { currentStep: "sent", medicalReviewStatus: "approved", approvedBy: REVIEWER_NAME, sentAt });
    data.rejection!.medicalReviewStatus = "confirmed";
  } else if (is("decided")) {
    Object.assign(request, {
      currentStep: "decided",
      medicalReviewStatus: "approved",
      approvedBy: REVIEWER_NAME,
      sentAt,
      insurerDecision: { decidedAt: now.toISOString(), outcome: "overturned", note: "The new papers support the surgery." },
    });
    data.rejection!.medicalReviewStatus = "confirmed";
  } else if (is("upheld")) {
    // the insurer rejected the appeal and nothing newer exists: another appeal can start
    Object.assign(request, {
      currentStep: "decided",
      medicalReviewStatus: "approved",
      approvedBy: REVIEWER_NAME,
      sentAt,
      insurerDecision: { decidedAt: now.toISOString(), outcome: "upheld", note: "The records still do not show that other treatment was tried." },
    });
    data.rejection!.medicalReviewStatus = "confirmed";
  } else if (is("history")) {
    // an earlier attempt the insurer answered, and a new draft after it
    data.requests = [
      {
        ...draftRequest(),
        id: "rr-0",
        attempt: 1,
        currentStep: "decided",
        medicalReviewStatus: "approved",
        approvedBy: REVIEWER_NAME,
        sentAt: "2026-12-08T11:30:00",
        insurerDecision: { decidedAt: "2026-12-10T16:00:00", outcome: "upheld", note: "The records still do not show that other treatment was tried." },
      },
      { ...draftRequest(), id: "rr-1", attempt: 2 },
    ];
    data.rejection!.medicalReviewStatus = "confirmed";
  } else if (is("accepted")) {
    data.acceptance = { acceptedAt: now.toISOString(), acceptedBy: "Asha Verma", status: "accepted" };
  } else if (is("writeoff-pending")) {
    data.writeOff = {
      id: "wo-1",
      reason: "The records do not support an appeal. The cost cannot be recovered from the patient.",
      status: "pending_approval",
      proposedAt: now.toISOString(),
      approvedBy: null,
    };
  }
  return data;
}
