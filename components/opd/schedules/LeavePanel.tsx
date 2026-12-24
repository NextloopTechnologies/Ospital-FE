"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { DayField, LABEL_CLASS, LoadError } from "@/components/opd/appointments/AppointmentParts";
import { useLoad } from "@/components/opd/appointments/useAppointments";
import { formatDateShort, type FieldErrors } from "@/lib/appointments";
import { formatLeave, validateLeave } from "@/lib/schedule";
import { scheduleService } from "@/services/schedule";
import type { DoctorSchedule, Leave, ScheduleChange } from "@/types/schedule";
import { PanelList, SchedulePanel } from "./SchedulePanel";
import { AffectedBookings, useScheduleChange } from "./useSchedule";

const EMPTY: Leave = { id: "", from: "", to: "" };

export default function LeavePanel({ schedule, today, version, onSaved }: { schedule: DoctorSchedule; today: string; version: number; onSaved: (message: string) => void }) {
  const [leave, setLeave] = useState(EMPTY);
  const [tried, setTried] = useState(false);
  const change = useScheduleChange(schedule.doctorId, (message) => {
    setLeave(EMPTY);
    setTried(false);
    onSaved(message);
  }, "leave");

  const problems = validateLeave(leave, schedule, today);
  const valid = Object.keys(problems).length === 0;
  // a missing date is only pointed out after Save; a wrong range at once
  const errors: FieldErrors<"from" | "to"> = tried || (leave.from && leave.to) ? problems : {};

  // the affected bookings are looked up again for new dates and after any other change to the schedule
  const pending: ScheduleChange = { list: "leaves", save: leave };
  const key = valid ? [schedule.doctorId, leave.id, leave.from, leave.to, version].join("|") : null;
  const check = useLoad(key, async (signal) => ({ key, ...(await scheduleService.getChangeImpact(schedule.doctorId, pending, { signal })) }));
  const lost = valid && check.status === "ready" && check.data?.key === key ? check.data.lost : null;

  const edit = (next: Leave) => {
    setLeave(next);
    setTried(false);
    change.reset();
  };

  const save = () => {
    setTried(true);
    if (valid) void change.save(pending, `Leave saved for ${formatLeave(leave)}.`);
  };

  const busy = change.saving || change.blocked;
  const items = schedule.leaves
    .filter((l) => l.to >= today)
    .sort((a, b) => a.from.localeCompare(b.from))
    .map((l) => ({
      id: l.id,
      text: formatLeave(l),
      actions: (
        <>
          <Button size="sm" variant="outline" aria-label={`Edit leave ${formatLeave(l)}`} disabled={busy} onClick={() => edit(l)}>
            Edit
          </Button>
          <Button
            size="sm"
            variant="outline"
            aria-label={`Remove leave ${formatLeave(l)}`}
            disabled={busy}
            onClick={() => {
              edit(EMPTY);
              void change.save({ list: "leaves", removeId: l.id }, `Leave on ${formatLeave(l)} removed.`);
            }}
          >
            Remove
          </Button>
        </>
      ),
    }));

  return (
    <SchedulePanel id="leave-title" title="Leave">
      <PanelList items={items} empty="No leave planned." />
      <div className="grid grid-cols-2 items-start gap-2">
        {(["from", "to"] as const).map((key) => (
          <Field key={key} label={key === "from" ? "From" : "To"} id={`leave-${key}`} labelClassName={LABEL_CLASS} error={errors[key]} injectProps={false}>
            <DayField
              id={`leave-${key}`}
              value={leave[key]}
              format={formatDateShort}
              disabled={change.saving || change.moving}
              placeholder="DD-MM-YYYY"
              error={!!errors[key]}
              onChange={(date) => edit({ ...leave, [key]: date })}
              className="gap-1 px-2.5"
            />
          </Field>
        ))}
      </div>
      {valid && check.status === "error" ? (
        <LoadError message="The bookings on these days could not be checked." onRetry={check.reload} />
      ) : lost && lost.length > 0 ? (
        <AffectedBookings bookings={lost} noun="leave" moving={change.moving} onMove={() => void change.move(pending).then(check.reload)} />
      ) : (
        valid &&
        !change.movedNote && (
          <p role="status" className="text-xs text-muted-foreground">
            {lost ? "No bookings are affected by this leave." : "Checking the bookings on these days…"}
          </p>
        )
      )}
      {!lost?.length && change.movedNote}
      {change.problem}
      <Button onClick={save} loading={change.saving} disabled={change.blocked || (valid && lost?.length !== 0)}>
        {leave.id ? "Save changes" : "Save leave"}
      </Button>
      {leave.id && (
        <Button variant="outline" onClick={() => edit(EMPTY)} disabled={busy}>
          Cancel edit
        </Button>
      )}
    </SchedulePanel>
  );
}
