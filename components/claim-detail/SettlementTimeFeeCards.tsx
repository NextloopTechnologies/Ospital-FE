import { AutoBadge } from "./QueryParts";
import { TIME_NOTE, feeExplanation, timeWent } from "@/lib/settlement";
import { formatDays, formatRs } from "@/lib/format";
import type { SettlementData } from "@/types/claimSettlement";

/** Hospital days and insurer days, each from its own dates and never added together. */
export function WhereTimeWentCard({ data }: { data: SettlementData }) {
  const { hospitalDays, insurerDays } = timeWent(data);
  return (
    <section aria-labelledby="time-heading" className="rounded-xl border bg-card p-4 shadow-card md:p-5">
      <h2 id="time-heading" className="flex items-center gap-2 text-base font-semibold text-foreground">
        Where the time went <AutoBadge />
      </h2>
      <dl className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="min-w-0">
          <dt className="text-xs text-muted-foreground">
            Hospital side
            <span className="block">(discharge to submission)</span>
          </dt>
          <dd data-slot="hospital-days" className="mt-2 text-sm font-bold text-foreground">
            {formatDays(hospitalDays)}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-xs text-muted-foreground">
            Insurer side
            <span className="block">(submission to payment)</span>
          </dt>
          <dd data-slot="insurer-days" className="mt-2 text-sm font-bold text-foreground">
            {formatDays(insurerDays)}
          </dd>
        </div>
      </dl>
      <p className="mt-3 text-xs text-muted-foreground sm:text-sm">{TIME_NOTE}</p>
    </section>
  );
}

/** The fee, and a sentence worded from the values the service returned. */
export function FeeCard({ data }: { data: SettlementData }) {
  return (
    <section aria-labelledby="fee-heading" className="rounded-xl border bg-card p-4 shadow-card md:p-5">
      <h2 id="fee-heading" className="text-base font-semibold text-foreground">
        Fee for this claim
      </h2>
      <p data-slot="fee" className="mt-3 text-xl font-semibold text-foreground">
        {formatRs(data.fee.amount)}
      </p>
      <p className="mt-3 text-xs text-muted-foreground sm:text-sm">{feeExplanation(data.fee)}</p>
    </section>
  );
}
