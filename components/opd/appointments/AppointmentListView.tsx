"use client";

import { memo } from "react";
import DataTableHeader from "@/components/opd/common/DataTable/DataTableHeader";
import { APPOINTMENT_COLUMNS } from "@/components/opd/config/tableColumns";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableEmpty, TableRow, TableSkeletonRows } from "@/components/ui/table";
import { APPOINTMENT_STATUS_LABEL, APPOINTMENT_STATUS_TONE, bookedViaText, formatDayTitle, isSunday, patientIdLine } from "@/lib/appointments";
import type { Appointment, AppointmentFilters, Doctor } from "@/types/appointments";
import { AppointmentStatusChip, DayField, LABEL_CLASS, LoadError, RowActionButtons, SelectField, TwoLineText, optionsOf, type RowAction } from "./AppointmentParts";

const STATUS_OPTIONS: { value: AppointmentFilters["status"]; label: string }[] = [
  { value: "all", label: "All" },
  ...optionsOf(APPOINTMENT_STATUS_LABEL),
];

const shownText = (count: number) => `${count} appointment${count === 1 ? "" : "s"} shown.`;

export function ListFilters({
  filters,
  onChange,
  onReset,
  canReset,
  doctors,
}: {
  filters: AppointmentFilters;
  onChange: (next: Partial<AppointmentFilters>) => void;
  /** Back to today, all doctors, all statuses and no patient search. */
  onReset: () => void;
  canReset: boolean;
  doctors: Doctor[];
}) {
  return (
    <Card
      role="region"
      aria-label="Filters"
      className="grid items-end gap-3 p-4 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-[repeat(3,minmax(0,1fr))_minmax(0,1.6fr)_auto]"
    >
      <Field label="Date" id="filter-date" labelClassName={LABEL_CLASS} injectProps={false}>
        <DayField id="filter-date" value={filters.date} onChange={(date) => onChange({ date })} className="w-full" />
      </Field>
      <SelectField
        label="Doctor"
        id="filter-doctor"
        labelClassName={LABEL_CLASS}
        value={filters.doctorId}
        onChange={(doctorId) => onChange({ doctorId })}
        allLabel="All doctors"
        options={doctors.map((d) => ({ value: d.id, label: d.name }))}
      />
      <SelectField
        label="Status"
        id="filter-status"
        labelClassName={LABEL_CLASS}
        value={filters.status}
        onChange={(status) => onChange({ status })}
        options={STATUS_OPTIONS}
      />
      <Field label="Patient" id="filter-patient" labelClassName={LABEL_CLASS} className="sm:col-span-2 md:col-span-2 xl:col-span-1">
        <Input
          type="search"
          value={filters.patient}
          placeholder="Name or patient number"
          onChange={(event) => onChange({ patient: event.target.value })}
        />
      </Field>
      <Button variant="outline" onClick={onReset} disabled={!canReset} className="justify-self-start">
        Clear filters
      </Button>
    </Card>
  );
}

type RowActions = {
  /** Opens the doctor's day; only given for today, the one day the Day view shows. */
  onView?: (appointment: Appointment) => void;
  onMove: (appointment: Appointment) => void;
  onCancel: (appointment: Appointment) => void;
};

function AppointmentRow({
  appointment,
  doctor,
  onView,
  onMove,
  onCancel,
}: RowActions & { appointment: Appointment; doctor: Doctor | undefined }) {
  const { status, time, patient } = appointment;
  const actions: RowAction[] = [];
  if (onView) actions.push({ label: "View", onClick: () => onView(appointment), ariaLabel: `View ${doctor?.name ?? "the doctor"}'s day at ${time}` });
  if (status === "booked") {
    actions.push({ label: "Move", onClick: () => onMove(appointment) }, { label: "Cancel", onClick: () => onCancel(appointment) });
  }
  return (
    <TableRow>
      <TableCell className="pl-4 font-semibold">{time}</TableCell>
      <TableCell className="whitespace-normal">
        <TwoLineText title={doctor?.name ?? "—"} detail={doctor?.department} />
      </TableCell>
      <TableCell className="whitespace-normal">
        <TwoLineText title={patient.name || "—"} detail={patientIdLine(appointment)} />
      </TableCell>
      <TableCell className="whitespace-normal">{bookedViaText(appointment)}</TableCell>
      <TableCell>
        <AppointmentStatusChip status={status} tone={APPOINTMENT_STATUS_TONE[status]} label={APPOINTMENT_STATUS_LABEL[status]} />
      </TableCell>
      <TableCell>
        <RowActionButtons actions={actions} />
      </TableCell>
    </TableRow>
  );
}

type AppointmentTableBodyProps = RowActions & {
  /** The day the filters show, for the empty messages. */
  date: string;
  rows: Appointment[];
  doctors: Doctor[];
  loading: boolean;
  sunday: boolean;
};

function AppointmentTableBody({ date, rows, doctors, loading, sunday, ...actions }: AppointmentTableBodyProps) {
  if (sunday) return <TableEmpty colSpan={APPOINTMENT_COLUMNS.length}>No sessions on Sunday</TableEmpty>;
  if (rows.length === 0) {
    return loading ? (
      <TableSkeletonRows columns={APPOINTMENT_COLUMNS.length} rows={8} />
    ) : (
      <TableEmpty colSpan={APPOINTMENT_COLUMNS.length}>No appointment matches these filters for {formatDayTitle(date)}</TableEmpty>
    );
  }
  return rows.map((appointment) => (
    <AppointmentRow
      key={appointment.id}
      appointment={appointment}
      doctor={doctors.find((d) => d.id === appointment.doctorId)}
      {...actions}
    />
  ));
}

type AppointmentListViewProps = Omit<AppointmentTableBodyProps, "loading" | "sunday"> & {
  status: "loading" | "ready" | "error";
  onRetry: () => void;
};

function AppointmentListView({ status, onRetry, ...body }: AppointmentListViewProps) {
  if (status === "error") return <LoadError message="The appointments could not be loaded." onRetry={onRetry} />;

  const loading = status === "loading";
  // OPD has no sessions on Sunday, whatever the other filters say
  const sunday = isSunday(body.date);

  return (
    <div className="space-y-3">
      <div className="overflow-hidden rounded-xl border bg-card shadow-card" aria-busy={loading || undefined}>
        <Table>
          <DataTableHeader columns={APPOINTMENT_COLUMNS} />
          <TableBody>
            <AppointmentTableBody {...body} loading={loading} sunday={sunday} />
          </TableBody>
        </Table>
      </div>
      {(!loading || sunday) && <p className="text-xs text-muted-foreground">{shownText(sunday ? 0 : body.rows.length)}</p>}
    </div>
  );
}

export default memo(AppointmentListView);
