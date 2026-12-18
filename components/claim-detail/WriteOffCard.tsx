"use client";

import { toast } from "sonner";
import { AlertCircle, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusChip } from "@/components/ui/status-chip";
import { WRITE_OFF_HELP, checkWriteOffReason } from "@/lib/reconsideration";
import { formatReceived } from "@/lib/format";
import type { ReconBusy, ReconError } from "./useReconsideration";
import type { ReconsiderationData } from "@/types/claimReconsideration";

type Props = {
  reason: string;
  onReasonChange: (reason: string) => void;
  writeOff: ReconsiderationData["writeOff"];
  /** the claim was closed by accepting the rejection */
  closed?: boolean;
  busy?: ReconBusy;
  error?: ReconError;
  onSubmit: () => Promise<boolean>;
};

/** Option 3: propose a write-off with a reason. It only asks the hospital administrator; nothing is written off. */
export default function WriteOffCard({ reason, onReasonChange, writeOff, closed = false, busy = null, error = null, onSubmit }: Props) {
  const pending = writeOff?.status === "pending_approval";
  const check = checkWriteOffReason(reason);
  const locked = pending || closed;
  const working = busy !== null;
  const shownError = error?.action === "writeoff" ? error.message : null;

  const submit = async () => {
    if (await onSubmit()) toast.success("Write-off sent for approval.");
  };

  return (
    <section aria-labelledby="writeoff-heading" className="rounded-xl border bg-card p-4 shadow-card md:p-5">
      <h2 id="writeoff-heading" className="text-base font-semibold text-foreground">
        Propose a write-off
      </h2>

      <label htmlFor="writeoff-reason" className="mt-3 block text-xs text-muted-foreground">
        Reason (required)
      </label>
      <textarea
        id="writeoff-reason"
        value={reason}
        readOnly={locked}
        onChange={(event) => onReasonChange(event.target.value)}
        rows={5}
        aria-required="true"
        className="focus-ring mt-1 min-h-28 w-full resize-y whitespace-pre-wrap break-words rounded-lg border bg-background p-3 text-sm outline-none read-only:bg-muted"
      />

      <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-muted-foreground">{WRITE_OFF_HELP}</p>
        {!pending && (
          <Button type="button" className="shrink-0" loading={busy === "writeoff"} disabled={!check.ok || closed || working} onClick={() => void submit()}>
            Send to approve
          </Button>
        )}
      </div>

      {!pending && !closed && check.ok === false && <p className="mt-2 text-xs text-muted-foreground">{check.reason}</p>}

      {pending && writeOff && (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
          <StatusChip tone="pending" label="Waiting for the hospital administrator" className="whitespace-normal" />
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Clock className="size-3.5 shrink-0" aria-hidden="true" />
            Sent {formatReceived(writeOff.proposedAt)}. Nothing is written off until they approve.
          </span>
        </div>
      )}

      {shownError && (
        <p role="alert" className="mt-2 flex items-start gap-1.5 break-words text-xs text-critical-text">
          <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          {shownError} Your reason is still here.
        </p>
      )}
    </section>
  );
}
