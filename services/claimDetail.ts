// Claim Detail service. The page talks only to `claimDetailService`; today that is the mock.
// To use the real Claim API: implement ClaimDetailService (fetch the claim and map it into ClaimDetail,
// send updates through the existing claim update call) and change the single assignment at the bottom.
import type { ClaimDetail, ClaimDetailUpdate } from "@/types/claimDetail";
import { mockClaimDetailService } from "@/services/claimDetail.mock";

export type ServiceOptions = { signal?: AbortSignal };

export interface ClaimDetailService {
  getClaimDetail(id: string, options?: ServiceOptions): Promise<ClaimDetail>;
  /** Saves the change and returns the claim as it is afterwards. */
  updateClaim(id: string, update: ClaimDetailUpdate, options?: ServiceOptions): Promise<ClaimDetail>;
}

export const claimDetailService: ClaimDetailService = mockClaimDetailService;
