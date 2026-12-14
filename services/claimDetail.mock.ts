// MOCK implementation of the Claim Detail service. It returns the same demo claim for any id and keeps changes in
// memory only (they are gone on reload). Test ids: "scenario-error" fails to load, "scenario-sparse" has missing values.
import { buildDemoClaim, buildSparseClaim } from "@/mocks/claimDetail";
import { NEXT_STATUSES, STATUS_NAMES } from "@/lib/claimStatus";
import type { ClaimDetail, ClaimDetailUpdate } from "@/types/claimDetail";
import type { ClaimDetailService, ServiceOptions } from "@/services/claimDetail";

const DELAY_MS = 500;
const store = new Map<string, ClaimDetail>();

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

export const mockClaimDetailService: ClaimDetailService = {
  async getClaimDetail(id: string, options?: ServiceOptions) {
    await wait(DELAY_MS, options?.signal);
    if (id.startsWith("scenario-error")) throw new Error("The claim service did not respond.");
    const existing = store.get(id);
    if (existing) return structuredClone(existing);
    const claim = id.startsWith("scenario-sparse") ? buildSparseClaim(id) : buildDemoClaim(id);
    store.set(id, claim);
    return structuredClone(claim);
  },

  async updateClaim(id: string, update: ClaimDetailUpdate, options?: ServiceOptions) {
    await wait(DELAY_MS, options?.signal);
    const claim = store.get(id) ?? buildDemoClaim(id);
    if (update.status) {
      if (!NEXT_STATUSES[claim.statusType]?.includes(update.status)) throw new Error("That status change is not allowed.");
      claim.statusType = update.status;
      claim.statusLabel = STATUS_NAMES[update.status];
    }
    store.set(id, claim);
    return structuredClone(claim);
  },
};
