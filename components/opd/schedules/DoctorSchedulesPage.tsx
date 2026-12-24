"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ActionDialog } from "@/components/ui/dialog";
import { InfoNote, LoadError, SimpleSelect } from "@/components/opd/appointments/AppointmentParts";
import { useDoctors } from "@/components/opd/appointments/useAppointments";
import { toDateKey } from "@/lib/appointments";
import { PERIODS, WEEKDAYS } from "@/mocks/opdConfig";
import type { DoctorSchedule } from "@/types/schedule";
import BlockedTimePanel from "./BlockedTimePanel";
import DoctorLateDialog from "./DoctorLateDialog";
import FeePanel from "./FeePanel";
import LeavePanel from "./LeavePanel";
import SessionForm from "./SessionForm";
import WeekTable, { sessionIn, type WeekCell } from "./WeekTable";
import { useSchedule } from "./useSchedule";

/** The first session of the week, or Monday morning when there is none. */
function firstCell(schedule: DoctorSchedule): WeekCell {
  const cells = WEEKDAYS.flatMap(({ value: weekday }) => PERIODS.map((period) => ({ weekday, period })));
  return cells.find((cell) => sessionIn(schedule, cell)) ?? { weekday: 1, period: "morning" };
}

const Skeleton = ({ label }: { label: string }) => (
  <div role="status" aria-label={label} className="space-y-3">
    <div className="h-40 animate-pulse rounded-xl bg-muted" />
    <div className="h-64 animate-pulse rounded-xl bg-muted" />
  </div>
);

/** One doctor's schedule. Give it a key per doctor, so no half-filled form is carried to another doctor. */
function ScheduleSections({ schedule, today, version, onChanged, onUnsavedFees }: {
  schedule: DoctorSchedule;
  today: string;
  version: number;
  onChanged: (message: string) => void;
  onUnsavedFees: (unsaved: boolean) => void;
}) {
  const [cell, setCell] = useState(() => firstCell(schedule));
  return (
    <>
      <WeekTable schedule={schedule} selected={cell} today={today} onSelect={setCell} />
      {schedule.sessions.length === 0 && <InfoNote>No sessions are set for this doctor, so nothing can be booked. Add the first one below.</InfoNote>}
      <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="grid min-w-0 gap-3">
          <SessionForm
            key={`${cell.weekday}-${cell.period}-${sessionIn(schedule, cell)?.id}`}
            schedule={schedule}
            cell={cell}
            onSaved={(message, saved) => {
              setCell(saved);
              onChanged(message);
            }}
          />
          <FeePanel schedule={schedule} onSaved={onChanged} onUnsaved={onUnsavedFees} />
        </div>
        <div className="grid min-w-0 gap-3 md:max-lg:grid-cols-2 md:max-lg:items-start">
          <LeavePanel schedule={schedule} today={today} version={version} onSaved={onChanged} />
          <BlockedTimePanel schedule={schedule} today={today} onSaved={onChanged} />
        </div>
      </div>
    </>
  );
}

export default function DoctorSchedulesPage() {
  const router = useRouter();
  const requested = useSearchParams().get("doctor"); // from a blocked slot in Appointments
  const [today] = useState(() => toDateKey(new Date()));
  const [pickedId, setPickedId] = useState(requested);
  const [version, setVersion] = useState(0);
  const [late, setLate] = useState(false);
  const [unsavedFees, setUnsavedFees] = useState(false);
  const [leaveTo, setLeaveTo] = useState<{ doctorId: string } | { href: string } | null>(null);

  useEffect(() => {
    if (!unsavedFees) return;
    const onClick = (e: MouseEvent) => {
      const link = (e.target as Element).closest<HTMLAnchorElement>("a[href]");
      if (!link || link.target === "_blank" || link.origin !== location.origin || e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      e.stopPropagation();
      setLeaveTo({ href: link.pathname + link.search });
    };
    const onUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("click", onClick, true);
    window.addEventListener("beforeunload", onUnload);
    return () => {
      window.removeEventListener("click", onClick, true);
      window.removeEventListener("beforeunload", onUnload);
    };
  }, [unsavedFees]);

  const doctors = useDoctors(today);
  const list = doctors.data ?? [];
  const doctor = list.find((d) => d.id === pickedId) ?? list[0] ?? null;
  const loaded = useSchedule(doctor?.id ?? null, version);
  // another doctor's schedule never shows while the new one loads
  const schedule = loaded.data && loaded.data.doctorId === doctor?.id ? loaded.data : null;

  const changed = (message: string) => {
    toast.success(message);
    setVersion((v) => v + 1);
  };

  return (
    <div className="w-full space-y-3 p-3">
      <header className="space-y-1">
        <h2 className="text-xl font-bold text-foreground">{doctor ? `${doctor.name} · weekly pattern` : "Weekly pattern"}</h2>
        <p className="text-sm text-muted-foreground">Slots come from the schedule. Leave and blocked time are hidden from every booking screen</p>
      </header>

      {doctors.status === "error" ? (
        <LoadError message="The doctors could not be loaded." onRetry={doctors.reload} />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="w-full sm:w-64">
              <label htmlFor="schedule-doctor" className="sr-only">
                Doctor
              </label>
              <SimpleSelect
                id="schedule-doctor"
                value={doctor?.id ?? ""}
                onChange={(id) => (unsavedFees && id !== doctor?.id ? setLeaveTo({ doctorId: id }) : setPickedId(id))}
                options={list.map((d) => ({ value: d.id, label: d.name }))}
                placeholder={doctors.status === "loading" ? "Loading doctors…" : "No doctors"}
              />
            </div>
            <Button onClick={() => setLate(true)} disabled={!schedule}>
              Doctor late
            </Button>
          </div>
          {loaded.status === "error" ? (
            <LoadError message="This doctor's schedule could not be loaded." onRetry={loaded.reload} />
          ) : schedule ? (
            <ScheduleSections key={schedule.doctorId} schedule={schedule} today={today} version={version} onChanged={changed} onUnsavedFees={setUnsavedFees} />
          ) : doctors.status === "ready" && !doctor ? (
            <InfoNote>No doctors are set up yet.</InfoNote>
          ) : (
            <Skeleton label="Loading the schedule" />
          )}
        </>
      )}

      {leaveTo && (
        <ActionDialog
          open
          onClose={() => setLeaveTo(null)}
          size="sm"
          title="Discard the unsaved fees?"
          description={`The fee changes for ${doctor?.name ?? "this doctor"} have not been saved.`}
          secondaryAction={{ label: "Keep editing", onClick: () => setLeaveTo(null) }}
          primaryAction={{
            label: "Discard changes",
            variant: "destructive",
            onClick: () => {
              setLeaveTo(null);
              if ("href" in leaveTo) router.push(leaveTo.href);
              else setPickedId(leaveTo.doctorId);
            },
          }}
        />
      )}

      {late && doctor && (
        <DoctorLateDialog
          doctor={doctor}
          today={today}
          version={version}
          onClose={() => setLate(false)}
          onDone={(message) => {
            setLate(false);
            changed(message);
          }}
        />
      )}
    </div>
  );
}
