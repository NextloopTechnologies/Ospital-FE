"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ActionDialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { DayField, LABEL_CLASS } from "@/components/opd/appointments/AppointmentParts";
import type { FieldErrors } from "@/lib/appointments";
import { addDays, formatDay, toTime, validateBlock } from "@/lib/schedule";
import type { BlockedTime, DoctorSchedule } from "@/types/schedule";
import { PanelList, SchedulePanel } from "./SchedulePanel";
import { useScheduleChange } from "./useSchedule";

/** "Thu 11:00–11:30 · ward round"; a day more than a week away keeps its date, so it is not taken for this week's. */
const blockText = (b: BlockedTime, today: string) =>
  `${b.date < addDays(today, 7) ? formatDay(b.date).slice(0, 3) : formatDay(b.date)} ${b.start}–${b.end} · ${b.reason}`;

function BlockDialog({ schedule, initial, today, onClose, onSaved }: {
  schedule: DoctorSchedule;
  initial: BlockedTime;
  today: string;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [block, setBlock] = useState(initial);
  const [errors, setErrors] = useState<FieldErrors<keyof BlockedTime>>({});
  const change = useScheduleChange(schedule.doctorId, onSaved, "blocked time");

  const set = (key: keyof BlockedTime, value: string) => {
    setBlock((b) => ({ ...b, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
    change.reset();
  };

  const save = async () => {
    const next = { ...block, start: toTime(block.start), end: toTime(block.end), reason: block.reason.trim() };
    const found = validateBlock(next, schedule, today);
    setErrors(found);
    if (Object.keys(found).length === 0) await change.save({ list: "blocks", save: next }, `Blocked ${blockText(next, today)}.`);
  };

  return (
    <ActionDialog
      open
      onClose={onClose}
      title={initial.id ? "Edit blocked time" : "Block time"}
      description="Every slot that touches this time is hidden from booking."
      secondaryAction={{ label: "Cancel", onClick: onClose }}
      primaryAction={{ label: initial.id ? "Save changes" : "Block time", onClick: save, disabled: change.blocked }}
    >
      <Field label="Day" id="block-date" labelClassName={LABEL_CLASS} error={errors.date} injectProps={false}>
        <DayField id="block-date" value={block.date} onChange={(date) => set("date", date)} />
      </Field>
      <div className="grid grid-cols-2 items-start gap-3">
        <Field label="Start" id="block-start" labelClassName={LABEL_CLASS} error={errors.start}>
          <Input value={block.start} onChange={(e) => set("start", e.target.value)} placeholder="11:00" autoComplete="off" />
        </Field>
        <Field label="End" id="block-end" labelClassName={LABEL_CLASS} error={errors.end}>
          <Input value={block.end} onChange={(e) => set("end", e.target.value)} placeholder="11:30" autoComplete="off" />
        </Field>
      </div>
      <Field label="Reason" id="block-reason" labelClassName={LABEL_CLASS} error={errors.reason}>
        <Input value={block.reason} onChange={(e) => set("reason", e.target.value)} placeholder="For example Ward round" maxLength={60} autoComplete="off" />
      </Field>
      {change.notice}
    </ActionDialog>
  );
}

export default function BlockedTimePanel({ schedule, today, onSaved }: { schedule: DoctorSchedule; today: string; onSaved: (message: string) => void }) {
  const [editing, setEditing] = useState<BlockedTime | null>(null);
  const change = useScheduleChange(schedule.doctorId, onSaved, "blocked time");

  const items = schedule.blocks
    .filter((b) => b.date >= today)
    .sort((a, b) => `${a.date}${a.start}`.localeCompare(`${b.date}${b.start}`))
    .map((b) => ({
      id: b.id,
      text: blockText(b, today),
      actions: (
        <>
          <Button size="sm" variant="outline" aria-label={`Edit blocked time ${blockText(b, today)}`} disabled={change.saving} onClick={() => setEditing(b)}>
            Edit
          </Button>
          <Button
            size="sm"
            variant="outline"
            aria-label={`Remove blocked time ${blockText(b, today)}`}
            disabled={change.saving}
            onClick={() => change.save({ list: "blocks", removeId: b.id }, `Blocked time ${formatDay(b.date)} ${b.start}–${b.end} removed.`)}
          >
            Remove
          </Button>
        </>
      ),
    }));

  return (
    <SchedulePanel
      id="blocked-title"
      title="Blocked time"
      action={
        <Button size="sm" variant="outline" onClick={() => setEditing({ id: "", date: today, start: "", end: "", reason: "" })}>
          Block time
        </Button>
      }
    >
      <PanelList items={items} empty="No blocked time." />
      {change.notice}
      {editing && (
        <BlockDialog
          schedule={schedule}
          initial={editing}
          today={today}
          onClose={() => setEditing(null)}
          onSaved={(message) => {
            setEditing(null);
            onSaved(message);
          }}
        />
      )}
    </SchedulePanel>
  );
}
