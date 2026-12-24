import type { TableColumn } from "@/components/opd/common/DataTable/types";

export const APPOINTMENT_COLUMNS: TableColumn[] = [
  { key: "slot", label: "Slot", className: "w-16 pl-4" },
  { key: "doctor", label: "Doctor" },
  { key: "patient", label: "Patient" },
  { key: "bookedVia", label: "Booked via" },
  { key: "status", label: "Status" },
  { key: "action", label: "Action" },
];

export const DAY_SLOT_COLUMNS: TableColumn[] = [
  { key: "slot", label: "Slot", className: "w-28 pl-4" },
  { key: "patient", label: "Patient" },
  { key: "bookedVia", label: "Booked via" },
  { key: "reminder", label: "Reminder", auto: true },
  { key: "status", label: "Status" },
  { key: "action", label: "Action" },
];
