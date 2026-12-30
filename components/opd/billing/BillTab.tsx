"use client";

import { useState } from "react";
import { toast } from "sonner";
import { LABEL_CLASS, LoadError, SelectField, SimpleSelect } from "@/components/opd/appointments/AppointmentParts";
import { errorMessage, useLoad } from "@/components/opd/appointments/useAppointments";
import SectionCard from "@/components/opd/registration/SectionCard";
import { Button } from "@/components/ui/button";
import { amountDue, hasWaitingRefund, refundableReceipts } from "@/lib/billing";
import { formatRs } from "@/lib/format";
import { billingService } from "@/services/billing";
import type { Bill, PaymentMode } from "@/types/billing";
import { BillLinesTable, BillStatusChip, CardSkeleton, PAYMENT_MODES } from "./BillingParts";
import RefundDialog from "./RefundDialog";

export default function BillTab({ version, onChanged }: { version: number; onChanged: () => void }) {
  const { data, status, reload } = useLoad(`bills|${version}`, (signal) => billingService.getBills({ signal }));
  const [billId, setBillId] = useState("");
  const [mode, setMode] = useState<PaymentMode>("cash");
  const [running, setRunning] = useState<"pay" | "finalise" | null>(null);
  const [refunding, setRefunding] = useState(false);

  if (status === "error") return <LoadError message="The bills could not be loaded." onRetry={reload} />;
  if (!data) return <CardSkeleton label="Loading the bills" />;
  const bill = data.find((b) => b.id === billId) ?? data[0];
  if (!bill) return <p className="rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground shadow-card">No OPD bills yet.</p>;

  const due = amountDue(bill);
  const busy = running !== null || status === "loading";
  const waiting = hasWaitingRefund(bill);

  const run = async (action: "pay" | "finalise", work: () => Promise<Bill>, done: string) => {
    setRunning(action);
    try {
      await work();
      setBillId(bill.id);
      toast.success(done);
      onChanged();
    } catch (e) {
      toast.error(errorMessage(e, "The bill could not be changed. Try again."));
    } finally {
      setRunning(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="max-w-sm">
        <SelectField
          label="OPD bill"
          id="opd-bill"
          labelClassName={LABEL_CLASS}
          value={bill.id}
          onChange={setBillId}
          options={data.map((b) => ({ value: b.id, label: `${b.id} · ${b.patientName}` }))}
        />
      </div>
      <SectionCard id="bill-title" title={bill.id} busy={busy} action={<BillStatusChip bill={bill} />}>
        <p className="-mt-2 mb-3 text-xs text-muted-foreground">
          {bill.patientName} · {bill.patientId} · {bill.doctorName}
        </p>
        <BillLinesTable bill={bill} detailed />
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {due > 0 && (
            <>
              <label htmlFor="bill-mode" className="sr-only">
                Payment mode
              </label>
              <div className="w-28">
                <SimpleSelect<PaymentMode> id="bill-mode" value={mode} onChange={setMode} options={PAYMENT_MODES} />
              </div>
              <Button
                onClick={() => run("pay", () => billingService.takePayment(bill.id, mode), `${formatRs(due)} received for ${bill.id}.`)}
                loading={running === "pay"}
                disabled={busy}
              >
                Take payment {formatRs(due)}
              </Button>
            </>
          )}
          <Button variant="outline" onClick={() => setRefunding(true)} disabled={busy || refundableReceipts(bill).length === 0}>
            Ask for refund (with reason)
          </Button>
          <Button
            variant="outline"
            onClick={() => run("finalise", () => billingService.finaliseBill(bill.id), `${bill.id} finalised.`)}
            loading={running === "finalise"}
            disabled={busy || bill.final || due !== 0 || waiting}
          >
            Finalise bill
          </Button>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          {waiting && "A refund on this bill is waiting for approval. "}
          Finalise once the amount due is zero. After that only a credit note can change the bill.
        </p>
      </SectionCard>
      {refunding && <RefundDialog bill={bill} onClose={() => setRefunding(false)} onAsked={onChanged} />}
    </div>
  );
}
