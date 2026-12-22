"use client";

import { useEffect, useRef, useState } from "react";
import { AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import RejectionCard from "./RejectionCard";
import ReconsiderationOptions, { type OptionKey } from "./ReconsiderationOptions";
import ReconsiderationLetterCard from "./ReconsiderationLetterCard";
import AcceptRejectionCard from "./AcceptRejectionCard";
import WriteOffCard from "./WriteOffCard";
import ReviewRequestsTable from "./ReviewRequestsTable";
import { useReconsideration } from "./useReconsideration";
import { useNow } from "./useNow";
import { useSessionActor } from "./useSessionActor";
import { NO_REJECTION_MESSAGE, RECONSIDERATION_HELP, activeRequest, checkNewAppeal, type ReconAction } from "@/lib/reconsideration";
import type { ClaimDocument } from "@/types/claimDetail";
import { formatRs } from "@/lib/format";
import type { DeductionContext } from "@/types/claimSettlement";
import type { ReconsiderationData, ReviewActor } from "@/types/claimReconsideration";
import type { ClaimReconsiderationService } from "@/services/claimReconsideration";

function ReconsiderationSkeleton() {
  return (
    <div role="status" aria-label="Loading the rejection" className="space-y-5">
      <div className="h-64 animate-pulse rounded-xl bg-muted" />
      <div className="h-28 animate-pulse rounded-xl bg-muted" />
      <div className="h-80 animate-pulse rounded-xl bg-muted" />
      <div className="h-40 animate-pulse rounded-xl bg-muted" />
    </div>
  );
}

const sameIds = (a: string[], b: string[]) => a.length === b.length && [...a].sort().join("|") === [...b].sort().join("|");

export type BodyProps = { data: ReconsiderationData; documents: ClaimDocument[]; now: Date; r: ReturnType<typeof useReconsideration>; actor?: ReviewActor | null };

/**
 * The tab once there is a rejection. The values the person types (letter, papers, write-off reason) and the chosen
 * option live here, not in the three sections, so switching options never loses them.
 */
export function ReconsiderationBody({ data, documents, now, r, actor = null }: BodyProps) {
  const rejection = data.rejection!;
  const request = activeRequest(data.requests);
  const [option, setOption] = useState<OptionKey>("reconsideration");
  const [letter, setLetter] = useState(request?.letter ?? data.aiDraft.letter);
  const [selected, setSelected] = useState<string[]>(request?.selectedDocumentIds ?? data.aiDraft.suggestedDocumentIds);
  const [reason, setReason] = useState(data.writeOff?.reason ?? "");
  const [saved, setSaved] = useState(false);

  // a new attempt starts from its own letter and papers; the same attempt (also after being sent back) keeps what is typed
  const requestId = request?.id ?? null;
  const shownRequestId = useRef(requestId);
  useEffect(() => {
    if (shownRequestId.current === requestId) return;
    shownRequestId.current = requestId;
    setLetter(request?.letter ?? data.aiDraft.letter);
    setSelected(request?.selectedDocumentIds ?? data.aiDraft.suggestedDocumentIds);
    setSaved(false);
  }, [requestId, request, data.aiDraft]);

  // only papers that are still on the claim count; the AI's pick or an old choice may name a document that is gone
  const onClaim = new Set(documents.map((d) => d.id));
  const papers = documents.filter((d) => selected.includes(d.id)).map((d) => d.id);
  const changed = request === null || letter !== request.letter || !sameIds(papers, request.selectedDocumentIds.filter((id) => onClaim.has(id)));

  const save = async () => {
    const ok = await r.saveLetter(letter, papers);
    setSaved(ok);
    return ok;
  };
  const act = async (action: ReconAction) => {
    if (action === "confirm_review") return r.confirmReview();
    const moved = await r.advance(request?.currentStep ?? "drafted", letter, papers, changed);
    if (moved) setSaved(false);
    return moved;
  };

  return (
    <>
      <RejectionCard rejection={rejection} now={now} busy={r.busy} error={r.error} locked={data.acceptance !== null} onChange={r.updateCause} />

      <ReconsiderationOptions value={option} onChange={setOption} />

      {option === "reconsideration" && (
        <ReconsiderationLetterCard
          rejection={rejection}
          request={request}
          acceptance={data.acceptance}
          documents={documents}
          letter={letter}
          selectedIds={papers}
          busy={r.busy}
          error={r.error}
          saved={saved && !changed}
          onLetterChange={(text) => {
            setLetter(text);
            setSaved(false);
          }}
          onToggle={(id, on) => {
            setSelected((current) => (on ? [...new Set([...current, id])] : current.filter((x) => x !== id)));
            setSaved(false);
          }}
          onSave={save}
          onAction={act}
          actor={actor}
          onReturn={r.returnReview}
          newAppeal={request?.currentStep === "decided" && request.insurerDecision?.outcome === "upheld" && !data.acceptance ? checkNewAppeal(data, now) : null}
          onStartAppeal={r.startAppeal}
        />
      )}
      {option === "accept" && <AcceptRejectionCard rejection={rejection} acceptance={data.acceptance} busy={r.busy} error={r.error} onAccept={r.accept} />}
      {option === "writeoff" && (
        <WriteOffCard
          reason={reason}
          onReasonChange={setReason}
          writeOff={data.writeOff}
          closed={data.acceptance !== null}
          busy={r.busy}
          error={r.error}
          onSubmit={() => r.proposeWriteOff(reason)}
        />
      )}

      <ReviewRequestsTable requests={data.requests} />
    </>
  );
}

type Props = {
  claimId: string;
  /** the claim's own documents, from the Claim Detail service; the papers to attach are chosen from them */
  documents: ClaimDocument[];
  service?: ClaimReconsiderationService;
  /** called after a change that the rest of the page shows: accepting closes the claim */
  onChanged?: () => void;
  /** the deduction disputed in the Settlement tab; shown as the one being disputed. The review itself is the flow below. */
  deduction?: DeductionContext | null;
  /** the signed-in person; read from the session when not given. Only a medical reviewer can approve or send a letter back. */
  actor?: ReviewActor | null;
};

export default function ClaimReconsiderationTab({ claimId, documents, service, onChanged, deduction = null, actor }: Props) {
  const sessionActor = useSessionActor();
  const who = actor === undefined ? sessionActor : actor;
  const r = useReconsideration(claimId, { service, actor: who, onChanged });
  const now = useNow();

  return (
    <div className="space-y-5">
      <p className="text-sm text-muted-foreground">{RECONSIDERATION_HELP}</p>

      {deduction && (
        <div data-slot="disputed-deduction" data-deduction-id={deduction.id} className="rounded-xl border border-warning bg-warning-bg p-4 text-sm text-warning-text">
          <p className="font-bold">Deduction selected from Settlement</p>
          <p className="mt-1 break-words">
            {deduction.reason}: {formatRs(deduction.amount)}. Raise it here as a review request.
          </p>
        </div>
      )}

      {r.status === "loading" && <ReconsiderationSkeleton />}

      {r.status === "error" && (
        <div role="alert" className="flex flex-col items-center gap-3 rounded-xl border border-critical bg-critical-bg p-8 text-center">
          <AlertCircle className="size-6 text-critical-text" aria-hidden="true" />
          <p className="text-sm font-semibold text-critical-text">We could not load the rejection.</p>
          <p className="text-xs text-critical-text">Check your connection and try again.</p>
          <Button variant="outline" onClick={r.reload}>
            Try again
          </Button>
        </div>
      )}

      {r.status === "ready" && r.data && r.data.rejection === null && (
        <p className="rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground shadow-card">{NO_REJECTION_MESSAGE}</p>
      )}

      {r.status === "ready" && r.data && r.data.rejection && <ReconsiderationBody data={r.data} documents={documents} now={now} r={r} actor={who} />}
    </div>
  );
}
