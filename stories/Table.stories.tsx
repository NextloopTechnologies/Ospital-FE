import { useState } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableEmpty,
  TableHead,
  TableHeader,
  TableRow,
  TableSkeletonRows,
  TableSortHead,
} from "@/components/ui/table";
import { StatusChip } from "@/components/ui/status-chip";
import { formatRupees } from "@/lib/hospitalSelection";
import { SAMPLE_CLAIM_ROWS } from "@/mocks/designSystem";
import type { Meta, StoryObj } from "./types";

const meta: Meta = {
  title: "Data/Table",
  component: Table,
  description: "Teal header, hover and selected row tint. Wrap in a bordered, scrollable card on small screens.",
};
export default meta;

const Frame = ({ children }: { children: React.ReactNode }) => (
  <div className="overflow-x-auto rounded-xl border bg-card">{children}</div>
);

export const Default: StoryObj = {
  render: () => {
    const [selected, setSelected] = useState("CLM-20482");
    return (
      <Frame>
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-primary">
              <TableHead>Claim</TableHead>
              <TableHead>Patient</TableHead>
              <TableHead>Payer</TableHead>
              <TableHead>Amount</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {SAMPLE_CLAIM_ROWS.map((row) => (
              <TableRow key={row.ref} data-state={row.ref === selected ? "selected" : undefined} onClick={() => setSelected(row.ref)}>
                <TableCell>{row.ref}</TableCell>
                <TableCell>{row.patient}</TableCell>
                <TableCell>{row.payer}</TableCell>
                <TableCell>{formatRupees(row.amount)}</TableCell>
                <TableCell>
                  <StatusChip tone={row.status} label={row.label} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Frame>
    );
  },
  note: "Click a row to select it. The table scrolls sideways inside its card at tablet width.",
};

export const Sortable: StoryObj = {
  render: () => {
    const [dir, setDir] = useState<"asc" | "desc">("asc");
    const rows = [...SAMPLE_CLAIM_ROWS].sort((a, b) => (dir === "asc" ? a.amount - b.amount : b.amount - a.amount));
    return (
      <Frame>
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-primary">
              <TableHead>Patient</TableHead>
              <TableSortHead direction={dir} onSort={() => setDir(dir === "asc" ? "desc" : "asc")}>
                Amount
              </TableSortHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.ref}>
                <TableCell>{row.patient}</TableCell>
                <TableCell>{formatRupees(row.amount)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Frame>
    );
  },
};

export const Loading: StoryObj = {
  render: () => (
    <Frame>
      <Table aria-busy="true">
        <TableHeader>
          <TableRow className="hover:bg-primary">
            <TableHead>Patient</TableHead>
            <TableHead>Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableSkeletonRows columns={2} rows={3} />
        </TableBody>
      </Table>
    </Frame>
  ),
};

export const Empty: StoryObj = {
  render: () => (
    <Frame>
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-primary">
            <TableHead>Patient</TableHead>
            <TableHead>Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableEmpty colSpan={2}>No claims match these filters</TableEmpty>
        </TableBody>
      </Table>
    </Frame>
  ),
};
