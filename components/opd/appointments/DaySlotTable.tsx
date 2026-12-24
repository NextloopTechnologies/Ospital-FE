"use client";

import { memo } from "react";
import DataTableHeader from "@/components/opd/common/DataTable/DataTableHeader";
import { DAY_SLOT_COLUMNS } from "@/components/opd/config/tableColumns";
import { Table, TableBody, TableCell, TableRow, TableSkeletonRows } from "@/components/ui/table";
import { patientSubline, slotRange, slotTone } from "@/lib/appointments";
import { BOOKED_VIA_LABEL, REMINDER_LABEL, SLOT_STATUS_LABEL } from "@/mocks/opdConfig";
import type { Appointment, Doctor, Slot } from "@/types/appointments";
import { AppointmentStatusChip, InfoNote, RowActionButtons, TwoLineText, type RowAction } from "./AppointmentParts";

export type SlotActions = {
  onBook: (time: string) => void;
  onWalkIn: (time: string) => void;
  onCheckIn: (appointment: Appointment) => void;
  onUpdate: (appointment: Appointment) => void;
  onMove: (appointment: Appointment) => void;
  onCancel: (appointment: Appointment) => void;
  onOffer: (time: string) => void;
  /** Opens the doctor's schedule, where blocked time is changed. */
  onSchedule: () => void;
};

function slotPatient(slot: Slot): { title: string; detail: string } {
  if (slot.appointment) return { title: slot.appointment.patient.name, detail: patientSubline(slot.appointment) };
  if (slot.status === "blocked") return { title: "Blocked by doctor", detail: slot.blockReason ?? "" };
  if (slot.full) return { title: "Session full", detail: "Maximum bookings reached" };
  if (slot.keptForWalkIns) return { title: "Kept for walk-ins", detail: "Walk-in share" };
  if (slot.freedBy) {
    const how = slot.freedBy.cancelledBy === "reply" ? "cancelled by reply" : "cancelled at desk";
    return { title: slot.offeredTo ? `Offered to ${slot.offeredTo}` : "Open", detail: `${slot.freedBy.patient.name} ${how}` };
  }
  return { title: "Open", detail: "Free for booking" };
}

function slotActions(slot: Slot, actions: SlotActions): RowAction[] {
  const { status, time, appointment, freedBy, keptForWalkIns } = slot;
  if (status === "arrived") return [{ label: "Queue", title: "The OPD Queue screen is not available yet" }];
  if (status === "offered") return [{ label: "Offer to wait list", title: `Already offered to ${slot.offeredTo}` }];
  if (status === "blocked") return [{ label: "Schedule", title: "Change blocked time in the doctor's schedule", onClick: actions.onSchedule }];
  if (status === "booked" && appointment) {
    return [
      appointment.patient.patientId
        ? // check-in waits for the Check-in and Bill screen (fee, token and receipt in one step)
          { label: "Check in", title: "Check-in is not available yet" }
        : { label: "Update", title: "Complete the registration", onClick: () => actions.onUpdate(appointment) },
      { label: "Move", onClick: () => actions.onMove(appointment) },
      { label: "Cancel", onClick: () => actions.onCancel(appointment) },
    ];
  }
  if (slot.full) return [{ label: "Walk-in", title: "This session has reached its maximum bookings" }];
  const walkIn: RowAction = { label: "Walk-in", onClick: () => actions.onWalkIn(time) };
  return freedBy && !keptForWalkIns ? [{ label: "Offer to wait list", onClick: () => actions.onOffer(time) }, walkIn] : [walkIn];
}

type DaySlotTableProps = {
  doctor: Doctor | null;
  slots: Slot[];
  loading: boolean;
  actions: SlotActions;
};

function DaySlotRows({ doctor, slots, loading, actions }: DaySlotTableProps) {
  if (doctor?.sessions.length === 0) {
    return (
      <TableRow className="hover:bg-transparent">
        <TableCell colSpan={DAY_SLOT_COLUMNS.length} className="py-8 text-center font-semibold text-warning-text">
          {doctor.onLeave ? "Leave: all slots hidden from booking" : "No OPD session on this day"}
        </TableCell>
      </TableRow>
    );
  }
  if (loading && slots.length === 0) return <TableSkeletonRows columns={DAY_SLOT_COLUMNS.length} rows={8} />;
  return slots.map((slot) => (
    <TableRow key={slot.time}>
      <TableCell className="pl-4 font-semibold whitespace-nowrap">{slotRange(slot.time, slot.minutes)}</TableCell>
      <TableCell className="min-w-40 whitespace-normal">
        <TwoLineText {...slotPatient(slot)} />
      </TableCell>
      <TableCell className="whitespace-normal">{slot.appointment ? BOOKED_VIA_LABEL[slot.appointment.bookedVia] : "—"}</TableCell>
      <TableCell className="whitespace-normal text-muted-foreground">{slot.appointment ? REMINDER_LABEL[slot.appointment.reminder] : "—"}</TableCell>
      <TableCell>
        <AppointmentStatusChip status={slot.status} tone={slotTone(slot)} label={SLOT_STATUS_LABEL[slot.status]} />
      </TableCell>
      <TableCell>
        <RowActionButtons actions={slotActions(slot, actions)} />
      </TableCell>
    </TableRow>
  ));
}

/** The selected doctor's day, one row per slot. */
function DaySlotTable(props: DaySlotTableProps) {
  const { doctor, slots, loading } = props;
  return (
    <div className="flex flex-col gap-3">
      {doctor?.sessions.map(
        ({ id, start, end, moved }) =>
          moved && (
            <InfoNote key={id} tone="warning">
              Session moved: {moved.reason.toLowerCase()}. Today it runs {start}–{end} instead of {moved.fromStart}–{moved.fromEnd}
              {slots.some((s) => s.sessionId === id && s.appointment?.delayNotice) && ", and booked patients were told the new times"}.
            </InfoNote>
          ),
      )}
      <div className="overflow-hidden rounded-xl border bg-card shadow-card" aria-busy={loading || undefined}>
        <Table>
          <DataTableHeader columns={DAY_SLOT_COLUMNS} />
          <TableBody>
            <DaySlotRows {...props} />
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

export default memo(DaySlotTable);
