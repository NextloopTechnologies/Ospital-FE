"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { ActionDialog } from "@/components/ui/dialog";
import { InfoNote } from "@/components/opd/appointments/AppointmentParts";
import { errorMessage, useLoad } from "@/components/opd/appointments/useAppointments";
import { formatDay } from "@/lib/schedule";
import { scheduleService } from "@/services/schedule";
import type { Appointment } from "@/types/appointments";
import type { DoctorSchedule, ScheduleChange } from "@/types/schedule";

/** `version` goes up after every change, so the schedule loads again. */
export function useSchedule(doctorId: string | null, version: number) {
  return useLoad<DoctorSchedule>(doctorId ? `${doctorId}|${version}` : null, (signal) => scheduleService.getSchedule(doctorId!, { signal }));
}

type Affected = { change: ScheduleChange; bookings: Appointment[]; lines: string[] } | { moved: number };
type Warning = { change: ScheduleChange; message: string; count: number; lines: string[] };

const ImpactLines = ({ lines }: { lines: string[] }) => (
  <ul className="list-disc space-y-0.5 pl-4">
    {lines.map((line) => (
      <li key={line}>{line}</li>
    ))}
  </ul>
);

/** Lists the bookings that would lose their slot, with one action that moves and tells them all. `noun` is what gets saved. */
export function AffectedBookings({ bookings, lines = [], noun, moving, onMove }: {
  bookings: Appointment[];
  lines?: string[];
  noun: string;
  moving: boolean;
  onMove: () => void;
}) {
  const one = bookings.length === 1;
  const hasArrived = bookings.some((a) => a.status === "arrived");
  return (
    <div role="alert" className="space-y-2 rounded-lg border border-warning bg-warning-bg p-3 text-xs text-warning-text">
      <p className="font-semibold">
        {bookings.length} {one ? "booking is" : "bookings are"} affected.{" "}
        {hasArrived ? `A patient who has arrived cannot be moved, so this ${noun} cannot be saved.` : `Move ${one ? "it" : "them"} before the ${noun} can be saved.`}
      </p>
      {lines.length > 0 && <ImpactLines lines={lines} />}
      <ul aria-label="Affected bookings" className="max-h-32 list-disc space-y-0.5 overflow-y-auto pl-4">
        {bookings.map((a) => (
          <li key={a.id}>
            {formatDay(a.date)} {a.time} · {a.patient.name}
            {a.status === "arrived" && " (arrived)"}
          </li>
        ))}
      </ul>
      {!hasArrived && (
        <Button type="button" size="sm" variant="outline" loading={moving} onClick={onMove}>
          Move and notify {one ? "the patient" : `all ${bookings.length}`}
        </Button>
      )}
    </div>
  );
}

/** Saves a schedule change; `notice` first warns about bookings it touches and offers to move those that lose their slot. */
export function useScheduleChange(doctorId: string, onSaved: (message: string) => void, noun = "change") {
  const [busy, setBusy] = useState<"save" | "move" | null>(null);
  const [error, setError] = useState("");
  const [affected, setAffected] = useState<Affected | null>(null);
  const [warning, setWarning] = useState<Warning | null>(null);
  const running = useRef(false);

  const run = async (kind: "save" | "move", work: () => Promise<void>) => {
    if (running.current) return;
    running.current = true;
    setBusy(kind);
    setError("");
    try {
      await work();
    } catch (e) {
      setError(errorMessage(e, "The change could not be saved. Try again."));
    } finally {
      running.current = false;
      setBusy(null);
    }
  };

  const commit = async (change: ScheduleChange, message: string) => {
    await scheduleService.saveChange(doctorId, change);
    setAffected(null);
    setWarning(null);
    onSaved(message);
  };

  /** `describe` says what the change means for the bookings it touches; no lines means no warning. */
  const save = (change: ScheduleChange, message: string, describe: (bookings: Appointment[]) => string[] = () => []) =>
    run("save", async () => {
      const { lost, kept } = await scheduleService.getChangeImpact(doctorId, change);
      const lines = describe([...lost, ...kept]);
      if (lost.length > 0) return setAffected({ change, bookings: lost, lines });
      // after a move the manager has already seen the warning
      if (lines.length > 0 && !affected) return setWarning({ change, message, count: kept.length, lines });
      await commit(change, message);
    });

  const move = (change: ScheduleChange) =>
    run("move", async () => setAffected({ moved: await scheduleService.moveAffectedBookings(doctorId, change) }));

  const reset = () => {
    setAffected(null);
    setError("");
  };

  const waiting = affected && "bookings" in affected ? affected : null;
  const moved = affected && "moved" in affected ? affected.moved : 0;
  const movedNote = moved > 0 && (
    <InfoNote>
      {moved === 1 ? "1 booking was" : `All ${moved} bookings were`} moved and told in one action. The {noun} can be saved.
    </InfoNote>
  );
  const problem = (
    <>
      {waiting && (
        <AffectedBookings bookings={waiting.bookings} lines={waiting.lines} noun={noun} moving={busy === "move"} onMove={() => move(waiting.change)} />
      )}
      {error && (
        <p role="alert" className="text-xs font-semibold text-critical-text">
          {error}
        </p>
      )}
      {warning && (
        <ActionDialog
          open
          onClose={() => setWarning(null)}
          title="This change may affect existing bookings"
          description={`${warning.count} upcoming ${warning.count === 1 ? "booking is" : "bookings are"} in this session. Saving does not move or cancel ${warning.count === 1 ? "it" : "them"}, and patients are not told.`}
          errorFallback="The change could not be saved. Try again."
          secondaryAction={{ label: "Back to review", onClick: () => setWarning(null) }}
          primaryAction={{ label: "Save anyway", onClick: () => commit(warning.change, warning.message) }}
        >
          <div className="rounded-lg border border-warning bg-warning-bg p-3 text-sm text-warning-text">
            <ImpactLines lines={warning.lines} />
          </div>
        </ActionDialog>
      )}
    </>
  );

  const notice = (
    <>
      {movedNote}
      {problem}
    </>
  );

  return { save, move, reset, notice, movedNote, problem, saving: busy === "save", moving: busy === "move", blocked: waiting !== null || busy === "move" };
}
