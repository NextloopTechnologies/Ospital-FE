export interface TableColumn {
  /** Unique within the table. */
  key: string;
  label: string;
  className?: string;
  align?: "left" | "center" | "right";
  /** Shows the Auto badge after the label, for a column the system fills in. */
  auto?: boolean;
}
