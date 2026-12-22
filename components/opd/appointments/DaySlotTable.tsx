"use client";

import { Button } from "@/components/ui/button";
import { StatusChip } from "@/components/ui/status-chip";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableSkeletonRows } from "@/components/ui/table";
import { BOOKED_CHIP_CLASS, BOOKED_VIA_LABEL, REMINDER_LABEL, SLOT_STATUS_LABEL, patientSubline, slotRange, slotTone } from "@/lib/appointments";
import type { Appointment, DoctorSession, Slot } from "@/types/appointments";
import { AutoBadge, InfoNote } from "./AppointmentParts";

export type SlotActions = {
  onBook: (time: string) => void;
  onWalkIn: (time: string) => void;
  onCheckIn: (appointment: Appointment) => void;
  onUpdate: (appointment: Appointment) => void;
  onMove: (appointment: Appointment) => void;
  onCancel: (appointment: Appointment) => void;
  onOffer: (time: string) => void;
};

/** What the Patient cell says for each kind of slot. */
export function slotPatient(slot: Slot): { title: string; detail: string } {
  if (slot.appointment) return { title: slot.appointment.patient.name, detail: patientSubline(slot.appointment) };
  if (slot.status === "blocked") return { title: "Blocked by doctor", detail: slot.blockReason ?? "" };
  if (slot.keptForWalkIns) return { title: "Kept for walk-ins", detail: "Walk-in share" };
  if (slot.freedBy) {
    const how = slot.freedBy.cancelledBy === "reply" ? "cancelled by reply" : "cancelled at desk";
    return { title: "Open", detail: `${slot.freedBy.patient.name} ${how}` };
  }
  return { title: "Open", detail: "Free for booking" };
}

function SlotActionButtons({ slot, actions, canOffer }: { slot: Slot; actions: SlotActions; canOffer: boolean }) {
  const a = slot.appointment;
  if (slot.status === "arrived") {
    return (
      <Button size="sm" variant="outline" disabled title="The OPD Queue screen is not available yet">
        Queue
      </Button>
    );
  }
  if (slot.status === "booked" && a) {
    return (
      <>
        {a.patient.patientId ? (
          // check-in waits for the Check-in and Bill screen (fee, token and receipt in one step)
          <Button size="sm" variant="outline" disabled title="Check-in is not available yet">
            Check in
          </Button>
        ) : (
          <Button size="sm" variant="outline" onClick={() => actions.onUpdate(a)} title="Complete the registration">
            Update
          </Button>
        )}
        <Button size="sm" variant="outline" onClick={() => actions.onMove(a)}>
          Move
        </Button>
        <Button size="sm" variant="outline" onClick={() => actions.onCancel(a)}>
          Cancel
        </Button>
      </>
    );
  }
  if (slot.status === "blocked") {
    return (
      <Button size="sm" variant="outline" disabled title="Blocks are changed in the doctor's schedule">
        Schedule
      </Button>
    );
  }
  if (slot.keptForWalkIns) {
    return (
      <Button size="sm" variant="outline" onClick={() => actions.onWalkIn(slot.time)}>
        Walk-in
      </Button>
    );
  }
  return (
    <>
      {slot.freedBy && canOffer && (
        <Button size="sm" variant="outline" onClick={() => actions.onOffer(slot.time)}>
          Offer to wait list
        </Button>
      )}
      <Button size="sm" variant="outline" onClick={() => actions.onWalkIn(slot.time)}>
        Walk-in
      </Button>
    </>
  );
}

/**
 * The selected doctor's day, one row per slot. A doctor on leave gets one row saying so, and a session moved on the
 * day gets a banner above the table.
 */
export default function DaySlotTable({
  session,
  slots,
  loading,
  actions,
  canOffer,
}: {
  /** The selected doctor's session; null when they are on leave, undefined until a doctor is chosen. */
  session: DoctorSession | null | undefined;
  slots: Slot[];
  loading: boolean;
  actions: SlotActions;
  /** Someone on the wait list can be offered a freed slot. */
  canOffer: boolean;
}) {
  const moved = session?.moved;
  return (
    <div className="flex flex-col gap-3">
      {session && moved && (
        <InfoNote tone="warning">
          Session moved: {moved.reason.toLowerCase()}. Today it runs {session.start}–{session.end} instead of {moved.fromStart}–
          {moved.fromEnd}, and booked patients were told the new times.
        </InfoNote>
      )}
      <div className="overflow-hidden rounded-xl border bg-card shadow-card" aria-busy={loading || undefined}>
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-28 pl-4">Slot</TableHead>
              <TableHead>Patient</TableHead>
              <TableHead>Booked via</TableHead>
              <TableHead>
                <span className="inline-flex items-center gap-1.5">
                  Reminder <AutoBadge inverted />
                </span>
              </TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {session === null ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={6} className="py-8 text-center font-semibold text-warning-text">
                  Leave: all slots hidden from booking
                </TableCell>
              </TableRow>
            ) : loading && slots.length === 0 ? (
              <TableSkeletonRows columns={6} rows={8} />
            ) : (
              slots.map((slot) => {
                const patient = slotPatient(slot);
                return (
                  <TableRow key={slot.time}>
                    <TableCell className="pl-4 font-semibold whitespace-nowrap">{session ? slotRange(slot.time, session.slotMinutes) : slot.time}</TableCell>
                    <TableCell className="min-w-40 whitespace-normal">
                      <span className="block font-semibold text-foreground">{patient.title}</span>
                      <span className="block text-xs text-muted-foreground">{patient.detail}</span>
                    </TableCell>
                    <TableCell className="whitespace-normal">{slot.appointment ? BOOKED_VIA_LABEL[slot.appointment.bookedVia] : "—"}</TableCell>
                    <TableCell className="whitespace-normal text-muted-foreground">{slot.appointment ? REMINDER_LABEL[slot.appointment.reminder] : "—"}</TableCell>
                    <TableCell>
                      <StatusChip
                          tone={slotTone(slot)}
                          label={SLOT_STATUS_LABEL[slot.status]}
                          className={slot.status === "booked" ? BOOKED_CHIP_CLASS : undefined}
                        />
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-2">
                        <SlotActionButtons slot={slot} actions={actions} canOffer={canOffer} />
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
