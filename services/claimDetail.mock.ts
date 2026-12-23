// MOCK implementation of the Claim Detail service. It returns the same demo claim for any id and keeps changes in
// memory only (they are gone on reload). Test ids: "scenario-error" fails to load, "scenario-sparse" has missing values.
import { buildDemoClaim, buildSparseClaim } from "@/mocks/claimDetail";
import { NEXT_STATUSES, STATUS_NAMES } from "@/lib/claimStatus";
import { StatusType } from "@/types/claims";
import type { ClaimDetail, ClaimDetailUpdate, ClaimDocument } from "@/types/claimDetail";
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

function claimFor(id: string): ClaimDetail {
  let claim = store.get(id);
  if (!claim) {
    claim = id.startsWith("scenario-sparse") ? buildSparseClaim(id) : buildDemoClaim(id);
    store.set(id, claim);
  }
  return claim;
}

/** Used by the mock Query service so a file attached to a query item also shows in the Documents tab. */
export function addMockClaimDocument(claimId: string, document: ClaimDocument) {
  const claim = claimFor(claimId);
  if (!claim.documents.some((d) => d.id === document.id)) claim.documents.push(document);
}

/** The claim's documents, for the mock Documents service: there is one list, this one. */
export function listMockClaimDocuments(claimId: string): ClaimDocument[] {
  return claimFor(claimId).documents;
}

/** Used by the mock Query service when a file attached to a query item is removed or replaced. */
export function removeMockClaimDocument(claimId: string, documentId: string) {
  const claim = claimFor(claimId);
  claim.documents = claim.documents.filter((d) => d.id !== documentId);
}

/**
 * Used by the mock Reconsideration service when a rejection is accepted. The status list has no "Closed" value, so the
 * claim keeps the Denied status and its label says Closed. The real API needs a Closed status.
 */
export function closeMockClaimAsRejected(claimId: string) {
  const claim = claimFor(claimId);
  claim.statusType = StatusType.DENIED;
  claim.statusLabel = "Closed (rejected)";
}

/** Used by the mock Settlement service: closing the claim once every deduction is decided. */
export function closeMockClaimAsSettled(claimId: string) {
  const claim = claimFor(claimId);
  claim.statusType = StatusType.SETTLED;
  claim.statusLabel = "Closed";
}

/** Used by the mock Query service: the Query tab count is the number of open queries. */
export function setMockClaimQueryCount(claimId: string, count: number) {
  claimFor(claimId).queryCount = count;
}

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
