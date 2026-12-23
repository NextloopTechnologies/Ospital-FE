"use client";

import { AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusChip } from "@/components/ui/status-chip";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { AutoBadge } from "./QueryParts";
import { DECISION_LABELS, DEDUCTION_NOTE, NO_DEDUCTIONS_MESSAGE, isDecided, isOverdue, totalDeducted } from "@/lib/settlement";
import { PREVENTABLE_OPTIONS, isPreventableBy, preventableLabel } from "@/lib/reconsideration";
import { formatRs } from "@/lib/format";
import type { SettlementBusy, SettlementError } from "./useSettlement";
import type { PreventableBy } from "@/types/claimReconsideration";
import type { Deduction, SettlementData } from "@/types/claimSettlement";

type Props = {
  data: SettlementData;
  now: Date;
  busy?: SettlementBusy;
  error?: SettlementError;
  onPreventableBy: (id: string, value: PreventableBy) => Promise<boolean>;
  onAccept: (deduction: Deduction) => Promise<boolean>;
  onDispute: (deduction: Deduction) => Promise<boolean>;
  onChange: (deduction: Deduction) => Promise<boolean>;
};

/** Every deduction with its cause and decision. An undecided one older than two working days is amber. */
export default function SettlementDeductionsCard({ data, now, busy = null, error = null, onPreventableBy, onAccept, onDispute, onChange }: Props) {
  const working = busy !== null;
  const closed = data.closedAt !== null;
  const rowError = error && error.action !== "close" ? error : null;

  return (
    <section aria-labelledby="deductions-heading" className="rounded-xl border bg-card p-4 shadow-card md:p-5">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <h2 id="deductions-heading" className="text-base font-semibold text-foreground">
          Deductions
        </h2>
        <p className="text-xs text-muted-foreground">{DEDUCTION_NOTE}</p>
      </div>

      <div className="mt-3">
        <Table>
          <TableHeader className="bg-transparent text-muted-foreground">
            <TableRow className="hover:bg-transparent">
              <TableHead>Reason</TableHead>
              <TableHead className="text-right">Amount</TableHead>
              <TableHead>Preventable by</TableHead>
              <TableHead>Decision</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.deductions.length === 0 ? (
              <TableEmpty colSpan={4}>{NO_DEDUCTIONS_MESSAGE}</TableEmpty>
            ) : (
              data.deductions.map((deduction) => {
                const overdue = isOverdue(deduction, now);
                const here = busy?.deductionId === deduction.id;
                return (
                  <TableRow key={deduction.id} data-deduction={deduction.id} data-decision={deduction.decision} data-overdue={overdue} className={cn(overdue && "bg-warning-bg hover:bg-warning-bg")}>
                    <TableCell className="whitespace-normal break-words">
                      <span className="inline-flex flex-wrap items-center gap-2">
                        {deduction.reason}
                        {deduction.auto && <AutoBadge />}
                      </span>
                      {overdue && <span className="mt-0.5 block text-xs text-warning-text">Not decided within 2 working days.</span>}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-right tabular-nums">{formatRs(deduction.amount)}</TableCell>
                    <TableCell className="min-w-[11rem]">
                      <Select
                        value={deduction.preventableBy ?? ""}
                        disabled={deduction.auto || closed || working}
                        onValueChange={(value) => {
                          if (isPreventableBy(value)) void onPreventableBy(deduction.id, value);
                        }}
                      >
                        <SelectTrigger aria-label={`Preventable by, ${deduction.reason}`} className="w-full font-normal">
                          <SelectValue placeholder="Choose one">{preventableLabel(deduction.preventableBy)}</SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          {PREVENTABLE_OPTIONS.map((option) => (
                            <SelectItem key={option.value} value={option.value}>
                              {option.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {!isDecided(deduction) ? (
                        <span className="inline-flex gap-2">
                          <Button type="button" variant="outline" size="sm" loading={here && busy?.action === "decide"} disabled={closed || working} onClick={() => void onAccept(deduction)}>
                            Accept
                          </Button>
                          <Button type="button" variant="outline" size="sm" disabled={closed || working} onClick={() => void onDispute(deduction)}>
                            Dispute
                          </Button>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-2">
                          <StatusChip
                            tone={deduction.decision === "accepted" ? "success" : "warning"}
                            showIcon={false}
                            label={DECISION_LABELS[deduction.decision as "accepted" | "disputed"]}
                            className="rounded-full px-3"
                          />
                          {!deduction.auto && !closed && (
                            <button
                              type="button"
                              disabled={working}
                              onClick={() => void onChange(deduction)}
                              aria-label={`Change the decision, ${deduction.reason}`}
                              className="focus-ring rounded text-xs text-link underline outline-none disabled:opacity-50"
                            >
                              Change
                            </button>
                          )}
                        </span>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })
            )}
            {data.deductions.length > 0 && (
              <TableRow data-total="true" className="hover:bg-transparent">
                <TableCell className="font-bold">Total deducted</TableCell>
                <TableCell className="whitespace-nowrap text-right font-bold tabular-nums">{formatRs(totalDeducted(data.deductions))}</TableCell>
                <TableCell />
                <TableCell />
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {rowError && (
        <p role="alert" className="mt-3 flex items-start gap-1.5 break-words text-xs text-critical-text">
          <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          {rowError.message} Nothing was changed.
        </p>
      )}
    </section>
  );
}
