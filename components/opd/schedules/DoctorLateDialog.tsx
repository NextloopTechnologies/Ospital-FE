"use client";

import { useState } from "react";
import { ActionDialog } from "@/components/ui/dialog";
import { LABEL_CLASS, SelectField, optionsOf } from "@/components/opd/appointments/AppointmentParts";
import { useDaySchedule } from "@/components/opd/appointments/useAppointments";
import { minutesBetween } from "@/lib/schedule";
import { cn } from "@/lib/utils";
import { LATE_MINUTES, NOTIFY_LABEL } from "@/mocks/opdConfig";
import { scheduleService } from "@/services/schedule";
import type { Doctor, DoctorSession } from "@/types/appointments";
import type { NotifyChannel } from "@/types/schedule";

const CHANNEL_OPTIONS = optionsOf(NOTIFY_LABEL);

/** How far the session has been moved already today. */
const movedBy = (session: DoctorSession | undefined) => (session?.moved ? minutesBetween(session.moved.fromStart, session.start) : 0);

/** Moves today's session of a late doctor, with its bookings, and tells the booked patients. */
export default function DoctorLateDialog({ doctor, today, version, onClose, onDone }: {
  doctor: Pick<Doctor, "id" | "name">;
  today: string;
  version: number;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const day = useDaySchedule(doctor.id, today, version);
  const [sessionId, setSessionId] = useState("");
  const [picked, setPicked] = useState<string | null>(null);
  const [channel, setChannel] = useState<NotifyChannel>("both");
  const [error, setError] = useState<string>();

  const sessions = day.data?.doctor.sessions ?? [];
  const session = sessions.find((s) => s.id === sessionId) ?? sessions[0];
  const already = movedBy(session);
  const minutes = picked ?? (already ? String(already) : "");
  const count = (day.data?.slots ?? []).filter((s) => s.sessionId === session?.id && s.status === "booked").length;
  const patients = (n: number) => `${n} ${n === 1 ? "patient" : "patients"}`;

  const save = async () => {
    if (!minutes || Number(minutes) === already) {
      setError(minutes ? "The session is already moved by this much. Choose another time." : "Choose how long to move the session by.");
      return;
    }
    const notified = await scheduleService.moveSession(doctor.id, today, session.id, Number(minutes), channel);
    const told = notified > 0 ? ` ${patients(notified)} told.` : "";
    onDone(minutes === "0" ? `The ${session.label} session is back to its planned time.${told}` : `The ${session.label} session moved by ${minutes} minutes.${told}`);
  };

  if (!session) {
    const texts = {
      loading: "Loading today's session…",
      error: "Today's session could not be loaded.",
      ready: `${doctor.name} ${day.data?.doctor.onLeave ? "is on leave" : "has no session"} today, so there is nothing to move.`,
    };
    return (
      <ActionDialog
        open
        onClose={onClose}
        title="Doctor late"
        description={texts[day.status]}
        secondaryAction={{ label: "Close", onClick: onClose }}
        primaryAction={day.status === "error" ? { label: "Try again", onClick: day.reload } : undefined}
      />
    );
  }

  return (
    <ActionDialog
      open
      onClose={onClose}
      size="lg"
      title={`Doctor late · today's ${session.label} session`}
      description={
        count > 0
          ? `${count} booked ${count === 1 ? "patient is" : "patients are"} affected. Move the session or notify them all in one action.`
          : "0 booked patients are affected. Nobody needs to be told."
      }
      errorFallback="The session could not be moved. Try again."
      secondaryAction={{ label: "Cancel", onClick: onClose }}
      primaryAction={{ label: count > 0 ? `Move and notify ${patients(count)}` : "Move session", onClick: save }}
    >
      {sessions.length > 1 && (
        <SelectField
          label="Session"
          id="late-session"
          labelClassName={LABEL_CLASS}
          value={session.id}
          onChange={(id) => {
            setSessionId(id);
            setPicked(null);
            setError(undefined);
          }}
          options={sessions.map((s) => ({ value: s.id, label: `${s.start}–${s.end} · ${s.label}` }))}
        />
      )}
      <div className={cn("grid items-start gap-3", count > 0 && "sm:grid-cols-[2fr_3fr]")}>
        <SelectField
          label="Move session by"
          id="late-minutes"
          labelClassName={LABEL_CLASS}
          value={minutes}
          onChange={(value) => {
            setPicked(value);
            setError(undefined);
          }}
          options={[...(already ? [{ value: "0", label: "On time again" }] : []), ...LATE_MINUTES.map((m) => ({ value: String(m), label: `${m} minutes` }))]}
          placeholder="Choose a time"
          error={error}
        />
        {count > 0 && (
          <SelectField<NotifyChannel> label="Message" id="late-message" labelClassName={LABEL_CLASS} value={channel} onChange={setChannel} options={CHANNEL_OPTIONS} />
        )}
      </div>
    </ActionDialog>
  );
}
