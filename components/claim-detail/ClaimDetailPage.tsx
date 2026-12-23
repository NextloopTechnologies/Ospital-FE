"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertCircle, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs } from "@/components/Tabs";
import ClaimHeaderCard from "./ClaimHeaderCard";
import ClaimInfoCard from "./ClaimInfoCard";
import ClaimStatusCard from "./ClaimStatusCard";
import ClaimDocumentsCard from "./ClaimDocumentsCard";
import ClaimHistoryTab from "./ClaimHistoryTab";
import ClaimQueryTab from "./ClaimQueryTab";
import ClaimReconsiderationTab from "./ClaimReconsiderationTab";
import ClaimDischargeTab from "./ClaimDischargeTab";
import ClaimSettlementTab from "./ClaimSettlementTab";
import ClaimDocumentsTab from "./ClaimDocumentsTab";
import TabLoadingState from "./TabLoadingState";
import TabErrorState from "./TabErrorState";
import { useClaimDetail } from "./useClaimDetail";
import { useClaimDocuments } from "./useClaimDocuments";
import { useSessionActor } from "./useSessionActor";
import { usePaymentAdvice } from "./usePaymentAdvice";
import type { ClaimDetailService } from "@/services/claimDetail";
import type { ClaimDetail } from "@/types/claimDetail";
import type { DeductionContext } from "@/types/claimSettlement";

export const HISTORY_TAB = 1;
export const QUERY_TAB = 2;
export const RECONSIDERATION_TAB = 3;
export const DISCHARGE_TAB = 4;
export const SETTLEMENT_TAB = 5;
export const DOCUMENTS_TAB = 6;

/** Tab labels with the counts that belong in them. */
export function claimTabLabels(claim: Pick<ClaimDetail, "queryCount" | "documents">): string[] {
  return [
    "Details",
    "Comments and history",
    "Query" + (claim.queryCount > 0 ? ` (${claim.queryCount})` : ""),
    "Reconsideration",
    "Discharge",
    "Settlement",
    `Documents (${claim.documents.length})`,
  ];
}

function PageSkeleton() {
  return (
    <div role="status" aria-label="Loading claim details" className="space-y-5">
      <div className="h-36 animate-pulse rounded-xl bg-muted" />
      <div className="h-10 animate-pulse rounded-lg bg-muted" />
      <div className="h-32 animate-pulse rounded-xl bg-muted" />
      <div className="h-44 animate-pulse rounded-xl bg-muted" />
      <div className="h-64 animate-pulse rounded-xl bg-muted" />
    </div>
  );
}

export default function ClaimDetailPage({ claimId, service }: { claimId: string; service?: ClaimDetailService }) {
  const { claim, state, updating, reload, update } = useClaimDetail(claimId, service);
  const [activeTab, setActiveTab] = useState(0);
  const [disputedDeduction, setDisputedDeduction] = useState<DeductionContext | null>(null);
  const actor = useSessionActor();
  // held here so files waiting to upload survive a tab change; the claim's documents stay the one list
  const documents = useClaimDocuments(claimId, {
    uploadedBy: actor?.name ?? null,
    revision: claim?.documents.map((d) => d.id).join(","),
    onUploaded: () => void reload(),
  });
  const paymentAdvice = usePaymentAdvice(claimId, { uploadDocument: documents.uploadDocument });
  // the Details tab shows the claim itself, so only it shows the claim's reload and failure
  const [retrying, setRetrying] = useState(false);
  const retryDetails = async () => {
    setRetrying(true);
    await reload();
    setRetrying(false);
  };
  const detailsState = retrying && state === "loading" ? "loading" : state === "error" ? "error" : "ready";

  return (
    <div className="w-full space-y-5 p-4 md:p-5">
      <Link href="/claims" className="focus-ring inline-flex items-center gap-1 rounded text-xs font-bold text-primary outline-none hover:underline">
        <ArrowLeft className="size-3.5" aria-hidden="true" />
        Back to claims
      </Link>

      {state === "loading" && !claim && <PageSkeleton />}

      {state === "error" && !claim && (
        <div role="alert" className="flex flex-col items-center gap-3 rounded-xl border border-critical bg-critical-bg p-8 text-center">
          <AlertCircle className="size-6 text-critical-text" aria-hidden="true" />
          <p className="text-sm font-semibold text-critical-text">We could not load this claim.</p>
          <p className="text-xs text-critical-text">Check your connection and try again.</p>
          <Button variant="outline" onClick={() => void reload()}>
            Try again
          </Button>
        </div>
      )}

      {/* once loaded, the header and tabs stay even if a later reload fails, so nothing typed or chosen is lost */}
      {claim && (
        <>
          <ClaimHeaderCard claim={claim} updating={updating} onUpdate={(status) => update({ status })} />

          <Tabs labels={claimTabLabels(claim)} activeTab={activeTab} onTabChange={setActiveTab} ariaLabel="Claim sections" />

          <div role="tabpanel" aria-label={claimTabLabels(claim)[activeTab]} className="space-y-5">
            {activeTab === 0 && detailsState === "loading" && <TabLoadingState label="Loading claim details" />}
            {activeTab === 0 && detailsState === "error" && <TabErrorState tabName="Details" onRetry={() => void retryDetails()} />}
            {activeTab === 0 && detailsState === "ready" && (
              <>
                <ClaimInfoCard claim={claim} />
                <ClaimStatusCard workflow={claim.workflow} />
                <ClaimDocumentsCard documents={claim.documents} onSeeAll={() => setActiveTab(DOCUMENTS_TAB)} />
              </>
            )}
            {activeTab === HISTORY_TAB && <ClaimHistoryTab claimId={claim.id} />}
            {/* a file attached to a query item is a claim document too, so the claim is reloaded after a change */}
            {activeTab === QUERY_TAB && <ClaimQueryTab claimId={claim.id} onChanged={() => void reload()} payerName={claim.tpaName ?? claim.insuranceCompany} />}
            {/* the papers to attach are the claim's own documents; accepting a rejection closes the claim, so it is reloaded */}
            {activeTab === RECONSIDERATION_TAB && (
              <ClaimReconsiderationTab claimId={claim.id} documents={claim.documents} deduction={disputedDeduction} onChanged={() => void reload()} />
            )}
            {/* Dispute opens Reconsideration with that deduction selected; the selection is kept here so it survives tab changes */}
            {activeTab === SETTLEMENT_TAB && (
              <ClaimSettlementTab
                claimId={claim.id}
                advice={paymentAdvice}
                onDispute={(deduction) => {
                  setDisputedDeduction(deduction);
                  setActiveTab(RECONSIDERATION_TAB);
                }}
                onDisputeCleared={(id) => setDisputedDeduction((current) => (current?.id === id ? null : current))}
                onChanged={() => void reload()}
              />
            )}
            {/* a paper added to a check is a claim document, so the claim is reloaded after a change */}
            {activeTab === DISCHARGE_TAB && <ClaimDischargeTab claimId={claim.id} documents={claim.documents} onChanged={() => void reload()} />}
            {activeTab === DOCUMENTS_TAB && <ClaimDocumentsTab state={documents} />}
            {![0, HISTORY_TAB, QUERY_TAB, RECONSIDERATION_TAB, DISCHARGE_TAB, SETTLEMENT_TAB, DOCUMENTS_TAB].includes(activeTab) && (
              <p className="rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground shadow-card">
                {claimTabLabels(claim)[activeTab]} is not available in this preview yet.
              </p>
            )}
          </div>
        </>
      )}
    </div>
  );
}
