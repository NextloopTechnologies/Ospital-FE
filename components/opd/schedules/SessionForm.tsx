"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ActionDialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { InfoNote, LABEL_CLASS, SelectField } from "@/components/opd/appointments/AppointmentParts";
import type { FieldErrors } from "@/lib/appointments";
import { periodOf, sessionImpact, toNumber, toTime, validateSession, weekdayName, type SessionField } from "@/lib/schedule";
import { NEW_SESSION, ONLINE_OPTIONS, SESSION_FIELDS } from "@/mocks/opdConfig";
import type { DoctorSchedule } from "@/types/schedule";
import { SchedulePanel } from "./SchedulePanel";
import { sessionIn, type WeekCell } from "./WeekTable";
import { useScheduleChange } from "./useSchedule";


/** Edits the session chosen in the weekly pattern, or adds one to an empty cell. Give it a key per cell. */
export default function SessionForm({ schedule, cell, onSaved }: {
  schedule: DoctorSchedule;
  cell: WeekCell;
  /** Gets the cell the session is in now, as a new start time can move it to another row. */
  onSaved: (message: string, cell: WeekCell) => void;
}) {
  const session = sessionIn(schedule, cell);
  const name = `${weekdayName(cell.weekday)} ${cell.period} session`;
  const [values, setValues] = useState<Record<SessionField, string>>({
    start: session?.start ?? "",
    end: session?.end ?? "",
    room: session?.room ?? "",
    slotMinutes: String(session?.slotMinutes ?? NEW_SESSION.slotMinutes),
    maxBookings: session ? String(session.maxBookings) : "",
    walkInSlots: String(session?.walkInSlots ?? NEW_SESSION.walkInSlots),
    followUpDays: String(session?.followUpDays ?? NEW_SESSION.followUpDays),
  });
  const [online, setOnline] = useState(session && !session.onlineBooking ? "closed" : "open");
  const [errors, setErrors] = useState<FieldErrors<SessionField>>({});
  const [removing, setRemoving] = useState(false);
  const start = toTime(values.start);
  const change = useScheduleChange(schedule.doctorId, (message) => onSaved(message, { ...cell, period: start ? periodOf(start) : cell.period }));

  const set = (key: SessionField, value: string) => {
    setValues((v) => ({ ...v, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
    change.reset();
  };

  const save = () => {
    const next = {
      id: session?.id ?? "",
      weekday: cell.weekday,
      start,
      end: toTime(values.end),
      room: values.room.trim(),
      slotMinutes: toNumber(values.slotMinutes),
      maxBookings: toNumber(values.maxBookings),
      walkInSlots: toNumber(values.walkInSlots),
      followUpDays: toNumber(values.followUpDays),
      onlineBooking: online === "open",
    };
    const found = validateSession(next, schedule);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    const message = `${weekdayName(cell.weekday)} ${periodOf(start)} session saved.`;
    void change.save({ list: "sessions", save: next }, message, (bookings) => (session ? sessionImpact(session, next, bookings) : []));
  };

  const input = ({ key, label, numeric, placeholder }: (typeof SESSION_FIELDS)[number]) => (
    <Field key={key} label={label} id={`session-${key}`} labelClassName={LABEL_CLASS} error={errors[key]}>
      <Input
        value={values[key]}
        onChange={(e) => set(key, e.target.value)}
        inputMode={numeric ? "numeric" : undefined}
        placeholder={placeholder}
        autoComplete="off"
      />
    </Field>
  );
  const note = schedule.dayNotes[cell.weekday];

  return (
    <SchedulePanel id="session-title" title={session ? name : `Add a ${name}`}>
      {note && (
        <InfoNote>
          {weekdayName(cell.weekday)} is marked “{note}”. Saving a session makes it a working day.
        </InfoNote>
      )}
      <div className="grid grid-cols-2 items-start gap-x-2 gap-y-3 whitespace-nowrap @md:grid-cols-3 @2xl:grid-cols-6 [&_[role=alert]]:whitespace-normal">{SESSION_FIELDS.map(input)}</div>
      <div className="grid items-start gap-3 @md:grid-cols-[1fr_2fr]">
        {input({ key: "followUpDays", label: "Follow-up window (days)", numeric: true })}
        <SelectField
          label="Online booking"
          id="session-online"
          labelClassName={LABEL_CLASS}
          value={online}
          onChange={(value) => {
            setOnline(value);
            change.reset();
          }}
          options={ONLINE_OPTIONS}
        />
      </div>
      {change.notice}
      <div className="flex flex-wrap gap-2">
        <Button onClick={save} loading={change.saving} disabled={change.blocked}>
          Save session
        </Button>
        {session && (
          <Button variant="outline" onClick={() => setRemoving(true)} disabled={change.saving || change.blocked}>
            Remove session
          </Button>
        )}
      </div>
      {removing && session && (
        <ActionDialog
          open
          onClose={() => setRemoving(false)}
          size="sm"
          title={`Remove the ${name}?`}
          description={`${session.start}–${session.end} will no longer be open for booking on any ${weekdayName(cell.weekday)}.`}
          secondaryAction={{ label: "Back", onClick: () => setRemoving(false) }}
          primaryAction={{
            label: "Remove",
            variant: "destructive",
            onClick: async () => {
              await change.save({ list: "sessions", removeId: session.id }, `${name} removed.`);
              setRemoving(false);
            },
          }}
        />
      )}
    </SchedulePanel>
  );
}
