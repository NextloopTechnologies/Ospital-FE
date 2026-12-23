"use client";

import DischargeProgressCard from "./DischargeProgressCard";
import DischargeChecksCard from "./DischargeChecksCard";
import FinalBillCard from "./FinalBillCard";
import DischargeActionBar from "./DischargeActionBar";
import EmptyState from "./EmptyState";
import TabLoadingState from "./TabLoadingState";
import TabErrorState from "./TabErrorState";
import { useDischarge } from "./useDischarge";
import { useSessionActor } from "./useSessionActor";
import { useNow } from "./useNow";
import { DISCHARGE_HELP, NO_DISCHARGE_MESSAGE } from "@/lib/discharge";
import type { ClaimDocument } from "@/types/claimDetail";
import type { DischargeActor } from "@/types/claimDischarge";
import type { ClaimDischargeService } from "@/services/claimDischarge";

type Props = {
  claimId: string;
  /** the claim's own documents: View opens the paper a check points at */
  documents: ClaimDocument[];
  service?: ClaimDischargeService;
  /** the signed-in person; read from the session when not given */
  actor?: DischargeActor | null;
  /** called after a change that other tabs show: a paper added to Documents, or the discharge sent */
  onChanged?: () => void;
};

export default function ClaimDischargeTab({ claimId, documents, service, actor, onChanged }: Props) {
  const sessionActor = useSessionActor();
  const who = actor === undefined ? sessionActor : actor;
  const d = useDischarge(claimId, { service, actor: who, onChanged });
  const now = useNow();

  return (
    <div className="space-y-5">
      {d.status === "ready" && d.data && <p className="text-sm text-muted-foreground">{DISCHARGE_HELP}</p>}

      {d.status === "loading" && <TabLoadingState label="Loading the discharge" />}

      {d.status === "error" && <TabErrorState tabName="Discharge" onRetry={d.reload} />}

      {d.status === "ready" && d.data === null && (
        <EmptyState title={NO_DISCHARGE_MESSAGE} description="The checks, final bill and approval steps appear here once discharge starts." />
      )}

      {d.status === "ready" && d.data && (
        <>
          <DischargeProgressCard data={d.data} now={now} />
          <DischargeChecksCard data={d.data} documents={documents} busy={d.busy} error={d.error} onAttach={d.attachFile} onConfirm={d.confirmCheck} />
          <FinalBillCard bill={d.data.bill} />
          <DischargeActionBar data={d.data} role={who?.role ?? null} busy={d.busy} error={d.error} onRunChecks={d.runChecks} onOverride={d.saveOverride} onSend={d.send} />
        </>
      )}
    </div>
  );
}
