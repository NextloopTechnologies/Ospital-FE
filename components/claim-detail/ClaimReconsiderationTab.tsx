"use client";

import { useState } from "react";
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
import { NO_REJECTION_MESSAGE, RECONSIDERATION_HELP, activeRequest, type ReconAction } from "@/lib/reconsideration";
import type { ClaimDocument } from "@/types/claimDetail";
import type { ReconsiderationData } from "@/types/claimReconsideration";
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

export type BodyProps = { data: ReconsiderationData; documents: ClaimDocument[]; now: Date; r: ReturnType<typeof useReconsideration> };

/**
 * The tab once there is a rejection. The values the person types (letter, papers, write-off reason) and the chosen
 * option live here, not in the three sections, so switching options never loses them.
 */
export function ReconsiderationBody({ data, documents, now, r }: BodyProps) {
  const rejection = data.rejection!;
  const request = activeRequest(data.requests);
  const [option, setOption] = useState<OptionKey>("reconsideration");
  const [letter, setLetter] = useState(request?.letter ?? data.aiDraft.letter);
  const [selected, setSelected] = useState<string[]>(request?.selectedDocumentIds ?? data.aiDraft.suggestedDocumentIds);
  const [reason, setReason] = useState(data.writeOff?.reason ?? "");
  const [saved, setSaved] = useState(false);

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
};

export default function ClaimReconsiderationTab({ claimId, documents, service, onChanged }: Props) {
  const r = useReconsideration(claimId, { service, onChanged });
  const now = useNow();

  return (
    <div className="space-y-5">
      <p className="text-sm text-muted-foreground">{RECONSIDERATION_HELP}</p>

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

      {r.status === "ready" && r.data && r.data.rejection && <ReconsiderationBody data={r.data} documents={documents} now={now} r={r} />}
    </div>
  );
}
