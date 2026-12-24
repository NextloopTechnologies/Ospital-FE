"use client";

import { Fragment } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { defaultDoctorId, doctorsIn, sessionTimeLine, specialisationsOf } from "@/lib/appointments";
import { cn } from "@/lib/utils";
import type { Doctor } from "@/types/appointments";
import { LABEL_CLASS, SelectField } from "./AppointmentParts";

/** Picks the doctor whose day is shown, by dropdown or card, filtered by specialisation. */
export default function DoctorSelector({
  doctors,
  specialisation,
  selectedId,
  onSelect,
  onSpecialisationChange,
  onClear,
}: {
  doctors: Doctor[];
  /** Empty for all specialisations. */
  specialisation: string;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onSpecialisationChange: (specialisation: string) => void;
  onClear: () => void;
}) {
  const shown = doctorsIn(doctors, specialisation);
  const selected = shown.find((d) => d.id === selectedId) ?? null;
  const filtered = specialisation !== "" || selectedId !== defaultDoctorId(doctors);

  return (
    <Card role="region" aria-labelledby="find-doctor-title" className="gap-0 p-4">
      <div className="flex items-center justify-between gap-2 text-base font-semibold text-muted-foreground">
        <span id="find-doctor-title" className="text-sm font-semibold text-foreground">
          Find a doctor
        </span>
        <p className="text-sm font-semibold text-foreground" aria-live="polite">
          {shown.length} of {doctors.length} doctors shown
        </p>
      </div>

      <div className="mt-2 grid gap-3 sm:grid-cols-2 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] md:items-end">
        <SelectField
          label="Select doctor"
          id="find-doctor"
          labelClassName={LABEL_CLASS}
          value={selected?.id ?? ""}
          onChange={onSelect}
          options={shown.map((d) => ({ value: d.id, label: `${d.name} · ${d.department}` }))}
          placeholder="No doctor matches"
        />
        <SelectField
          label="Specialisation"
          id="find-specialisation"
          labelClassName={LABEL_CLASS}
          value={specialisation}
          onChange={onSpecialisationChange}
          allLabel="All specialisations"
          options={specialisationsOf(doctors).map((s) => ({ value: s, label: s }))}
        />
        <Button variant="outline" onClick={onClear} disabled={!filtered} className="sm:col-span-2 sm:justify-self-start md:col-span-1">
          Clear filters
        </Button>
      </div>

      {shown.length > 0 && (
        <div role="group" aria-label="Doctors" className="mt-4 grid gap-3 border-t pt-4 sm:grid-cols-2 xl:grid-cols-4">
          {shown.map((doctor) => {
            const isSelected = doctor.id === selected?.id;
            return (
              <button
                key={doctor.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => onSelect(doctor.id)}
                className={cn(
                  "focus-ring flex min-w-0 flex-col gap-0.5 rounded-xl border bg-card px-4 py-3 text-left outline-none transition-colors",
                  isSelected ? "border-2 border-primary bg-accent" : "hover:border-primary/50",
                )}
              >
                <span className="text-sm font-semibold text-foreground">{doctor.name}</span>
                <span className="text-xs text-muted-foreground">{doctor.department}</span>
                {doctor.sessions.length === 0 && (
                  <span className="text-xs font-semibold text-warning-text">{doctor.onLeave ? "On leave today" : "No session today"}</span>
                )}
                {doctor.sessions.map((session) => (
                  <Fragment key={session.id}>
                    <span className="text-xs font-semibold text-foreground">{sessionTimeLine(session)}</span>
                    {session.moved && (
                      <span className="text-xs text-warning-text">
                        Moved from {session.moved.fromStart}–{session.moved.fromEnd} · {session.moved.reason.toLowerCase()}
                      </span>
                    )}
                  </Fragment>
                ))}
                <span className="line-clamp-2 text-xs text-muted-foreground">Treats {doctor.treats.join(", ")}</span>
              </button>
            );
          })}
        </div>
      )}
    </Card>
  );
}
