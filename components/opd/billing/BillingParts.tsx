import { AutoBadge, optionsOf } from "@/components/opd/appointments/AppointmentParts";
import DataTableHeader from "@/components/opd/common/DataTable/DataTableHeader";
import { BILL_COLUMNS, CHECKED_IN_BILL_COLUMNS } from "@/components/opd/config/tableColumns";
import { StatusChip } from "@/components/ui/status-chip";
import { Table, TableBody, TableCell, TableRow } from "@/components/ui/table";
import { amountDue, billStatus, signedRs } from "@/lib/billing";
import { formatRs } from "@/lib/format";
import { PAYMENT_MODE_LABEL } from "@/mocks/billing";
import type { Bill } from "@/types/billing";

export const PLAIN_TABLE_CLASS = "[&_thead]:bg-transparent [&_thead]:text-muted-foreground";

export const PAYMENT_MODES = optionsOf(PAYMENT_MODE_LABEL);

export const SuccessNote = ({ children }: { children: React.ReactNode }) => (
  <p role="status" className="rounded-lg border border-success bg-success-bg px-3 py-2 text-sm text-success-text">
    {children}
  </p>
);

export const CardSkeleton = ({ label }: { label: string }) => (
  <div role="status" aria-label={label} className="h-56 animate-pulse rounded-xl bg-muted" />
);

export const BillStatusChip = ({ bill }: { bill: Bill }) => <StatusChip showIcon={false} {...billStatus(bill)} />;

export function BillLinesTable({ bill, detailed = false }: { bill: Bill; detailed?: boolean }) {
  return (
    <Table className={PLAIN_TABLE_CLASS}>
      <DataTableHeader columns={detailed ? BILL_COLUMNS : CHECKED_IN_BILL_COLUMNS} />
      <TableBody>
        {bill.lines
          .filter((line) => detailed || line.source !== "Payment")
          .map((line) => (
            <TableRow key={line.id}>
              <TableCell className="whitespace-normal">{line.label}</TableCell>
              {detailed && (
                <TableCell className="whitespace-normal">
                  <span className="inline-flex flex-wrap items-center gap-1.5">
                    {line.auto && <AutoBadge />}
                    {line.source}
                  </span>
                </TableCell>
              )}
              <TableCell className="text-right">{signedRs(line.amount)}</TableCell>
            </TableRow>
          ))}
        {detailed && (
          <TableRow className="font-semibold">
            <TableCell colSpan={2}>Amount due</TableCell>
            <TableCell className="text-right">{formatRs(amountDue(bill))}</TableCell>
          </TableRow>
        )}
      </TableBody>
    </Table>
  );
}
