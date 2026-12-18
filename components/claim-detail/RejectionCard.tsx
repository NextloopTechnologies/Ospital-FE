"use client";

import { AlertCircle } from "lucide-react";
import { StatusChip } from "@/components/ui/status-chip";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AiBadge } from "./QueryParts";
import { CAUSES, CAUSE_HELP, PREVENTABLE_OPTIONS, appealWindow, causeLabel, isCause, isPreventableBy, preventableLabel, type AppealTone } from "@/lib/reconsideration";
import { formatDate, formatRs, textOrNotSet } from "@/lib/format";
import type { ReconBusy, ReconError } from "./useReconsideration";
import type { Rejection } from "@/types/claimReconsideration";

const APPEAL_TONES: Record<AppealTone, "warning" | "failed"> = { amber: "warning", red: "failed", overdue: "failed" };

function Value({ label, children }: { label: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="flex items-center gap-2 text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-1 min-h-6 break-words text-sm font-semibold text-foreground">{children}</dd>
    </div>
  );
}

type Props = {
  rejection: Rejection;
  /** current time, so the appeal window is worked out from the deadline and today's date */
  now: Date;
  busy?: ReconBusy;
  error?: ReconError;
  /** the cause is on record for the monthly report once the rejection is accepted */
  locked?: boolean;
  onChange: (cause: NonNullable<Rejection["cause"]>, preventableBy: Rejection["preventableBy"]) => Promise<boolean>;
};

/** The rejection: who, when, the insurer's own words, the money, and the cause on record. Always shown. */
export default function RejectionCard({ rejection, now, busy = null, error = null, locked = false, onChange }: Props) {
  const window = appealWindow(rejection.appealDeadline, now);
  const disabled = busy !== null || locked;
  const causeError = error?.action === "cause" ? error.message : null;

  return (
    <section aria-labelledby="rejection-heading" className="rounded-xl border bg-card p-4 shadow-card md:p-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <h2 id="rejection-heading" className="min-w-0 break-words text-base font-semibold text-foreground">
          Rejection by {textOrNotSet(rejection.payerName)}
        </h2>
        <ul aria-label="Rejection details" className="flex min-w-0 flex-wrap gap-2 lg:justify-end">
          <li>
            <StatusChip tone="failed" showIcon={false} label={`Rejected ${formatDate(rejection.rejectedAt)}`} />
          </li>
          <li className="min-w-0 max-w-full">
            <StatusChip tone="neutral" showIcon={false} className="max-w-full break-all whitespace-normal" label={`Reference ${textOrNotSet(rejection.reference)}`} />
          </li>
          {window && (
            <li>
              <span data-tone={window.tone} className="inline-flex">
                <StatusChip tone={APPEAL_TONES[window.tone]} showIcon={window.tone !== "amber"} label={window.text} />
              </span>
            </li>
          )}
        </ul>
      </div>

      {/* The insurer's wording is shown as received, line breaks included. It is plain text: no field, no edit action. */}
      <blockquote aria-label="The insurer's reason (read-only)" className="mt-4 rounded-lg border border-critical bg-critical-bg p-3 md:p-4">
        <p className="text-xs font-bold text-critical-text">Insurer&apos;s reason</p>
        <p className="mt-2 whitespace-pre-wrap break-words text-sm text-critical-text">{rejection.originalReason}</p>
      </blockquote>

      <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Value label="Claimed">{formatRs(rejection.claimedAmount)}</Value>
        <Value label="Paid so far">{formatRs(rejection.paidAmount)}</Value>
        <Value
          label={
            <>
              <span id="cause-label">Cause</span> <AiBadge />
            </>
          }
        >
          <Select
            value={rejection.cause ?? ""}
            disabled={disabled}
            onValueChange={(value) => {
              if (isCause(value)) void onChange(value, rejection.preventableBy);
            }}
          >
            <SelectTrigger aria-labelledby="cause-label" aria-invalid={rejection.cause === null} className="w-full font-normal">
              <SelectValue placeholder="Choose a cause">{causeLabel(rejection.cause)}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {CAUSES.map((cause) => (
                <SelectItem key={cause.value} value={cause.value}>
                  {cause.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {rejection.cause === null && <span className="mt-1 block text-xs font-normal text-critical-text">Choose the cause of the rejection.</span>}
          {rejection.cause === "medical_necessity" && (
            <span className="mt-1.5 block" data-confirmation={rejection.medicalReviewStatus}>
              {rejection.medicalReviewStatus === "confirmed" ? (
                <StatusChip tone="success" label="Confirmed by the medical reviewer" className="whitespace-normal" />
              ) : (
                <StatusChip tone="pending" label="Waiting for the medical reviewer to confirm" className="whitespace-normal" />
              )}
            </span>
          )}
        </Value>
        <Value label={<span id="preventable-label">Who could have prevented it?</span>}>
          <Select
            value={rejection.preventableBy ?? ""}
            disabled={disabled}
            onValueChange={(value) => {
              if (isPreventableBy(value) && rejection.cause) void onChange(rejection.cause, value);
            }}
          >
            <SelectTrigger aria-labelledby="preventable-label" className="w-full font-normal">
              <SelectValue placeholder="Choose one">{preventableLabel(rejection.preventableBy)}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {PREVENTABLE_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Value>
      </dl>

      <p className="mt-3 text-xs text-muted-foreground">{CAUSE_HELP}</p>

      {causeError && (
        <p role="alert" className="mt-2 flex items-start gap-1.5 break-words text-xs text-critical-text">
          <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          {causeError} The cause is unchanged.
        </p>
      )}
    </section>
  );
}
