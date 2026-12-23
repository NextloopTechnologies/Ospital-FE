"use client";

import { AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import DischargeProgressCard from "./DischargeProgressCard";
import DischargeChecksCard from "./DischargeChecksCard";
import FinalBillCard from "./FinalBillCard";
import DischargeActionBar from "./DischargeActionBar";
import { useDischarge } from "./useDischarge";
import { useSessionActor } from "./useSessionActor";
import { useNow } from "./useNow";
import { DISCHARGE_HELP, NO_DISCHARGE_MESSAGE } from "@/lib/discharge";
import type { ClaimDocument } from "@/types/claimDetail";
import type { DischargeActor } from "@/types/claimDischarge";
import type { ClaimDischargeService } from "@/services/claimDischarge";

function DischargeSkeleton() {
  return (
    <div role="status" aria-label="Loading the discharge" className="space-y-5">
      <div className="h-40 animate-pulse rounded-xl bg-muted" />
      <div className="h-72 animate-pulse rounded-xl bg-muted" />
      <div className="h-80 animate-pulse rounded-xl bg-muted" />
      <div className="h-20 animate-pulse rounded-xl bg-muted" />
    </div>
  );
}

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
      <p className="text-sm text-muted-foreground">{DISCHARGE_HELP}</p>

      {d.status === "loading" && <DischargeSkeleton />}

      {d.status === "error" && (
        <div role="alert" className="flex flex-col items-center gap-3 rounded-xl border border-critical bg-critical-bg p-8 text-center">
          <AlertCircle className="size-6 text-critical-text" aria-hidden="true" />
          <p className="text-sm font-semibold text-critical-text">We could not load the discharge.</p>
          <p className="text-xs text-critical-text">Check your connection and try again.</p>
          <Button variant="outline" onClick={d.reload}>
            Try again
          </Button>
        </div>
      )}

      {d.status === "ready" && d.data === null && (
        <p className="rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground shadow-card">{NO_DISCHARGE_MESSAGE}</p>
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
