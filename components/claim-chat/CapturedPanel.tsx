"use client";

import { Check, Circle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { readDraft, requiredProgress } from "@/lib/claimDraft";

export const SAFETY_NOTE = "AI fills a draft only. You confirm every field before Create. Don't share Aadhaar numbers here.";

type Props = {
  /** the shared form state: edits made in Fill Form show up here straight away */
  claimInputs: Record<string, any>;
  /** name of the selected patient (the form state only holds the id) */
  patientLabel?: string;
  onReview: () => void;
  className?: string;
};

export default function CapturedPanel({ claimInputs, patientLabel, onReview, className }: Props) {
  const rows = readDraft(claimInputs, patientLabel);
  const { done, total, percent } = requiredProgress(claimInputs);

  return (
    <aside aria-labelledby="captured-heading" className={cn("flex min-h-0 flex-col rounded-xl bg-card p-4 shadow-card", className)}>
      <h3 id="captured-heading" className="text-sm font-bold text-foreground">
        Captured so far
      </h3>
      <p className="mt-0.5 text-xs text-muted-foreground">
        {done} of {total} required fields
      </p>
      <div
        role="progressbar"
        aria-label="Required fields captured"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
        aria-valuetext={`${done} of ${total} required fields`}
        className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted"
      >
        <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${percent}%` }} />
      </div>

      <ul className="mt-3 min-h-0 flex-1 divide-y overflow-y-auto">
        {rows.map((row) => (
          <li key={row.key} className="flex items-start gap-2 py-2">
            {row.filled ? (
              <Check className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden="true" />
            ) : (
              <Circle className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
            )}
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">
                {row.label}
                {row.required && (
                  <>
                    <span aria-hidden="true"> *</span>
                    <span className="sr-only"> (required)</span>
                  </>
                )}
                <span className="sr-only">{row.filled ? ", captured" : ", not captured"}</span>
              </p>
              <p className={cn("break-words text-sm", row.filled ? "font-bold text-foreground" : "text-muted-foreground")}>
                {row.value || "—"}
              </p>
              {row.hint && <p className="text-xs text-warning-text">{row.hint}</p>}
            </div>
          </li>
        ))}
      </ul>

      <Button type="button" variant="secondary" className="mt-3 w-full" onClick={onReview}>
        Review in form <span aria-hidden="true">→</span>
      </Button>
      <p role="note" className="mt-3 rounded-lg border border-warning bg-warning-bg p-3 text-xs text-warning-text">
        {SAFETY_NOTE}
      </p>
    </aside>
  );
}
