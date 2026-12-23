// Reconsideration service for the Claim Detail page. The tab talks only to `claimReconsiderationService`; today that
// is the mock. To use the real Reconsideration API: implement ClaimReconsiderationService (map the responses into
// ReconsiderationData) and change the single assignment at the bottom. The real service must also refuse steps that are
// not allowed (see lib/reconsideration.ts): the buttons being disabled is not enough.
import type { PreventableBy, ReconStep, ReconsiderationData, RejectionCause, ReviewActor, ReviewRequest } from "@/types/claimReconsideration";
import { mockClaimReconsiderationService } from "@/services/claimReconsideration.mock";

export type ReconsiderationServiceOptions = { signal?: AbortSignal };

export interface ClaimReconsiderationService {
  /** The rejection, every review request, the AI draft, and any acceptance or write-off proposal. */
  getReconsideration(claimId: string, options?: ReconsiderationServiceOptions): Promise<ReconsiderationData>;
  /** Records the cause and who could have prevented it. A medical-necessity cause then waits for the reviewer. */
  updateCause(claimId: string, cause: RejectionCause, preventableBy: PreventableBy | null, options?: ReconsiderationServiceOptions): Promise<ReconsiderationData>;
  /** Saves the letter and the chosen papers (copies of claim documents). Sends nothing. Only until it goes to review. */
  saveLetterDraft(claimId: string, letter: string, selectedDocumentIds: string[], options?: ReconsiderationServiceOptions): Promise<ReconsiderationData>;
  /**
   * Moves the newest request one step on from `fromStep`: to medical review, or from an approved review to the insurer.
   * Refuses when the request is no longer at `fromStep`, the letter or papers are missing, or the medical review
   * (including the confirmation of a medical-necessity cause) is not done.
   */
  advanceReconsideration(claimId: string, fromStep: ReconStep, options?: ReconsiderationServiceOptions): Promise<ReconsiderationData>;
  /**
   * The medical reviewer approves the letter's medical argument and, when it is the cause, confirms "Medical necessity".
   * Refuses anyone who is not a medical reviewer; the approval is recorded under the name of `actor`.
   */
  confirmMedicalReview(claimId: string, actor: ReviewActor, options?: ReconsiderationServiceOptions): Promise<ReconsiderationData>;
  /**
   * The medical reviewer sends the letter back with a reason. It returns to the draft step and can be edited again.
   * Refuses anyone who is not a medical reviewer, a blank reason, and a letter that is not in medical review.
   */
  returnMedicalReview(claimId: string, reason: string, actor: ReviewActor, options?: ReconsiderationServiceOptions): Promise<ReconsiderationData>;
  /**
   * Starts the next attempt after the insurer upheld the newest one: a new draft that begins from the last letter and
   * papers. Refuses while the newest attempt is still open, after an approval, after an acceptance, or once the appeal
   * window has closed.
   */
  startNewAppeal(claimId: string, options?: ReconsiderationServiceOptions): Promise<ReconsiderationData>;
  /** Records that the insurer was right and closes the claim as rejected. The cause stays on record for reporting. */
  acceptRejection(claimId: string, options?: ReconsiderationServiceOptions): Promise<ReconsiderationData>;
  /** Records a write-off proposal that waits for the hospital administrator. The claim is not changed. */
  proposeWriteOff(claimId: string, reason: string, options?: ReconsiderationServiceOptions): Promise<ReconsiderationData>;
  /** The reconsideration attempts only (not acceptances or write-offs), newest first. */
  getReviewRequests(claimId: string, options?: ReconsiderationServiceOptions): Promise<ReviewRequest[]>;
}

export const claimReconsiderationService: ClaimReconsiderationService = mockClaimReconsiderationService;
