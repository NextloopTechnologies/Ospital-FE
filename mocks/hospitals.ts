import type { ClaimsSummary, Hospital } from "@/types/hospital";

// Mock payload for the hospital list. Used only when NEXT_PUBLIC_USE_MOCK_API=true.
export const MOCK_HOSPITALS: Hospital[] = [
  { id: "mock-hospital-a", name: "Pune Pilot Hospital A" },
  { id: "mock-hospital-b", name: "Pune Pilot Hospital B" },
  { id: "mock-hospital-c", name: "Mumbai Pilot Hospital" },
];

// Mock claims summary. The totals across all hospitals are the base; a single hospital gets a share.
const ALL_HOSPITALS_SUMMARY: ClaimsSummary = {
  openCases: 6,
  totalClaims: 8,
  clocksAtRisk: 4,
  overdueClocks: 1,
  missingItems: 7,
  missingItemsCases: 3,
  approvedAwaitingAmount: 198000,
  approvedAwaitingClaims: 3,
};

const HOSPITAL_SHARES: Record<string, Partial<ClaimsSummary>> = {
  "mock-hospital-a": { openCases: 4, totalClaims: 5, clocksAtRisk: 3, overdueClocks: 1, missingItems: 4, missingItemsCases: 2, approvedAwaitingAmount: 120000, approvedAwaitingClaims: 2 },
  "mock-hospital-b": { openCases: 2, totalClaims: 3, clocksAtRisk: 1, overdueClocks: 0, missingItems: 3, missingItemsCases: 1, approvedAwaitingAmount: 78000, approvedAwaitingClaims: 1 },
};

// Real hospital ids are not known to the mock, so they get stable figures derived from the id.
const derivedShare = (hospitalId: string): Partial<ClaimsSummary> => {
  const n = [...hospitalId].reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  const totalClaims = 2 + (n % 5);
  const openCases = 1 + (n % totalClaims);
  return {
    totalClaims,
    openCases,
    clocksAtRisk: n % 4,
    overdueClocks: n % 2,
    missingItems: n % 6,
    missingItemsCases: n % 3,
    approvedAwaitingAmount: (n % 9) * 15000,
    approvedAwaitingClaims: n % 3,
  };
};

export const getMockClaimsSummary = (hospitalId?: string): ClaimsSummary => ({
  ...ALL_HOSPITALS_SUMMARY,
  ...(hospitalId ? HOSPITAL_SHARES[hospitalId] ?? derivedShare(hospitalId) : {}),
});
