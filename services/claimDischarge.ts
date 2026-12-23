// Discharge service for the Claim Detail page. The tab talks only to `claimDischargeService`; today that is the mock.
// To use the real Discharge API: implement ClaimDischargeService (map the responses into DischargeData) and change the
// single assignment at the bottom. The real service must also refuse what is not allowed (see lib/discharge.ts):
// sending with a failed check and no team lead override, an override by anyone else, or sending twice.
import type { CheckKey, DischargeActor, DischargeData } from "@/types/claimDischarge";
import { mockClaimDischargeService } from "@/services/claimDischarge.mock";

export type DischargeServiceOptions = { signal?: AbortSignal };

export interface ClaimDischargeService {
  /** The discharge of the claim, or null when it has not started. */
  getDischarge(claimId: string, options?: DischargeServiceOptions): Promise<DischargeData | null>;
  /**
   * Attaches a file to a failed paper check. The file becomes a document of the claim (stage Discharge) and the check
   * is worked out again. The papers already on the claim are never changed.
   */
  attachFile(claimId: string, key: CheckKey, file: File, options?: DischargeServiceOptions): Promise<DischargeData>;
  /** A person confirms a check that is waiting for confirmation (the patient name). */
  confirmCheck(claimId: string, key: CheckKey, options?: DischargeServiceOptions): Promise<DischargeData>;
  /** Works every check out again. Attached papers, confirmations and an override are kept. */
  runChecks(claimId: string, options?: DischargeServiceOptions): Promise<DischargeData>;
  /**
   * A team lead lets the failed checks through, with a written reason. Refused for anyone else, for an empty reason, and
   * when nothing fails. The reason is kept on the claim and added to Comments and history.
   */
  saveOverride(claimId: string, reason: string, actor: DischargeActor, options?: DischargeServiceOptions): Promise<DischargeData>;
  /**
   * Sends the discharge for final approval and starts the insurer's time from this moment. Refused when a check fails
   * without an override, and when it was sent already.
   */
  sendForFinalApproval(claimId: string, options?: DischargeServiceOptions): Promise<DischargeData>;
}

export const claimDischargeService: ClaimDischargeService = mockClaimDischargeService;
