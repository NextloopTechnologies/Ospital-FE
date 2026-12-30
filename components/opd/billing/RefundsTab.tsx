"use client";

import { useState } from "react";
import Cookies from "js-cookie";
import { toast } from "sonner";
import { LoadError } from "@/components/opd/appointments/AppointmentParts";
import { errorMessage } from "@/components/opd/appointments/useAppointments";
import DataTableHeader from "@/components/opd/common/DataTable/DataTableHeader";
import { REFUND_COLUMNS } from "@/components/opd/config/tableColumns";
import SectionCard from "@/components/opd/registration/SectionCard";
import { Button } from "@/components/ui/button";
import { StatusChip } from "@/components/ui/status-chip";
import { Table, TableBody, TableCell, TableRow } from "@/components/ui/table";
import { toDateKey } from "@/lib/appointments";
import { formatRs } from "@/lib/format";
import { REFUND_APPROVER_ROLES } from "@/mocks/billing";
import { billingService } from "@/services/billing";
import type { Refund } from "@/types/billing";
import { CardSkeleton, PLAIN_TABLE_CLASS } from "./BillingParts";

type Decision = "approved" | "rejected";

const VIEW_ONLY_COLUMNS = REFUND_COLUMNS.filter((column) => column.key !== "action");

export default function RefundsTab({ refunds, status, onRetry, onChanged }: {
  refunds: Refund[] | null;
  status: "loading" | "ready" | "error";
  onRetry: () => void;
  onChanged: () => void;
}) {
  const [running, setRunning] = useState<{ id: string; decision: Decision } | null>(null);
  const roles = Cookies.get("user_role")?.split(",") || [];
  const canApprove = REFUND_APPROVER_ROLES.some((role) => roles.includes(role));

  if (status === "error") return <LoadError message="The refunds could not be loaded." onRetry={onRetry} />;
  if (!refunds) return <CardSkeleton label="Loading the refunds" />;
  const waiting = refunds.filter((r) => r.status === "waiting");
  const decided = refunds.filter((r) => r.decidedOn === toDateKey(new Date()));
  const busy = running !== null || status === "loading";

  const decide = async ({ id, receiptId }: Refund, decision: Decision) => {
    setRunning({ id, decision });
    try {
      await billingService.decideRefund(id, decision);
      toast.success(`Refund of receipt ${receiptId} ${decision}.`);
      onChanged();
    } catch (e) {
      toast.error(errorMessage(e, "The refund could not be decided. Try again."));
    } finally {
      setRunning(null);
    }
  };

  return (
    <div className="space-y-4">
      <SectionCard id="refunds-waiting" title={`Waiting for approval (${waiting.length})`} busy={busy}>
        {waiting.length === 0 ? (
          <p className="text-sm text-muted-foreground">No refunds are waiting for approval.</p>
        ) : (
          <>
            <Table className={PLAIN_TABLE_CLASS}>
              <DataTableHeader columns={canApprove ? REFUND_COLUMNS : VIEW_ONLY_COLUMNS} />
              <TableBody>
                {waiting.map((refund) => (
                  <TableRow key={refund.id}>
                    <TableCell>{refund.receiptId}</TableCell>
                    <TableCell>{refund.patientName}</TableCell>
                    <TableCell className="text-right">{formatRs(refund.amount)}</TableCell>
                    <TableCell className="min-w-40 break-words whitespace-normal">{refund.reason}</TableCell>
                    <TableCell>{refund.askedBy}</TableCell>
                    {canApprove && (
                      <TableCell>
                        <div className="flex gap-2">
                          {(["approved", "rejected"] as const).map((decision) => (
                            <Button
                              key={decision}
                              size="sm"
                              variant={decision === "approved" ? "default" : "outline"}
                              onClick={() => decide(refund, decision)}
                              loading={running?.id === refund.id && running.decision === decision}
                              disabled={busy}
                              aria-label={`${decision === "approved" ? "Approve" : "Reject"} the refund of receipt ${refund.receiptId}`}
                            >
                              {decision === "approved" ? "Approve" : "Reject"}
                            </Button>
                          ))}
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <p className="mt-3 text-xs text-muted-foreground">
              Approving pays the money back in the original mode and removes it from the cash expected at closing if it was cash.
            </p>
          </>
        )}
      </SectionCard>
      <SectionCard id="refunds-decided" title="Decided today">
        {decided.length === 0 ? (
          <p className="text-sm text-muted-foreground">No refunds were decided today.</p>
        ) : (
          <ul className="space-y-2">
            {decided.map((refund) => (
              <li key={refund.id} className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm text-foreground">
                {refund.receiptId} · {refund.patientName} · {formatRs(refund.amount)}
                <StatusChip
                  showIcon={false}
                  tone={refund.status === "approved" ? "success" : "failed"}
                  label={refund.status === "approved" ? "Approved" : "Rejected"}
                />
              </li>
            ))}
          </ul>
        )}
      </SectionCard>
    </div>
  );
}
