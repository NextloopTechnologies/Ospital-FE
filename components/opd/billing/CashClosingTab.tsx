"use client";

import { useState } from "react";
import { toast } from "sonner";
import { AutoBadge, ErrorText, LABEL_CLASS, LoadError } from "@/components/opd/appointments/AppointmentParts";
import { errorMessage, useLoad } from "@/components/opd/appointments/useAppointments";
import SectionCard from "@/components/opd/registration/SectionCard";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { StatusChip } from "@/components/ui/status-chip";
import { formatDayTitle } from "@/lib/appointments";
import { cashExpected, signedRs, varianceStatus } from "@/lib/billing";
import { formatRs } from "@/lib/format";
import { billingService } from "@/services/billing";
import type { Shift } from "@/types/billing";
import { CardSkeleton } from "./BillingParts";

const rows = ({ received, cashRefunds }: Shift) => [
  { label: "Cash received", amount: received.cash },
  { label: "Card", amount: received.card },
  { label: "UPI", amount: received.upi },
  { label: "Refunds paid in cash", amount: -cashRefunds },
];

const Variance = ({ amount }: { amount: number }) => (
  <span className="inline-flex items-center gap-2 text-sm font-semibold text-foreground">
    <StatusChip showIcon={false} {...varianceStatus(amount)} />
    {formatRs(Math.abs(amount))}
  </span>
);

export default function CashClosingTab({ version, onChanged }: { version: number; onChanged: () => void }) {
  const { data: shift, status, reload } = useLoad(`shift|${version}`, (signal) => billingService.getShift({ signal }));
  const [counted, setCounted] = useState("");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<{ counted?: string; note?: string; save?: string }>({});
  const [saving, setSaving] = useState(false);

  if (status === "error") return <LoadError message="The shift could not be loaded." onRetry={reload} />;
  if (!shift) return <CardSkeleton label="Loading the shift" />;

  const expected = cashExpected(shift);
  const { closed } = shift;
  const variance = counted === "" ? null : Number(counted) - expected;

  const close = async () => {
    if (variance === null) return setErrors({ counted: "Enter the cash counted." });
    if (variance !== 0 && !note.trim()) return setErrors({ note: "Add a note when the count does not match." });
    setErrors({});
    setSaving(true);
    try {
      await billingService.closeShift(Number(counted), note);
      toast.success("The shift is closed.");
      onChanged();
    } catch (e) {
      setErrors({ save: errorMessage(e, "The shift could not be closed. Try again.") });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl">
      <SectionCard
        id="closing-title"
        title="Cash closing"
        busy={saving || status === "loading"}
        action={<StatusChip showIcon={false} tone={closed ? "success" : "pending"} label={closed ? "Closed" : "Open"} />}
      >
        <p className="-mt-2 mb-2 text-xs text-muted-foreground">
          Shift of {shift.clerk} · {formatDayTitle(shift.date)}
        </p>
        <dl className="divide-y text-sm text-foreground">
          {rows(shift).map(({ label, amount }) => (
            <div key={label} className="flex justify-between gap-3 py-2.5">
              <dt>{label}</dt>
              <dd>{signedRs(amount)}</dd>
            </div>
          ))}
          <div className="flex justify-between gap-3 py-2.5 font-semibold">
            <dt className="flex items-center gap-1.5">
              Cash expected <AutoBadge />
            </dt>
            <dd>{formatRs(expected)}</dd>
          </div>
          {closed && (
            <>
              <div className="flex justify-between gap-3 py-2.5 font-semibold">
                <dt>Cash counted</dt>
                <dd>{formatRs(closed.counted)}</dd>
              </div>
              <div className="flex justify-between gap-3 py-2.5 font-semibold">
                <dt>Variance</dt>
                <dd>
                  <Variance amount={closed.counted - expected} />
                </dd>
              </div>
            </>
          )}
        </dl>
        {closed ? (
          closed.note && <p className="mt-2 text-sm break-words text-muted-foreground">Note: {closed.note}</p>
        ) : (
          <form
            noValidate
            className="mt-3 space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              void close();
            }}
          >
            <Field label="Cash counted (Rs)" id="cash-counted" required requiredMark="asterisk" labelClassName={LABEL_CLASS} className="max-w-48" error={errors.counted}>
              <Input
                value={counted}
                inputMode="numeric"
                maxLength={8}
                autoComplete="off"
                onChange={(e) => {
                  setCounted(e.target.value.replace(/\D/g, ""));
                  setErrors({});
                }}
              />
            </Field>
            <div role="status" className="text-xs text-muted-foreground">
              {variance === null ? "Enter the counted cash to see the variance." : <Variance amount={variance} />}
            </div>
            <Field label="Note" id="cash-note" required={!!variance} requiredMark="asterisk" labelClassName={LABEL_CLASS} error={errors.note}>
              <Input
                value={note}
                maxLength={200}
                placeholder="Needed when the count does not match"
                autoComplete="off"
                onChange={(e) => {
                  setNote(e.target.value);
                  setErrors({});
                }}
              />
            </Field>
            {errors.save && <ErrorText>{errors.save}</ErrorText>}
            <Button type="submit" loading={saving}>
              Close shift
            </Button>
          </form>
        )}
      </SectionCard>
    </div>
  );
}
