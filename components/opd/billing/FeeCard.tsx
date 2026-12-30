import { AutoBadge, ErrorText, LABEL_CLASS, Segmented } from "@/components/opd/appointments/AppointmentParts";
import SectionCard from "@/components/opd/registration/SectionCard";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { formatRs } from "@/lib/format";
import type { CheckInRequest, VisitFee } from "@/types/billing";
import { PAYMENT_MODES, SuccessNote } from "./BillingParts";

type Payment = CheckInRequest["payment"];

const PAYMENT_OPTIONS: { value: Payment; label: string }[] = [...PAYMENT_MODES, { value: "waive", label: "Waive" }];

const actionLabel = (fee: VisitFee | null, payment: Payment) => {
  if (fee?.amount === null) return "Confirm check-in and print token";
  return payment === "waive" ? "Waive fee and print token" : "Take payment and print token and receipt";
};

export default function FeeCard({ fee, status, onRetry, payment, onPaymentChange, waiveReason, waiveError, onWaiveReasonChange, canCheckIn, saving, error, onCheckIn }: {
  fee: VisitFee | null;
  status: "loading" | "ready" | "error";
  onRetry: () => void;
  payment: Payment;
  onPaymentChange: (payment: Payment) => void;
  waiveReason: string;
  waiveError: string;
  onWaiveReasonChange: (reason: string) => void;
  canCheckIn: boolean;
  saving: boolean;
  error: string;
  onCheckIn: () => void;
}) {
  return (
    <SectionCard id="fee-title" title="Fee and payment" busy={status === "loading" || saving}>
      <div className="space-y-3">
        {status === "error" ? (
          <div role="alert" className="space-y-2 rounded-lg bg-critical-bg p-3 text-sm text-critical-text">
            <p>The fee could not be loaded.</p>
            <Button size="sm" variant="outline" onClick={onRetry}>
              Try again
            </Button>
          </div>
        ) : !fee ? (
          <div role="status" aria-label="Loading the fee" className="h-16 animate-pulse rounded-lg bg-muted" />
        ) : (
          <>
            <dl className="grid grid-cols-2 gap-3">
              <div>
                <dt className="text-xs text-muted-foreground">Tariff</dt>
                <dd className="text-sm font-semibold text-foreground">{fee.tariff}</dd>
              </div>
              <div>
                <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  Fee <AutoBadge />
                </dt>
                <dd className="text-sm font-semibold text-foreground">{fee.amount === null ? "No fee" : formatRs(fee.amount)}</dd>
              </div>
            </dl>
            {fee.amount === null ? (
              <SuccessNote>No fee for this payer category. The scheme covers the visit.</SuccessNote>
            ) : (
              <>
                <div className="space-y-1.5">
                  <p className="text-xs text-muted-foreground">Payment mode</p>
                  <Segmented<Payment> label="Payment mode" value={payment} onChange={onPaymentChange} options={PAYMENT_OPTIONS} />
                </div>
                {payment === "waive" && (
                  <Field label="Reason for waiving the fee" id="waive-reason" required requiredMark="asterisk" labelClassName={LABEL_CLASS} error={waiveError}>
                    <Textarea value={waiveReason} maxLength={200} onChange={(e) => onWaiveReasonChange(e.target.value)} />
                  </Field>
                )}
              </>
            )}
          </>
        )}
        <Button className="w-full" onClick={onCheckIn} loading={saving} disabled={!canCheckIn}>
          {actionLabel(fee, payment)}
        </Button>
        {error && <ErrorText>{error}</ErrorText>}
        <p className="text-xs text-muted-foreground">
          The visit becomes Arrived when the fee is paid or waived. The token slip and receipt print together. An emergency visit never waits on
          payment. The fee receipt works offline under a T- number.
        </p>
      </div>
    </SectionCard>
  );
}
