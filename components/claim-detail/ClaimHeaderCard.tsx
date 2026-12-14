"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { statusChipVariants, type StatusTone } from "@/components/ui/status-chip";
import { NEXT_STATUSES, STATUS_NAMES, STATUS_TONE } from "@/lib/claimStatus";
import { cn } from "@/lib/utils";
import { isMissing, timeLeft } from "@/lib/format";
import type { StatusType } from "@/types/claims";
import type { ClaimDetail } from "@/types/claimDetail";

/** A chip with a small coloured dot, built from the shared chip styles. */
function DotChip({ tone, children, className }: { tone: StatusTone; children: React.ReactNode; className?: string }) {
  return (
    <span className={cn(statusChipVariants({ tone, size: "sm" }), "rounded-full px-2.5", className)}>
      <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
      {children}
    </span>
  );
}

type Props = {
  claim: ClaimDetail;
  updating: boolean;
  onUpdate: (status: StatusType) => Promise<boolean>;
  /** current time, injected so the time limit can be tested */
  now?: Date;
};

export default function ClaimHeaderCard({ claim, updating, onUpdate, now }: Props) {
  const [selected, setSelected] = useState<StatusType | "">("");
  const options = NEXT_STATUSES[claim.statusType] ?? [];
  const left = timeLeft(claim.decisionDueAt, now);
  const meta = [claim.patientNumber, claim.refNumber, claim.hospitalName].filter((v) => !isMissing(v)).join(" · ");

  const handleUpdate = async () => {
    if (!selected) {
      toast.info("Choose a new status first.");
      return;
    }
    const saved = await onUpdate(selected);
    if (saved) {
      toast.success("Claim updated.");
      setSelected("");
    } else {
      toast.error("Could not update the claim. Please try again.");
    }
  };

  return (
    <section aria-labelledby="claim-heading" className="rounded-xl border bg-card p-4 shadow-card md:p-5">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
        <div className="min-w-0 flex-1 basis-72">
          <p className="text-[0.625rem] font-bold uppercase tracking-[0.14em] text-primary">Claim details</p>
          <h1 id="claim-heading" className="mt-1 break-words text-2xl font-bold text-foreground">
            {isMissing(claim.patientName) ? "Patient not set" : claim.patientName}
          </h1>
          {meta && <p className="mt-1 break-words text-xs text-muted-foreground">{meta}</p>}

          <ul className="mt-3 flex flex-wrap gap-2" aria-label="Claim summary">
            {!isMissing(claim.statusLabel) && (
              <li>
                <DotChip tone={STATUS_TONE[claim.statusType] ?? "neutral"}>{claim.statusLabel}</DotChip>
              </li>
            )}
            {!isMissing(claim.payerScheme) && (
              <li>
                <span className={cn(statusChipVariants({ tone: "info", size: "sm" }), "rounded-full px-2.5")}>{claim.payerScheme}</span>
              </li>
            )}
            {left && (
              <li>
                <DotChip tone={left.state === "expired" ? "failed" : left.state === "soon" ? "warning" : "pending"} className="font-semibold">
                  Payer decision · {left.text}
                </DotChip>
              </li>
            )}
          </ul>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Select value={selected} onValueChange={(value) => setSelected(value as StatusType)} disabled={updating || options.length === 0}>
            <SelectTrigger aria-label="Change status" className="w-44 bg-background">
              <SelectValue placeholder="Change Status" />
            </SelectTrigger>
            <SelectContent>
              {options.map((status) => (
                <SelectItem key={status} value={status}>
                  {STATUS_NAMES[status]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button onClick={handleUpdate} loading={updating} disabled={updating}>
            Update Claim
          </Button>
        </div>
      </div>
    </section>
  );
}
