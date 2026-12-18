"use client";

import { useState } from "react";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AiBadge, AutoBadge } from "./QueryParts";
import StepProgress from "./StepProgress";
import { MEDICAL_REVIEW_HELP, checkReconAction, isLetterEditable, reconStatusText, reconSteps, type ReconAction } from "@/lib/reconsideration";
import { cn } from "@/lib/utils";
import type { ReconBusy, ReconError } from "./useReconsideration";
import type { ClaimDocument } from "@/types/claimDetail";
import type { ReconsiderationData, Rejection, ReviewRequest } from "@/types/claimReconsideration";

export const SEND_LETTER_CONFIRM_TEXT = "The letter and the chosen papers go to the insurer straight away. They cannot be recalled or edited afterwards.";
export const PAPERS_HINT = "Copies; the originals stay unchanged.";

type Props = {
  rejection: Rejection;
  request: ReviewRequest | null;
  acceptance: ReconsiderationData["acceptance"];
  /** the claim's own documents: the papers are chosen from them, never copied into a second list */
  documents: ClaimDocument[];
  letter: string;
  selectedIds: string[];
  busy?: ReconBusy;
  error?: ReconError;
  saved?: boolean;
  onLetterChange: (letter: string) => void;
  onToggle: (documentId: string, selected: boolean) => void;
  onSave: () => Promise<boolean>;
  /** runs the main button's step: ask for medical review, confirm the review, or send to the insurer */
  onAction: (action: ReconAction) => Promise<boolean>;
};

/** Option 1: the AI's letter, the papers to attach, the four steps and the main button. */
export default function ReconsiderationLetterCard({
  rejection,
  request,
  acceptance,
  documents,
  letter,
  selectedIds,
  busy = null,
  error = null,
  saved = false,
  onLetterChange,
  onToggle,
  onSave,
  onAction,
}: Props) {
  const [confirmingSend, setConfirmingSend] = useState(false);
  const editable = isLetterEditable({ acceptance }, request);
  const working = busy !== null;
  // the button reflects the letter and papers on screen, so what is checked is what would be sent
  const check = checkReconAction({ request, rejection, letter, selectedDocumentIds: selectedIds, closed: acceptance !== null });
  const shownError = error && ["save", "advance", "confirm"].includes(error.action) ? error.message : null;

  const run = async (action: ReconAction) => {
    await onAction(action);
    setConfirmingSend(false); // on a failure the error is shown on the card and the request stays as it was
  };

  return (
    <section aria-labelledby="letter-heading" className="rounded-xl border bg-card p-4 shadow-card md:p-5">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <h2 id="letter-heading" className="flex items-center gap-2 text-base font-semibold text-foreground">
          Reconsideration letter <AiBadge />
        </h2>
        <p className="flex flex-wrap items-center gap-x-1 text-xs text-muted-foreground">
          Case facts are filled in <AutoBadge />. A person checks the letter.
        </p>
      </div>

      <label htmlFor="recon-letter" className="mt-3 block text-xs text-muted-foreground">
        Letter
      </label>
      <textarea
        id="recon-letter"
        value={letter}
        readOnly={!editable}
        onChange={(event) => onLetterChange(event.target.value)}
        rows={11}
        className="focus-ring mt-1 min-h-48 w-full resize-y whitespace-pre-wrap break-words rounded-lg border bg-background p-3 text-sm outline-none read-only:bg-muted"
      />

      <fieldset className="mt-4">
        <legend className="text-sm font-semibold text-foreground">
          Papers to attach <span className="ml-1 text-xs font-normal text-muted-foreground">({PAPERS_HINT})</span>
        </legend>
        {documents.length === 0 ? (
          <p className="mt-2 text-xs text-muted-foreground">This claim has no documents to attach.</p>
        ) : (
          <ul className="mt-2 flex flex-wrap gap-2">
            {documents.map((doc) => {
              const checked = selectedIds.includes(doc.id);
              return (
                <li key={doc.id} className="min-w-0 max-w-full">
                  <label
                    data-selected={checked}
                    className={cn(
                      "flex max-w-full items-center gap-2 rounded-md border px-2.5 py-1.5 text-xs transition-colors pointer-coarse:min-h-11",
                      checked ? "border-primary bg-primary-tint text-primary-pressed" : "bg-card text-foreground",
                      editable ? "cursor-pointer" : "cursor-not-allowed opacity-70",
                    )}
                  >
                    <Checkbox checked={checked} disabled={!editable} onCheckedChange={(value) => onToggle(doc.id, value === true)} aria-label={doc.fileName} />
                    <span className="min-w-0 break-all">{doc.fileName}</span>
                  </label>
                </li>
              );
            })}
          </ul>
        )}
      </fieldset>

      <div className="mt-5">
        <StepProgress steps={reconSteps(request, rejection)} ariaLabel="Letter progress" />
      </div>

      <p className="mt-3 text-xs text-muted-foreground">{MEDICAL_REVIEW_HELP}</p>
      <p className="mt-1 text-xs font-semibold text-foreground">{reconStatusText(request, rejection)}</p>

      {acceptance && (
        <p className="mt-3 flex items-center gap-1.5 text-sm text-success-text">
          <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
          The rejection was accepted. The claim is closed and no letter can be sent.
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {editable && (
          <Button type="button" variant="outline" loading={busy === "save"} disabled={working} onClick={() => void onSave()}>
            Save draft
          </Button>
        )}
        {check.label && (
          <Button
            type="button"
            loading={busy === "advance" || busy === "confirm"}
            disabled={!check.ok || working}
            onClick={() => (check.ok && check.action === "send" ? setConfirmingSend(true) : check.ok ? void run(check.action) : undefined)}
          >
            {check.label}
          </Button>
        )}
        <div aria-live="polite" className="min-w-0 text-xs">
          {check.ok === false && check.label && <span className="text-muted-foreground">{check.reason}</span>}
          {saved && <span className="ml-2 text-success-text">Draft saved.</span>}
        </div>
      </div>

      <Dialog open={confirmingSend} onOpenChange={(open) => !working && setConfirmingSend(open)}>
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>Send this letter to {rejection.payerName}?</DialogTitle>
            <DialogDescription>{SEND_LETTER_CONFIRM_TEXT}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={working} onClick={() => setConfirmingSend(false)}>
              Cancel
            </Button>
            <Button type="button" loading={busy === "advance"} disabled={working} onClick={() => void run("send")}>
              Send to insurer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {shownError && (
        <p role="alert" className="mt-2 flex items-start gap-1.5 break-words text-xs text-critical-text">
          <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          {shownError} Your letter and papers are still here.
        </p>
      )}
    </section>
  );
}
