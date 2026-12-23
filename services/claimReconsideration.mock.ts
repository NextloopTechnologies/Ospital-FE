// MOCK implementation of the Reconsideration service. Everything is kept in memory (gone on reload).
// Test ids pick a starting state (see mocks/claimReconsideration.ts): "scenario-no-rejection", "scenario-no-request",
// "scenario-medical-pending", "scenario-medical-done", "scenario-sent", "scenario-decided", "scenario-history",
// "scenario-accepted", "scenario-writeoff-pending". "scenario-error" fails to load; "scenario-cause-error",
// "scenario-save-error", "scenario-advance-error", "scenario-return-error", "scenario-appeal-error", "scenario-accept-error" and "scenario-writeoff-error" fail that action.
// The rules are checked here too, not only by the buttons. Accepting also closes the claim in claimDetail.mock.ts.
import { buildScenario } from "@/mocks/claimReconsideration";
import { closeMockClaimAsRejected } from "@/services/claimDetail.mock";
import {
  activeRequest,
  checkAccept,
  checkReconAction,
  checkWriteOffReason,
  confirmationFor,
  causeNeedsConfirmation,
  checkNewAppeal,
  checkReturnReason,
  checkReviewer,
  isCause,
  isPreventableBy,
  sortRequestsNewestFirst,
} from "@/lib/reconsideration";
import type { ClaimReconsiderationService, ReconsiderationServiceOptions } from "@/services/claimReconsideration";
import type { ReconsiderationData, Rejection, ReviewRequest } from "@/types/claimReconsideration";

const DELAY_MS = 400;
const store = new Map<string, ReconsiderationData>();
let counter = 0;

const wait = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    if (signal?.aborted) return reject(new DOMException("Aborted", "AbortError"));
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        reject(new DOMException("Aborted", "AbortError"));
      },
      { once: true },
    );
  });

function dataOf(claimId: string): ReconsiderationData {
  let data = store.get(claimId);
  if (!data) {
    data = buildScenario(claimId);
    store.set(claimId, data);
  }
  return data;
}

/** The data for a change: there must be a rejection, and the claim must not be closed already. */
function openRejection(claimId: string): { data: ReconsiderationData; rejection: Rejection } {
  const data = dataOf(claimId);
  if (!data.rejection) throw new Error("This claim has no rejection.");
  if (data.acceptance) throw new Error("The rejection was accepted. The claim is closed.");
  return { data, rejection: data.rejection };
}

const failIf = (claimId: string, scenario: string, message: string) => {
  if (claimId.startsWith(scenario)) throw new Error(message);
};

export const mockClaimReconsiderationService: ClaimReconsiderationService = {
  async getReconsideration(claimId, options?: ReconsiderationServiceOptions) {
    await wait(DELAY_MS, options?.signal);
    failIf(claimId, "scenario-error", "The reconsideration service did not respond.");
    return structuredClone(dataOf(claimId));
  },

  async updateCause(claimId, cause, preventableBy, options?: ReconsiderationServiceOptions) {
    await wait(DELAY_MS, options?.signal);
    failIf(claimId, "scenario-cause-error", "The cause could not be saved.");
    const { data, rejection } = openRejection(claimId);
    if (!isCause(cause)) throw new Error("Choose a cause from the list.");
    if (preventableBy !== null && !isPreventableBy(preventableBy)) throw new Error("Choose who could have prevented it from the list.");
    rejection.cause = cause;
    rejection.preventableBy = preventableBy;
    // choosing "Medical necessity" never confirms it: a medical reviewer does
    rejection.medicalReviewStatus = confirmationFor(cause, rejection.medicalReviewStatus);
    return structuredClone(data);
  },

  async saveLetterDraft(claimId, letter, selectedDocumentIds, options?: ReconsiderationServiceOptions) {
    await wait(DELAY_MS, options?.signal);
    failIf(claimId, "scenario-save-error", "The letter could not be saved.");
    const { data } = openRejection(claimId);
    const ids = [...new Set(selectedDocumentIds)];
    const request = activeRequest(data.requests);
    if (request && request.currentStep !== "drafted") throw new Error("The letter has already gone to review. It cannot be changed.");
    if (request) {
      request.letter = letter;
      request.selectedDocumentIds = ids;
    } else {
      data.requests.push({
        id: `rr-${++counter}`,
        attempt: 1,
        letter,
        selectedDocumentIds: ids,
        currentStep: "drafted",
        medicalReviewStatus: "pending",
        approvedBy: null,
        sentAt: null,
        insurerDecision: null,
        returned: null,
      });
    }
    return structuredClone(data);
  },

  async advanceReconsideration(claimId, fromStep, options?: ReconsiderationServiceOptions) {
    await wait(DELAY_MS, options?.signal);
    failIf(claimId, "scenario-advance-error", "The request could not be moved on.");
    const { data, rejection } = openRejection(claimId);
    const request = activeRequest(data.requests);
    if (!request) throw new Error("Save the letter first.");
    if (request.currentStep !== fromStep) throw new Error("The request has already moved on. Reload and try again.");
    const check = checkReconAction({ request, rejection, letter: request.letter, selectedDocumentIds: request.selectedDocumentIds });
    if (check.ok === false) throw new Error(check.reason);
    if (check.action === "request_review") {
      request.currentStep = "medical_review";
      request.medicalReviewStatus = "in_review";
      request.returned = null;
    } else if (check.action === "send") {
      request.currentStep = "sent";
      request.sentAt = new Date().toISOString();
    } else {
      throw new Error("The medical review is not complete.");
    }
    return structuredClone(data);
  },

  async confirmMedicalReview(claimId, actor, options?: ReconsiderationServiceOptions) {
    await wait(DELAY_MS, options?.signal);
    failIf(claimId, "scenario-advance-error", "The medical review could not be saved.");
    const { data, rejection } = openRejection(claimId);
    const who = checkReviewer(actor);
    if (who.ok === false) throw new Error(who.reason);
    const request = activeRequest(data.requests);
    if (!request || request.currentStep !== "medical_review") throw new Error("The letter has not been sent for medical review.");
    if (request.medicalReviewStatus === "approved" && !causeNeedsConfirmation(rejection)) throw new Error("The medical review is already done.");
    request.medicalReviewStatus = "approved";
    request.approvedBy = actor.name; // the person who really approved, never a fixed name
    if (rejection.cause === "medical_necessity") rejection.medicalReviewStatus = "confirmed";
    return structuredClone(data);
  },

  async returnMedicalReview(claimId, reason, actor, options?: ReconsiderationServiceOptions) {
    await wait(DELAY_MS, options?.signal);
    failIf(claimId, "scenario-return-error", "The letter could not be sent back.");
    const { data, rejection } = openRejection(claimId);
    const who = checkReviewer(actor);
    if (who.ok === false) throw new Error(who.reason);
    const why = checkReturnReason(reason);
    if (why.ok === false) throw new Error(why.reason);
    const request = activeRequest(data.requests);
    if (!request || request.currentStep !== "medical_review") throw new Error("The letter is not in medical review.");
    request.currentStep = "drafted";
    request.medicalReviewStatus = "pending";
    request.approvedBy = null;
    request.returned = { by: actor.name, reason: reason.trim(), at: new Date().toISOString() };
    rejection.medicalReviewStatus = confirmationFor(rejection.cause, "pending"); // a medical cause must be confirmed again
    return structuredClone(data);
  },

  async startNewAppeal(claimId, options?: ReconsiderationServiceOptions) {
    await wait(DELAY_MS, options?.signal);
    failIf(claimId, "scenario-appeal-error", "The new appeal could not be started.");
    const { data, rejection } = openRejection(claimId);
    const check = checkNewAppeal(data);
    if (check.ok === false) throw new Error(check.reason);
    const last = activeRequest(data.requests)!;
    data.requests.push({
      id: `rr-${++counter}`,
      attempt: last.attempt + 1,
      letter: last.letter,
      selectedDocumentIds: [...last.selectedDocumentIds],
      currentStep: "drafted",
      medicalReviewStatus: "pending",
      approvedBy: null,
      sentAt: null,
      insurerDecision: null,
      returned: null,
    });
    rejection.medicalReviewStatus = confirmationFor(rejection.cause, "pending"); // the new letter is reviewed again
    return structuredClone(data);
  },

  async acceptRejection(claimId, options?: ReconsiderationServiceOptions) {
    await wait(DELAY_MS, options?.signal);
    failIf(claimId, "scenario-accept-error", "The rejection could not be recorded as accepted.");
    const { data, rejection } = openRejection(claimId);
    const check = checkAccept(rejection);
    if (check.ok === false) throw new Error(check.reason);
    data.acceptance = { acceptedAt: new Date().toISOString(), acceptedBy: "Asha Verma", status: "accepted" };
    closeMockClaimAsRejected(claimId); // the cause stays on the rejection, for the monthly report
    return structuredClone(data);
  },

  async proposeWriteOff(claimId, reason, options?: ReconsiderationServiceOptions) {
    await wait(DELAY_MS, options?.signal);
    failIf(claimId, "scenario-writeoff-error", "The write-off could not be sent for approval.");
    const { data } = openRejection(claimId);
    const check = checkWriteOffReason(reason);
    if (check.ok === false) throw new Error(check.reason);
    if (data.writeOff?.status === "pending_approval") throw new Error("A write-off is already waiting for approval.");
    // only a proposal is recorded: nothing is written off and the claim is not changed until the administrator approves
    data.writeOff = { id: `wo-${++counter}`, reason: reason.trim(), status: "pending_approval", proposedAt: new Date().toISOString(), approvedBy: null };
    return structuredClone(data);
  },

  async getReviewRequests(claimId, options?: ReconsiderationServiceOptions): Promise<ReviewRequest[]> {
    await wait(DELAY_MS, options?.signal);
    failIf(claimId, "scenario-error", "The reconsideration service did not respond.");
    return structuredClone(sortRequestsNewestFirst(dataOf(claimId).requests));
  },
};
