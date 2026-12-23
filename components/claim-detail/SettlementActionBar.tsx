"use client";

import { useState } from "react";
import { toast } from "sonner";
import { AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { checkClose, closeMessage } from "@/lib/settlement";
import type { SettlementBusy, SettlementError } from "./useSettlement";
import type { SettlementData } from "@/types/claimSettlement";

export const CLOSE_CLAIM_TEXT = "Closing the claim is the last step. Every deduction has been decided. Once closed, decisions can no longer be changed.";

type Props = {
  data: SettlementData;
  busy?: SettlementBusy;
  error?: SettlementError;
  onClose: () => Promise<boolean>;
};

/** How many deductions are left on the left; Close claim on the right, only after the person confirms. */
export default function SettlementActionBar({ data, busy = null, error = null, onClose }: Props) {
  const [confirming, setConfirming] = useState(false);
  const closed = data.closedAt !== null;
  const working = busy !== null;
  const allowed = checkClose(data).ok;
  const closeError = error?.action === "close" ? error.message : null;

  const confirm = async () => {
    const done = await onClose();
    setConfirming(false);
    if (done) toast.success("Claim closed.");
  };

  return (
    <section aria-label="Settlement actions" className="flex flex-col gap-3 py-1 sm:flex-row sm:items-center sm:justify-end sm:gap-4">
      <p aria-live="polite" data-ready={allowed} className="min-w-0 break-words text-xs text-muted-foreground sm:text-sm">
        {closeMessage(data)}
      </p>
      <Button type="button" loading={busy?.action === "close"} disabled={closed || !allowed || working} onClick={() => setConfirming(true)}>
        {closed ? "Claim closed" : "Close claim"}
      </Button>

      {closeError && (
        <p role="alert" className="flex items-start gap-1.5 break-words text-xs text-critical-text">
          <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          {closeError} The claim is not closed.
        </p>
      )}

      <Dialog open={confirming} onOpenChange={(open) => !working && setConfirming(open)}>
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>Close this claim?</DialogTitle>
            <DialogDescription>{CLOSE_CLAIM_TEXT}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={working} onClick={() => setConfirming(false)}>
              Cancel
            </Button>
            <Button type="button" loading={busy?.action === "close"} disabled={working} onClick={() => void confirm()}>
              Close claim
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
