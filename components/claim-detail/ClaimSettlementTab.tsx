"use client";

import { useEffect, useRef } from "react";
import SettlementSummaryCard from "./SettlementSummaryCard";
import SettlementPaymentsCard from "./SettlementPaymentsCard";
import SettlementDeductionsCard from "./SettlementDeductionsCard";
import { FeeCard, WhereTimeWentCard } from "./SettlementTimeFeeCards";
import SettlementActionBar from "./SettlementActionBar";
import EmptyState from "./EmptyState";
import TabLoadingState from "./TabLoadingState";
import TabErrorState from "./TabErrorState";
import { useSettlement } from "./useSettlement";
import { useNow } from "./useNow";
import type { PaymentAdviceState } from "./usePaymentAdvice";
import { NO_PAYMENT_TEXT, NO_PAYMENT_TITLE, SETTLEMENT_HELP } from "@/lib/settlement";
import { DOCUMENTS_ACCEPT } from "@/lib/documents";
import type { ClaimSettlementService } from "@/services/claimSettlement";
import type { Deduction, DeductionContext } from "@/types/claimSettlement";

export const toContext = (deduction: Deduction): DeductionContext => ({ id: deduction.id, reason: deduction.reason, amount: deduction.amount });

type Props = {
  claimId: string;
  service?: ClaimSettlementService;
  /** the payment advice upload, held by the page */
  advice?: PaymentAdviceState;
  /** a deduction was disputed: the page opens Reconsideration with it selected */
  onDispute?: (deduction: DeductionContext) => void;
  /** a dispute was taken back: the page clears the selection */
  onDisputeCleared?: (deductionId: string) => void;
  /** called after the claim is closed, because the header shows its status */
  onChanged?: () => void;
};

export default function ClaimSettlementTab({ claimId, service, advice, onDispute, onDisputeCleared, onChanged }: Props) {
  const s = useSettlement(claimId, { service, onChanged });
  const now = useNow();
  const fileInput = useRef<HTMLInputElement>(null);

  // an advice recorded while this tab is open: read the settlement again
  const version = advice?.version ?? 0;
  const seenVersion = useRef(version);
  const { reload } = s;
  useEffect(() => {
    if (seenVersion.current === version) return;
    seenVersion.current = version;
    reload();
  }, [version, reload]);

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
      {s.status === "loading" && <TabLoadingState label="Loading the settlement" />}

      {s.status === "error" && <TabErrorState tabName="Settlement" onRetry={s.reload} />}

      {s.status === "ready" && s.data && s.data.payments.length === 0 && (
        <EmptyState
          title={NO_PAYMENT_TITLE}
          description={NO_PAYMENT_TEXT}
          actionLabel="Upload payment advice"
          actionLoading={advice?.uploading}
          onAction={() => fileInput.current?.click()}
        >
          <input
            ref={fileInput}
            type="file"
            accept={DOCUMENTS_ACCEPT}
            aria-label="Payment advice file"
            className="sr-only"
            tabIndex={-1}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = ""; // the same file can be chosen again after a failure
              if (file) void advice?.upload(file);
            }}
          />
          {advice?.error && (
            <p role="alert" className="mt-3 break-words text-sm text-critical-text">
              {advice.error}
            </p>
          )}
        </EmptyState>
      )}

      {s.status === "ready" && s.data && s.data.payments.length > 0 && (
        <>
          <p className="text-sm text-muted-foreground">{SETTLEMENT_HELP}</p>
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
