import type { TableColumn } from "@/components/opd/common/DataTable/types";
import { FEE_VISITS, WEEKDAYS } from "@/mocks/opdConfig";

export const WEEK_COLUMNS: TableColumn[] = [
  { key: "session", label: "Session", className: "w-24 pr-1 pl-3 lg:pl-4" },
  ...WEEKDAYS.map(({ value, label }) => ({ key: String(value), label: label.slice(0, 3) })),
];

export const FEE_COLUMNS: TableColumn[] = [
  { key: "payer", label: "Payer", className: "pl-4" },
  ...FEE_VISITS.map(({ key, label }) => ({ key, label, align: "right" as const, className: "w-28 pr-4" })),
];
