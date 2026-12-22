"use client";

import { OutlinedInput } from "@/components/ui/outlined-field";
import { OutlinedSelect } from "@/components/ui/outlined-select";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { StatusChip } from "@/components/ui/status-chip";
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow, TableSkeletonRows } from "@/components/ui/table";
import { APPOINTMENT_STATUS_LABEL, APPOINTMENT_STATUS_TONE, BOOKED_CHIP_CLASS, bookedViaText, formatDayTitle, formatMobile, isSunday } from "@/lib/appointments";
import type { Appointment, AppointmentFilters, Doctor } from "@/types/appointments";
import { DayField } from "./AppointmentParts";

const ALL = "all";

const STATUS_OPTIONS: { value: AppointmentFilters["status"]; label: string }[] = [
  { value: ALL, label: "All" },
  { value: "booked", label: "Booked" },
  { value: "arrived", label: "Arrived" },
  { value: "completed", label: "Completed" },
  { value: "no-show", label: "No-show" },
  { value: "cancelled", label: "Cancelled" },
];

export const shownText = (count: number) => `${count} appointment${count === 1 ? "" : "s"} shown.`;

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
      <DayField id="filter-date" label="Date" value={filters.date} onChange={(date) => onChange({ date })} />
      <OutlinedSelect
        id="filter-doctor"
        label="Doctor"
        value={filters.doctorId || ALL}
        onChange={(value) => onChange({ doctorId: value === ALL ? "" : value })}
        options={[{ value: ALL, label: "All doctors" }, ...doctors.map((d) => ({ value: d.id, label: d.name }))]}
      />
      <OutlinedSelect
        id="filter-status"
        label="Status"
        value={filters.status}
        onChange={(value) => onChange({ status: value as AppointmentFilters["status"] })}
        options={STATUS_OPTIONS}
      />
      <OutlinedInput
        id="filter-patient"
        label="Patient"
        type="search"
        value={filters.patient}
        placeholder="Name or patient number"
        onChange={(event) => onChange({ patient: event.target.value })}
        className="sm:col-span-2 md:col-span-2 xl:col-span-1"
      />
      <Button variant="outline" onClick={onReset} disabled={!canReset} className="justify-self-start">
        Clear filters
      </Button>
    </Card>
  );
}

export default function AppointmentListView({
  date,
  rows,
  status,
  doctors,
  onRetry,
  onView,
  onMove,
  onCancel,
}: {
  /** The day the filters show, for the empty messages. */
  date: string;
  rows: Appointment[];
  status: "loading" | "ready" | "error";
  doctors: Doctor[];
  onRetry: () => void;
  /** Opens the doctor's day; only given for today, the one day the Day view shows. */
  onView?: (appointment: Appointment) => void;
  onMove: (appointment: Appointment) => void;
  onCancel: (appointment: Appointment) => void;
}) {
  const doctorOf = (id: string) => doctors.find((d) => d.id === id);
  const loading = status === "loading";
  // OPD has no sessions on Sunday, whatever the other filters say
  const sunday = isSunday(date);
  const shown = sunday ? [] : rows;

  if (status === "error") {
    return (
      <div role="alert" className="flex flex-col items-center gap-3 rounded-xl border border-critical bg-critical-bg p-8 text-center">
        <p className="text-sm font-semibold text-critical-text">The appointments could not be loaded.</p>
        <Button variant="outline" onClick={onRetry}>
          Try again
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="overflow-hidden rounded-xl border bg-card shadow-card" aria-busy={loading || undefined}>
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-16 pl-4">Slot</TableHead>
              <TableHead>Doctor</TableHead>
              <TableHead>Patient</TableHead>
              <TableHead>Booked via</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sunday ? (
              <TableEmpty colSpan={6}>No sessions on Sunday</TableEmpty>
            ) : loading && rows.length === 0 ? (
              <TableSkeletonRows columns={6} rows={8} />
            ) : rows.length === 0 ? (
              <TableEmpty colSpan={6}>No appointment matches these filters for {formatDayTitle(date)}</TableEmpty>
            ) : (
              shown.map((a) => {
                const doctor = doctorOf(a.doctorId);
                return (
                  <TableRow key={a.id}>
                    <TableCell className="pl-4 font-semibold">{a.time}</TableCell>
                    <TableCell className="whitespace-normal">
                      <span className="block font-semibold text-foreground">{doctor?.name ?? "—"}</span>
                      <span className="block text-xs text-muted-foreground">{doctor?.department}</span>
                    </TableCell>
                    <TableCell className="whitespace-normal">
                      <span className="block font-semibold text-foreground">{a.patient.name || "—"}</span>
                      <span className="block text-xs text-muted-foreground">
                        {a.patient.patientNumber ?? ["Not registered", a.patient.mobile && formatMobile(a.patient.mobile)].filter(Boolean).join(" · ")}
                      </span>
                    </TableCell>
                    <TableCell className="whitespace-normal">{bookedViaText(a)}</TableCell>
                    <TableCell>
                      <StatusChip
                        tone={APPOINTMENT_STATUS_TONE[a.status]}
                        label={APPOINTMENT_STATUS_LABEL[a.status]}
                        className={a.status === "booked" ? BOOKED_CHIP_CLASS : undefined}
                      />
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-2">
                        {onView && (
                          <Button size="sm" variant="outline" onClick={() => onView(a)} aria-label={`View ${doctor?.name ?? "the doctor"}'s day at ${a.time}`}>
                            View
                          </Button>
                        )}
                        {a.status === "booked" && (
                          <>
                            <Button size="sm" variant="outline" onClick={() => onMove(a)}>
                              Move
                            </Button>
                            <Button size="sm" variant="outline" onClick={() => onCancel(a)}>
                              Cancel
                            </Button>
                          </>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
      {(!loading || sunday) && <p className="text-xs text-muted-foreground">{shownText(shown.length)}</p>}
    </div>
  );
}
