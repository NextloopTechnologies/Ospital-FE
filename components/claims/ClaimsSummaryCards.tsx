"use client";

import { SummaryCard } from "@/components/SummaryCard";
import { formatRupees } from "@/lib/hospitalSelection";
import type { ClaimsSummary } from "@/types/hospital";

// The four figures above the claims table. The data comes from services/hospitals#getClaimsSummary.
export function ClaimsSummaryCards({ summary }: { summary: ClaimsSummary | null }) {
  const s = summary;
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4" data-testid="claims-summary">
      <SummaryCard title="Open cases" value={s?.openCases ?? "–"} note={`of ${s?.totalClaims ?? 0} claims`} />
      <SummaryCard title="Clocks at risk" value={s?.clocksAtRisk ?? "–"} note={`${s?.overdueClocks ?? 0} overdue`} />
      <SummaryCard title="Missing items" value={s?.missingItems ?? "–"} note={`in ${s?.missingItemsCases ?? 0} cases`} />
      <SummaryCard
        title="Approved, awaiting payment"
        value={s ? formatRupees(s.approvedAwaitingAmount) : "–"}
        note={`from ${s?.approvedAwaitingClaims ?? 0} claims`}
      />
    </div>
  );
}
