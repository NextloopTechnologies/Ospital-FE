"use client";

import { useState } from "react";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AiBadge } from "./QueryParts";
import StepProgress from "./StepProgress";
import { SEND_RULE, checkAdvance, replySteps } from "@/lib/claimQuery";
import { formatReceived } from "@/lib/format";
import type { ActionError, Busy } from "./useClaimQueries";
import type { ClaimQuery } from "@/types/claimQuery";

export const SEND_CONFIRM_TEXT = "The reply goes to the insurer straight away. It cannot be undone, and it cannot be edited afterwards.";
export const MEDICAL_HELP = "Medical queries go to the medical reviewer first. The reviewer can comment but never change a clinical paper.";

type Props = {
  query: ClaimQuery;
  busy?: Busy;
  error?: ActionError;
  onSave: (text: string) => Promise<boolean>;
  onAdvance: (text: string) => Promise<boolean>;
};

/** The four steps, driven by the reply's own state. */
export function ReplyProgress({ query }: { query: Pick<ClaimQuery, "type" | "reply"> }) {
  return <StepProgress steps={replySteps(query)} ariaLabel="Reply progress" />;
}

export default function QueryReplyCard({ query, busy = null, error = null, onSave, onAdvance }: Props) {
  // the reply text being edited. The insurer's text (query.originalText) is never part of it.
  const [text, setText] = useState(query.reply.draftText);
  const [saved, setSaved] = useState(false);
  const readOnly = query.status !== "open";
  const working = busy !== null;
  // the button reflects the text on screen, so what is checked is what would be sent for review
  const check = checkAdvance({ ...query, reply: { ...query.reply, draftText: text } });
  const dirty = text !== query.reply.draftText;
  const shownError = error && (error.action === "save" || error.action === "advance") ? error.message : null;

  // sending to the insurer cannot be undone, so it asks first; the review steps before it do not
  const [confirmingSend, setConfirmingSend] = useState(false);
  const isFinalStep = check.ok === true && check.next === "sent";

  const save = async () => setSaved(await onSave(text));
  const advance = async () => {
    const moved = await onAdvance(text);
    if (moved) setSaved(false);
    setConfirmingSend(false); // on a failure the error is shown on the card and the reply stays as it was
  };

  return (
    <section aria-labelledby="reply-heading" className="rounded-xl border bg-card p-4 shadow-card md:p-5">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <h2 id="reply-heading" className="flex items-center gap-2 text-base font-semibold text-foreground">
          Reply to the insurer <AiBadge />
        </h2>
        <p className="text-xs text-muted-foreground">Drafted from the case. A person checks it before it is sent.</p>
      </div>

      <label htmlFor="reply-text" className="sr-only">
        Reply to the insurer
      </label>
      <textarea
        id="reply-text"
        value={text}
        readOnly={readOnly}
        onChange={(event) => {
          setText(event.target.value);
          setSaved(false);
        }}
        rows={7}
        className="focus-ring mt-3 min-h-40 w-full resize-y rounded-lg border bg-background p-3 text-sm outline-none read-only:bg-muted"
      />

      <div className="mt-4">
        <ReplyProgress query={query} />
      </div>

      {!readOnly && (
        <>
          <p className="mt-3 text-xs text-muted-foreground">{MEDICAL_HELP}</p>
          <p className="mt-1 text-xs font-semibold text-foreground">{SEND_RULE}</p>
        </>
      )}

      {readOnly && (
        <p className="mt-3 flex items-center gap-1.5 text-sm text-success-text">
          <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
          Sent to the insurer {formatReceived(query.reply.sentAt)}. This reply can no longer be changed.
        </p>
      )}

      {!readOnly && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" loading={busy?.action === "save"} disabled={working} onClick={() => void save()}>
            Save draft
          </Button>
          <Button type="button" loading={busy?.action === "advance"} disabled={!check.ok || working} onClick={() => (isFinalStep ? setConfirmingSend(true) : void advance())}>
            {check.label ?? "Send"}
          </Button>
          <div aria-live="polite" className="min-w-0 text-xs">
            {check.ok === false && <span className="text-muted-foreground">{check.reason}</span>}
            {saved && !dirty && <span className="ml-2 text-success-text">Draft saved.</span>}
          </div>
        </div>
      )}

      <Dialog open={confirmingSend} onOpenChange={(open) => !working && setConfirmingSend(open)}>
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>Send this reply to {query.payerName}?</DialogTitle>
            <DialogDescription>{SEND_CONFIRM_TEXT}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={working} onClick={() => setConfirmingSend(false)}>
              Cancel
            </Button>
            <Button type="button" loading={busy?.action === "advance"} disabled={working} onClick={() => void advance()}>
              Send to insurer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {shownError && (
        <p role="alert" className="mt-2 flex items-start gap-1.5 break-words text-xs text-critical-text">
          <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          {shownError} Your text is still here.
        </p>
      )}
    </section>
  );
}
