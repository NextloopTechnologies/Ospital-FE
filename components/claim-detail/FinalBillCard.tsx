import { StatusChip } from "@/components/ui/status-chip";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { billDifference, billExceedsApproved, billTotal } from "@/lib/discharge";
import { formatRs } from "@/lib/format";
import type { FinalBill } from "@/types/claimDischarge";

/** The bill by head. The total and the difference are worked out from the heads and the approved amount. */
export default function FinalBillCard({ bill }: { bill: FinalBill }) {
  const total = billTotal(bill);
  return (
    <section aria-labelledby="final-bill-heading" className="rounded-xl border bg-card p-4 shadow-card md:p-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <h2 id="final-bill-heading" className="text-base font-semibold text-foreground">
          Final bill by head
        </h2>
        {billExceedsApproved(bill) && (
          <StatusChip tone="warning" showIcon={false} className="self-start whitespace-normal rounded-full px-3" label={`Above approved amount by ${formatRs(billDifference(bill))}`} />
        )}
      </div>

      <div className="mt-3">
        <Table>
          <TableHeader className="bg-transparent text-muted-foreground">
            <TableRow className="hover:bg-transparent">
              <TableHead>Head</TableHead>
              <TableHead className="text-right">Billed</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {bill.heads.map((head) => (
              <TableRow key={head.key}>
                <TableCell className="whitespace-normal break-words">
                  {head.label}
                  {head.detail && <span> ({head.detail})</span>}
                </TableCell>
                <TableCell className="whitespace-nowrap text-right tabular-nums">{formatRs(head.amount)}</TableCell>
              </TableRow>
            ))}
            <TableRow data-total="true" className="hover:bg-transparent">
              <TableCell className="font-bold">Total</TableCell>
              <TableCell className="whitespace-nowrap text-right font-bold tabular-nums">{formatRs(total)}</TableCell>
            </TableRow>
            <TableRow data-slot="approved-row" className="hover:bg-transparent">
              <TableCell>Approved by insurer</TableCell>
              <TableCell className="whitespace-nowrap text-right tabular-nums">{formatRs(bill.approvedAmount)}</TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </div>
    </section>
  );
}
