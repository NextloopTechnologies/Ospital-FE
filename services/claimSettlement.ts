// Settlement service for the Claim Detail page. The tab talks only to `claimSettlementService`; today that is the mock.
// To use the real Settlement API: implement ClaimSettlementService (map the responses into SettlementData) and change the
// single assignment at the bottom. The real service must also refuse what is not allowed (see lib/settlement.ts):
// changing an automatic deduction, and closing the claim while a deduction is undecided or after it is closed.
import type { PreventableBy } from "@/types/claimReconsideration";
import type { AdviceDocument, SettlementData } from "@/types/claimSettlement";
import { mockClaimSettlementService } from "@/services/claimSettlement.mock";

export type SettlementServiceOptions = { signal?: AbortSignal };

export interface ClaimSettlementService {
  getSettlement(claimId: string, options?: SettlementServiceOptions): Promise<SettlementData>;
  /** Matches an uploaded payment advice to the claim; the returned data holds the payment read from it. */
  recordPaymentAdvice(claimId: string, advice: AdviceDocument, options?: SettlementServiceOptions): Promise<SettlementData>;
  /** Who could have prevented a deduction. Refused for an automatic deduction. */
  setPreventableBy(claimId: string, deductionId: string, value: PreventableBy, options?: SettlementServiceOptions): Promise<SettlementData>;
  acceptDeduction(claimId: string, deductionId: string, options?: SettlementServiceOptions): Promise<SettlementData>;
  /** Marks the deduction disputed. The dispute itself is worked in the Reconsideration tab. */
  disputeDeduction(claimId: string, deductionId: string, options?: SettlementServiceOptions): Promise<SettlementData>;
  /** Takes a decision back so the deduction is undecided again ("Change"). */
  changeDecision(claimId: string, deductionId: string, options?: SettlementServiceOptions): Promise<SettlementData>;
  /** Closes the claim. Refused while a deduction is undecided, and when it is closed already. */
  closeClaim(claimId: string, options?: SettlementServiceOptions): Promise<SettlementData>;
}

export const claimSettlementService: ClaimSettlementService = mockClaimSettlementService;
