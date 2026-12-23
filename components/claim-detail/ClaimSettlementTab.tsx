"use client";

import { AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import SettlementSummaryCard from "./SettlementSummaryCard";
import SettlementPaymentsCard from "./SettlementPaymentsCard";
import SettlementDeductionsCard from "./SettlementDeductionsCard";
import { FeeCard, WhereTimeWentCard } from "./SettlementTimeFeeCards";
import SettlementActionBar from "./SettlementActionBar";
import { useSettlement } from "./useSettlement";
import { useNow } from "./useNow";
import { SETTLEMENT_HELP } from "@/lib/settlement";
import type { ClaimSettlementService } from "@/services/claimSettlement";
import type { Deduction, DeductionContext } from "@/types/claimSettlement";

function SettlementSkeleton() {
  return (
    <div role="status" aria-label="Loading the settlement" className="space-y-5">
      <div className="h-24 animate-pulse rounded-xl bg-muted" />
      <div className="h-44 animate-pulse rounded-xl bg-muted" />
      <div className="h-80 animate-pulse rounded-xl bg-muted" />
      <div className="h-40 animate-pulse rounded-xl bg-muted" />
    </div>
  );
}

export const toContext = (deduction: Deduction): DeductionContext => ({ id: deduction.id, reason: deduction.reason, amount: deduction.amount });

type Props = {
  claimId: string;
  service?: ClaimSettlementService;
  /** a deduction was disputed: the page opens Reconsideration with it selected */
  onDispute?: (deduction: DeductionContext) => void;
  /** a dispute was taken back: the page clears the selection */
  onDisputeCleared?: (deductionId: string) => void;
  /** called after the claim is closed, because the header shows its status */
  onChanged?: () => void;
};

export default function ClaimSettlementTab({ claimId, service, onDispute, onDisputeCleared, onChanged }: Props) {
  const s = useSettlement(claimId, { service, onChanged });
  const now = useNow();

  const dispute = async (deduction: Deduction) => {
    const done = await s.dispute(deduction.id);
    if (done) onDispute?.(toContext(deduction)); // only after the service confirmed the decision
    return done;
  };
  const change = async (deduction: Deduction) => {
    const done = await s.change(deduction.id);
    if (done && deduction.decision === "disputed") onDisputeCleared?.(deduction.id);
    return done;
  };
  const accept = (deduction: Deduction) => s.accept(deduction.id);

  return (
    <div className="space-y-5">
      <p className="text-sm text-muted-foreground">{SETTLEMENT_HELP}</p>

      {s.status === "loading" && <SettlementSkeleton />}

      {s.status === "error" && (
        <div role="alert" className="flex flex-col items-center gap-3 rounded-xl border border-critical bg-critical-bg p-8 text-center">
          <AlertCircle className="size-6 text-critical-text" aria-hidden="true" />
          <p className="text-sm font-semibold text-critical-text">We could not load the settlement.</p>
          <p className="text-xs text-critical-text">Check your connection and try again.</p>
          <Button variant="outline" onClick={s.reload}>
            Try again
          </Button>
        </div>
      )}

      {s.status === "ready" && s.data && (
        <>
          <SettlementSummaryCard data={s.data} />
          <SettlementPaymentsCard payments={s.data.payments} />
          <SettlementDeductionsCard
            data={s.data}
            now={now}
            busy={s.busy}
            error={s.error}
            onPreventableBy={s.setPreventableBy}
            onAccept={accept}
            onDispute={dispute}
            onChange={change}
          />
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <WhereTimeWentCard data={s.data} />
            <FeeCard data={s.data} />
          </div>
          <SettlementActionBar data={s.data} busy={s.busy} error={s.error} onClose={s.close} />
        </>
      )}
    </div>
  );
}
