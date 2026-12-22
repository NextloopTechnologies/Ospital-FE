"use client";

import { useState } from "react";
import { toast } from "sonner";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AiBadge } from "./QueryParts";
import { ACCEPT_CONFIRM_TEXT, ACCEPT_TEXT, checkAccept } from "@/lib/reconsideration";
import { formatReceived } from "@/lib/format";
import type { ReconBusy, ReconError } from "./useReconsideration";
import type { ReconsiderationData, Rejection } from "@/types/claimReconsideration";

type Props = {
  rejection: Rejection;
  acceptance: ReconsiderationData["acceptance"];
  busy?: ReconBusy;
  error?: ReconError;
  onAccept: () => Promise<boolean>;
};

/** Option 2: record that the insurer was right. Nothing closes until the person confirms in the dialog. */
export default function AcceptRejectionCard({ rejection, acceptance, busy = null, error = null, onAccept }: Props) {
  const [confirming, setConfirming] = useState(false);
  const working = busy !== null;
  const check = checkAccept(rejection);
  const shownError = error?.action === "accept" ? error.message : null;

  const confirm = async () => {
    const done = await onAccept();
    setConfirming(false); // on a failure the error is shown on the card, the claim stays as it was and the person can retry
    if (done) toast.success("Rejection recorded. The claim is closed.");
  };

  return (
    <section aria-labelledby="accept-heading" className="rounded-xl border bg-card p-4 shadow-card md:p-5">
      <h2 id="accept-heading" className="flex items-center gap-2 text-base font-semibold text-foreground">
        Accept the rejection <AiBadge />
      </h2>
      <p className="mt-2 text-xs text-muted-foreground">{ACCEPT_TEXT}</p>

      {acceptance ? (
        <p className="mt-4 flex items-center gap-1.5 text-sm text-success-text">
          <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
          Accepted by {acceptance.acceptedBy} on {formatReceived(acceptance.acceptedAt)}. The claim is closed as rejected.
        </p>
      ) : (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button type="button" disabled={!check.ok || working} onClick={() => setConfirming(true)}>
            Record as accepted
          </Button>
          {check.ok === false && <span className="text-xs text-muted-foreground">{check.reason}</span>}
        </div>
      )}

      <Dialog open={confirming} onOpenChange={(open) => !working && setConfirming(open)}>
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>Accept the rejection by {rejection.payerName}?</DialogTitle>
            <DialogDescription>{ACCEPT_CONFIRM_TEXT}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={working} onClick={() => setConfirming(false)}>
              Cancel
            </Button>
            <Button type="button" loading={busy === "accept"} disabled={working} onClick={() => void confirm()}>
              Confirm
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {shownError && (
        <p role="alert" className="mt-3 flex items-start gap-1.5 break-words text-xs text-critical-text">
          <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          {shownError} The claim is unchanged. You can try again.
        </p>
      )}
    </section>
  );
}
