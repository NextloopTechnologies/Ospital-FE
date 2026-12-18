// Query service for the Claim Detail page. The Query tab talks only to `claimQueryService`; today that is the mock.
// To use the real Query API: implement ClaimQueryService (map the responses into ClaimQuery) and change the single
// assignment at the bottom. The real service must also refuse steps that are not allowed (see lib/claimQuery.ts).
import type { ClaimQuery, ReplyStep } from "@/types/claimQuery";
import { mockClaimQueryService } from "@/services/claimQuery.mock";

export type QueryServiceOptions = { signal?: AbortSignal };

export interface ClaimQueryService {
  /** Every query on the claim, with its requested items and reply. */
  getQueries(claimId: string, options?: QueryServiceOptions): Promise<ClaimQuery[]>;
  getQuery(claimId: string, queryId: string, options?: QueryServiceOptions): Promise<ClaimQuery>;
  /** Attaches a file to a missing item and adds it to the claim's documents. Returns the query as it is afterwards. */
  attachFile(claimId: string, queryId: string, itemId: string, file: File, options?: QueryServiceOptions): Promise<ClaimQuery>;
  /**
   * Swaps the file on an item that already has one (a wrong file, or a Check item that needs a new document).
   * The new file is added to the claim's documents; a file that was uploaded for this item is removed from them.
   */
  replaceFile(claimId: string, queryId: string, itemId: string, file: File, options?: QueryServiceOptions): Promise<ClaimQuery>;
  /**
   * Takes the file off the item, which is missing again. A file that was uploaded for this item is also removed from the
   * claim's documents; a document that was already on the claim stays there.
   */
  removeFile(claimId: string, queryId: string, itemId: string, options?: QueryServiceOptions): Promise<ClaimQuery>;
  /** A person confirms a "check" item, which becomes done. */
  confirmItem(claimId: string, queryId: string, itemId: string, options?: QueryServiceOptions): Promise<ClaimQuery>;
  /** Saves the reply text. Does not move the reply and sends nothing to the insurer. */
  saveDraft(claimId: string, queryId: string, text: string, options?: QueryServiceOptions): Promise<ClaimQuery>;
  /**
   * Moves the reply one step on from `fromStep`: medical review, internal review, then sent to the insurer.
   * Refuses when the reply is no longer at `fromStep`, an item is not done, or a review would be skipped.
   */
  advanceReply(claimId: string, queryId: string, fromStep: ReplyStep, options?: QueryServiceOptions): Promise<ClaimQuery>;
}

export const claimQueryService: ClaimQueryService = mockClaimQueryService;
