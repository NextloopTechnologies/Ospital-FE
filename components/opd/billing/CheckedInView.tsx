"use client";

import { useState } from "react";
import { AutoBadge } from "@/components/opd/appointments/AppointmentParts";
import { useLoad } from "@/components/opd/appointments/useAppointments";
import SectionCard from "@/components/opd/registration/SectionCard";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { hasWaitingRefund, refundableReceipts } from "@/lib/billing";
import { PAYMENT_MODE_LABEL } from "@/mocks/billing";
import { billingService } from "@/services/billing";
import type { CheckInResult } from "@/types/billing";
import { BillLinesTable, BillStatusChip, SuccessNote } from "./BillingParts";
import RefundDialog from "./RefundDialog";

export default function CheckedInView({ result, version, onChanged, onNext }: {
  result: CheckInResult;
  version: number;
  onChanged: () => void;
  onNext: () => void;
}) {
  const { token } = result;
  const [refunding, setRefunding] = useState(false);
  const bills = useLoad(`bills|${version}`, (signal) => billingService.getBills({ signal }));
  const bill = bills.data?.find((b) => b.id === result.bill.id) ?? result.bill;
  const receipts = bill.receipts.map((r) => `Receipt ${r.id} · ${PAYMENT_MODE_LABEL[r.mode]}.`).join(" ");

  return (
    <div className="space-y-4">
      <SuccessNote>
        <strong>Checked in.</strong> {bill.patientName} is Arrived and in the queue. The visit, the token and the bill were made in one step.
      </SuccessNote>
      <div className="grid items-start gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <Card role="region" aria-label="Token" className="items-center gap-3 p-4 text-center">
          <p className="text-xs text-muted-foreground">Token</p>
          <p className="text-4xl font-bold text-primary">{token.number}</p>
          <p className="text-sm font-semibold text-foreground">{bill.doctorName}</p>
          <p className="flex flex-wrap items-center justify-center gap-1.5 text-xs text-muted-foreground">
            Room {token.room} · about {token.waitMinutes} min wait <AutoBadge />
          </p>
          <p className="text-xs text-muted-foreground">
            {bill.patientName} · {bill.patientId}
          </p>
        </Card>
        <SectionCard id="checked-in-bill" title={`OPD bill ${bill.id}`} action={<BillStatusChip bill={bill} />}>
          <BillLinesTable bill={bill} />
          <p className="mt-3 text-xs text-muted-foreground">
            {receipts} Tests ordered later are added as Auto bill lines. The Rs 5 usage counter is written when the consultation is signed.
          </p>
          {hasWaitingRefund(bill) && (
            <p role="status" className="mt-2 text-xs font-semibold text-warning-text">
              A refund is waiting for approval.
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setRefunding(true)} disabled={refundableReceipts(bill).length === 0}>
              Ask for a refund
            </Button>
            <Button disabled title="This screen is not available yet">
              Go to the queue
            </Button>
            <Button variant="outline" onClick={onNext}>
              Next patient
            </Button>
          </div>
        </SectionCard>
      </div>
      {refunding && <RefundDialog bill={bill} onClose={() => setRefunding(false)} onAsked={onChanged} />}
    </div>
  );
}
