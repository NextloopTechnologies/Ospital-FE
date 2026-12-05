/** A hospital a Claim Desk user can work in. The id is the hospital user id the API filters by. */
export type Hospital = {
  id: string;
  name: string;
};

/** Figures for the cards above the claims table (all claims, or one hospital's). */
export type ClaimsSummary = {
  openCases: number;
  totalClaims: number;
  clocksAtRisk: number;
  overdueClocks: number;
  missingItems: number;
  missingItemsCases: number;
  approvedAwaitingAmount: number;
  approvedAwaitingClaims: number;
};
