"use client";

import { useState } from "react";
import { toast } from "sonner";
import { AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { OVERRIDE_HELP, actionBarMessage, checkSend, insurerLimitText, isTeamLead, overrideCovers, failedChecks } from "@/lib/discharge";
import type { DischargeBusy, DischargeError } from "./useDischarge";
import type { DischargeData } from "@/types/claimDischarge";

export const SEND_DISCHARGE_TEXT = (limit: string) => `The final papers and bill go to the insurer now. The insurer's time starts from this moment (${limit}). This cannot be undone.`;

type Props = {
  data: DischargeData;
  /** the signed-in role; only a team lead sees the override */
  role: string | null;
  busy?: DischargeBusy;
  error?: DischargeError;
  onRunChecks: () => Promise<boolean>;
  onOverride: (reason: string) => Promise<boolean>;
  onSend: () => Promise<boolean>;
};

/** Why sending is blocked on the left; override, run checks again and send on the right. */
export default function DischargeActionBar({ data, role, busy = null, error = null, onRunChecks, onOverride, onSend }: Props) {
  const [overriding, setOverriding] = useState(false);
  const [reason, setReason] = useState("");
  const [confirmingSend, setConfirmingSend] = useState(false);
  const sent = data.sentAt !== null;
  const working = busy !== null;
  const send = checkSend(data);
  const blocked = !sent && send.ok === false;
  const canOverride = isTeamLead(role) && !sent && failedChecks(data.checks).length > 0 && !overrideCovers(data);
  const barError = error && ["run", "send"].includes(error.action) ? error.message : null;
  const overrideError = error?.action === "override" ? error.message : null;

  const record = async () => {
    if (reason.trim() === "") return;
    if (await onOverride(reason)) {
      setOverriding(false);
      setReason("");
      toast.success("Override recorded.");
    } // on a failure the dialog stays open with the reason in it
  };

  const confirmSend = async () => {
    const done = await onSend();
    setConfirmingSend(false);
    if (done) toast.success("Sent for final approval.");
  };

  return (
    <section aria-label="Discharge actions" className="rounded-xl border bg-card p-4 shadow-card md:p-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <p aria-live="polite" data-blocked={blocked} className="min-w-0 break-words text-xs text-foreground sm:text-sm">
          {actionBarMessage(data)}
        </p>

        <div className="flex flex-wrap items-center gap-2 lg:justify-end">
          {/* shown to everyone before sending; only a team lead can use it, and only while a check fails without one */}
          {!sent && (
            <Button
              type="button"
              variant="outline"
              disabled={!canOverride || working}
              title={isTeamLead(role) ? undefined : "Only a team lead can override a failed check"}
              onClick={() => setOverriding(true)}
            >
              Team lead override
            </Button>
          )}
          {!sent && (
            <Button type="button" variant="outline" loading={busy?.action === "run"} disabled={working} onClick={() => void onRunChecks()}>
              Run checks again
            </Button>
          )}
          <Button type="button" loading={busy?.action === "send"} disabled={sent || send.ok === false || working} onClick={() => setConfirmingSend(true)}>
            {sent ? "Sent for final approval" : "Send for final approval"}
          </Button>
        </div>
      </div>

      {barError && (
        <p role="alert" className="mt-3 flex items-start gap-1.5 break-words text-xs text-critical-text">
          <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          {barError} The checks on screen are unchanged.
        </p>
      )}

      <Dialog open={overriding} onOpenChange={(open) => !working && setOverriding(open)}>
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>Override the failed check</DialogTitle>
            <DialogDescription>{OVERRIDE_HELP}</DialogDescription>
          </DialogHeader>
          <div>
            <label htmlFor="override-reason" className="block text-xs text-muted-foreground">
              Reason (required)
            </label>
            <textarea
              id="override-reason"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              rows={4}
              aria-required="true"
              className="focus-ring mt-1 w-full resize-y whitespace-pre-wrap break-words rounded-lg border bg-background p-3 text-sm outline-none"
            />
            {reason.trim() === "" && <p className="mt-1 text-xs text-muted-foreground">Write the reason for the override.</p>}
            {overrideError && (
              <p role="alert" className="mt-2 flex items-start gap-1.5 break-words text-xs text-critical-text">
                <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                {overrideError} Your reason is still here.
              </p>
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={working} onClick={() => setOverriding(false)}>
              Cancel
            </Button>
            <Button type="button" loading={busy?.action === "override"} disabled={reason.trim() === "" || working} onClick={() => void record()}>
              Record override
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={confirmingSend} onOpenChange={(open) => !working && setConfirmingSend(open)}>
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>Send for final approval?</DialogTitle>
            <DialogDescription>{SEND_DISCHARGE_TEXT(insurerLimitText(data.insurerLimitMinutes))}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={working} onClick={() => setConfirmingSend(false)}>
              Cancel
            </Button>
            <Button type="button" loading={busy?.action === "send"} disabled={working} onClick={() => void confirmSend()}>
              Send for final approval
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
