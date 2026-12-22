"use client";

import { useState } from "react";
import { ActionDialog } from "@/components/ui/dialog";
import { OutlinedTextarea } from "@/components/ui/outlined-field";
import { OutlinedSelect } from "@/components/ui/outlined-select";
import { CANCEL_REASONS, MOVE_REASONS, bookableTimes } from "@/lib/appointments";
import { appointmentsService } from "@/services/appointments";
import type { Appointment } from "@/types/appointments";
import { FORM_DIALOG, InfoNote } from "./AppointmentParts";
import { useDaySchedule } from "./useAppointments";

const MOVE_NOTE = "The old slot is freed and the patient is told the new time.";
const CANCEL_NOTE = "The slot is freed. If someone is on the wait list it can be offered to them.";

const toOptions = (values: string[]) => values.map((value) => ({ value, label: value }));

/**
 * Moves or cancels a booking. Both always need a reason; the dialog itself is the confirmation step, so nothing
 * changes until its main button is pressed.
 */
export default function ReasonDialog({
  mode,
  appointment,
  doctorName,
  version,
  onClose,
  onDone,
}: {
  mode: "move" | "cancel";
  appointment: Appointment;
  doctorName: string;
  version: number;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const [reason, setReason] = useState("");
  const [newTime, setNewTime] = useState("");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<{ reason?: string; newTime?: string }>({});

  const isMove = mode === "move";
  const schedule = useDaySchedule(isMove ? appointment.doctorId : null, appointment.date, version);
  const openTimes = bookableTimes(schedule.data?.slots ?? []).filter((t) => t !== appointment.time);

  const submit = async () => {
    const next: typeof errors = {};
    if (!reason) next.reason = `Choose a reason for ${isMove ? "moving" : "cancelling"} the booking.`;
    if (isMove && !newTime) next.newTime = "Choose an open slot.";
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    const updated = isMove
      ? await appointmentsService.move(appointment.id, newTime, reason, note.trim())
      : await appointmentsService.cancel(appointment.id, reason, note.trim());
    onDone(
      isMove
        ? `${appointment.patient.name} moved from ${appointment.time} to ${updated.time}.`
        : `The ${appointment.time} booking for ${appointment.patient.name} was cancelled.`,
    );
  };

  return (
    <ActionDialog
      open
      onClose={onClose}
      {...FORM_DIALOG}
      title={`${isMove ? "Move" : "Cancel"} the ${appointment.time} booking`}
      description={`${appointment.patient.name} · ${doctorName}. A reason is required.`}
      errorFallback={`The booking could not be ${isMove ? "moved" : "cancelled"}. Try again.`}
      secondaryAction={{ label: "Back", onClick: onClose }}
      primaryAction={{ label: isMove ? "Move booking" : "Cancel booking", variant: isMove ? "default" : "destructive", onClick: submit }}
    >
      <div className={isMove ? "grid gap-3 sm:grid-cols-2" : "grid gap-3"}>
        <OutlinedSelect
          id="reason"
          label="Reason"
          required
          error={errors.reason}
          value={reason}
          onChange={(value) => {
            setReason(value);
            setErrors((e) => ({ ...e, reason: undefined }));
          }}
          options={toOptions(isMove ? MOVE_REASONS : CANCEL_REASONS)}
          placeholder="Choose a reason"
        />
        {isMove && (
          <OutlinedSelect
            id="new-slot"
            label="New slot"
            required
            error={errors.newTime}
            value={newTime}
            onChange={(value) => {
              setNewTime(value);
              setErrors((e) => ({ ...e, newTime: undefined }));
            }}
            options={toOptions(openTimes)}
            placeholder={
              schedule.status === "loading" ? "Loading open slots…" : openTimes.length ? "Choose an open slot" : "No open slots left"
            }
          />
        )}
      </div>
      <OutlinedTextarea id="reason-note" label="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} />
      <InfoNote>{isMove ? MOVE_NOTE : CANCEL_NOTE}</InfoNote>
    </ActionDialog>
  );
}
