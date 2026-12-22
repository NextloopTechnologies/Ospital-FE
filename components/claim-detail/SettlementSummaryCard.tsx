import { StatusChip } from "@/components/ui/status-chip";
import { formatRs } from "@/lib/format";
import { shortBy, toDecideText, totalPaid } from "@/lib/settlement";
import type { SettlementData } from "@/types/claimSettlement";

function Value({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-1 flex min-h-8 flex-wrap items-center gap-2 break-words text-xl font-semibold text-foreground">{children}</dd>
    </div>
  );
}

/** Claimed, approved, paid and short by. Paid and the shortfall are worked out from the payments; the chip counts undecided deductions. */
export default function SettlementSummaryCard({ data }: { data: SettlementData }) {
  const toDecide = toDecideText(data.deductions);
  return (
    <section aria-label="Settlement summary" className="rounded-xl border bg-card p-4 shadow-card md:p-5">
      <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Value label="Claimed">{formatRs(data.claimed)}</Value>
        <Value label="Approved">{formatRs(data.approved)}</Value>
        <Value label="Paid">{formatRs(totalPaid(data.payments))}</Value>
        <Value label="Short by">
          <span data-slot="short-by">{formatRs(shortBy(data))}</span>
          {toDecide && <StatusChip tone="warning" showIcon={false} label={toDecide} className="rounded-full px-3" />}
        </Value>
      </dl>
    </section>
  );
}
