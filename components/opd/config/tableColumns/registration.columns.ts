import type { TableColumn } from "@/components/opd/common/DataTable/types";

export const EMERGENCY_RECORD_COLUMNS: TableColumn[] = [
  { key: "number", label: "Emergency no.", className: "pl-4" },
  { key: "patient", label: "Patient" },
  { key: "mobile", label: "Mobile" },
  { key: "arrived", label: "Arrived" },
  { key: "missing", label: "Still needed" },
];
