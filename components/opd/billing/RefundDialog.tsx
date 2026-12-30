"use client";

import { useState } from "react";
import { toast } from "sonner";
import { SelectField } from "@/components/opd/appointments/AppointmentParts";
import { ActionDialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { refundableAmount, refundableReceipts } from "@/lib/billing";
import { formatRs } from "@/lib/format";
import { PAYMENT_MODE_LABEL } from "@/mocks/billing";
import { billingService } from "@/services/billing";
import type { Bill } from "@/types/billing";

export default function RefundDialog({ bill, onClose, onAsked }: { bill: Bill; onClose: () => void; onAsked: () => void }) {
  const receipts = refundableReceipts(bill);
  const [receiptId, setReceiptId] = useState(receipts[0]?.id ?? "");
  const receipt = receipts.find((r) => r.id === receiptId);
  const refundable = receipt ? refundableAmount(receipt) : 0;
  const [amount, setAmount] = useState(String(refundable));
  const [reason, setReason] = useState("");
  const [errors, setErrors] = useState<{ amount?: string; reason?: string }>({});

  const ask = async () => {
    const next: typeof errors = {};
    if (!Number(amount)) next.amount = "Enter the amount to refund.";
    else if (Number(amount) > refundable) next.amount = `Up to ${formatRs(refundable)} can be refunded on this receipt.`;
    if (!reason.trim()) next.reason = "Enter the reason for the refund.";
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    await billingService.askRefund(bill.id, receiptId, Number(amount), reason);
    toast.success(`Refund of ${formatRs(amount)} on receipt ${receiptId} sent for approval.`);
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
        onChange={(id) => {
          setReceiptId(id);
          setAmount(String(refundableAmount(receipts.find((r) => r.id === id)!)));
          setErrors((e) => ({ ...e, amount: undefined }));
        }}
        options={receipts.map((r) => ({ value: r.id, label: `${r.id} · ${PAYMENT_MODE_LABEL[r.mode]} · ${formatRs(refundableAmount(r))}` }))}
      />
      <Field label="Amount (Rs)" id="refund-amount" required requiredMark="asterisk" error={errors.amount}>
        <Input
          value={amount}
          inputMode="numeric"
          maxLength={8}
          autoComplete="off"
          onChange={(e) => {
            setAmount(e.target.value.replace(/\D/g, ""));
            setErrors((current) => ({ ...current, amount: undefined }));
          }}
        />
      </Field>
      <Field label="Reason" id="refund-reason" required requiredMark="asterisk" error={errors.reason}>
        <Textarea
          value={reason}
          maxLength={200}
          onChange={(e) => {
            setReason(e.target.value);
            setErrors((current) => ({ ...current, reason: undefined }));
          }}
        />
      </Field>
    </ActionDialog>
  );
}
