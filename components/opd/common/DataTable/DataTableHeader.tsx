import { AutoBadge } from "@/components/opd/appointments/AppointmentParts";
import { TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import type { TableColumn } from "./types";

const ALIGN_CLASS = { left: "text-left", center: "text-center", right: "text-right" } as const;

/** The header row of an OPD table, one cell per column. */
export default function DataTableHeader({ columns }: { columns: readonly TableColumn[] }) {
  return (
    <TableHeader>
      <TableRow className="hover:bg-transparent">
        {columns.map(({ key, label, className, align, auto }) => (
          <TableHead key={key} className={cn(align && ALIGN_CLASS[align], className)}>
            {auto ? (
              <span className="inline-flex items-center gap-1.5">
                {label} <AutoBadge inverted />
              </span>
            ) : (
              label
            )}
          </TableHead>
        ))}
      </TableRow>
    </TableHeader>
  );
}
