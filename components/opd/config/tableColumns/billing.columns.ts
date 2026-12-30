import type { TableColumn } from "@/components/opd/common/DataTable/types";

const LINE: TableColumn = { key: "line", label: "Line" };
const AMOUNT: TableColumn = { key: "amount", label: "Amount", align: "right" };

export const CHECKED_IN_BILL_COLUMNS: TableColumn[] = [LINE, AMOUNT];

export const BILL_COLUMNS: TableColumn[] = [LINE, { key: "source", label: "Source" }, AMOUNT];

export const REFUND_COLUMNS: TableColumn[] = [
  { key: "receipt", label: "Receipt" },
  { key: "patient", label: "Patient" },
  AMOUNT,
  { key: "reason", label: "Reason" },
  { key: "askedBy", label: "Asked by" },
  { key: "action", label: "Action" },
];
