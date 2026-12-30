"use client";

import { useState } from "react";
import { toast } from "sonner";
import { SelectField } from "@/components/opd/appointments/AppointmentParts";
import { ActionDialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { refundableReceipts } from "@/lib/billing";
import { formatRs } from "@/lib/format";
import { PAYMENT_MODE_LABEL } from "@/mocks/billing";
import { billingService } from "@/services/billing";
import type { Bill } from "@/types/billing";

export default function RefundDialog({ bill, onClose, onAsked }: { bill: Bill; onClose: () => void; onAsked: () => void }) {
  const receipts = refundableReceipts(bill);
  const [receiptId, setReceiptId] = useState(receipts[0]?.id ?? "");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");

  const ask = async () => {
    if (!reason.trim()) return setError("Enter the reason for the refund.");
    await billingService.askRefund(bill.id, receiptId, reason);
    toast.success(`Refund of receipt ${receiptId} sent for approval.`);
    onAsked();
    onClose();
  };

  return (
    <ActionDialog
      open
      onClose={onClose}
      title="Ask for a refund"
      description={`${bill.id} · ${bill.patientName}. The money is paid back only after approval.`}
      errorFallback="The refund could not be asked for. Try again."
      secondaryAction={{ label: "Back", onClick: onClose }}
      primaryAction={{ label: "Ask for refund", onClick: ask }}
    >
      <SelectField
        label="Receipt"
        id="refund-receipt"
        required
        value={receiptId}
        onChange={setReceiptId}
        options={receipts.map((r) => ({ value: r.id, label: `${r.id} · ${PAYMENT_MODE_LABEL[r.mode]} · ${formatRs(r.amount)}` }))}
      />
      <Field label="Reason" id="refund-reason" required requiredMark="asterisk" error={error}>
        <Textarea
          value={reason}
          maxLength={200}
          onChange={(e) => {
            setReason(e.target.value);
            setError("");
          }}
        />
      </Field>
    </ActionDialog>
  );
}
