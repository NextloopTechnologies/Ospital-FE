// Search on the Claims list. The list searches on the server; this adds the exact claim number (refNumber) check.
import { StatusType } from "@/types/claims";

export const CLAIM_SEARCH_PLACEHOLDER = "Search by claim number";
export const noClaimText = (term: string) => `No claim found for ${term}`;

/** how many claim number matches are read when the exact one is not on the first page */
const LOOKUP_TAKE = 100;

type Row = { refNumber?: string | null; status?: string | null };
type Query = Record<string, unknown>;
type Response<T> = { status?: number; data: { data: T[]; total?: number } };

/** The claim whose number is exactly what was typed, ignoring case. A draft has no detail page, so it never matches. */
export function findExactClaim<T extends Row>(rows: T[], term: string): T | null {
  const wanted = term.trim().toLowerCase();
  if (!wanted) return null;
  return rows.find((row) => row.refNumber?.toLowerCase() === wanted && row.status !== StatusType.DRAFT) ?? null;
}

/**
 * Reads one page of the list and, for a new search, the claim whose number matches exactly. When the matches do not fit
 * on the page, the claim number alone is asked for, with the same filters, so an exact match is not missed.
 */
export async function searchClaims<T extends Row>(getClaims: (query: Query) => Promise<Response<T>>, query: Query, term: string) {
  const res = await getClaims(query);
  if (res?.status !== 200) return null;
  const rows = res.data.data;
  const total = res.data.total ?? 0;
  let exact = findExactClaim(rows, term);
  if (!exact && term && total > rows.length) {
    const { patientName, hospitalName, ...filters } = query;
    try {
      const lookup = await getClaims({ ...filters, refNumber: term, skip: 0, take: LOOKUP_TAKE });
      if (lookup?.status === 200) exact = findExactClaim(lookup.data.data, term);
    } catch {
      // the filtered list is still shown
    }
  }
  return { rows, total, exact };
}
