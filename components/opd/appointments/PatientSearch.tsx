"use client";

import { useRef, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover";
import { patientSearchLine } from "@/lib/appointments";
import { cn } from "@/lib/utils";
import { appointmentsService } from "@/services/appointments";
import type { Patient } from "@/types/appointments";
import { ErrorText } from "./AppointmentParts";
import { errorMessage } from "./useAppointments";

/** One patient in a list, with a Select button. */
export function PatientRow({ patient, isSelected, onSelect }: {
  patient: Patient;
  isSelected: boolean;
  onSelect: (patient: Patient) => void;
}) {
  const label = isSelected ? "Selected" : "Select";
  return (
    <li className={cn("flex items-center justify-between gap-3 px-3 py-2", isSelected && "bg-accent")}>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-foreground">{patient.name}</p>
        <p className="text-xs text-muted-foreground">{patientSearchLine(patient)}</p>
      </div>
      <Button
        type="button"
        size="sm"
        variant={isSelected ? "default" : "outline"}
        aria-pressed={isSelected}
        aria-label={`${label} ${patient.name}, ${patient.patientNumber}`}
        onClick={() => onSelect(patient)}
      >
        {label}
      </Button>
    </li>
  );
}

/**
 * Search by mobile, name or patient number, then pick one result.

 */
export default function PatientSearch({
  id,
  selected,
  onSelect,
  noMatchHelp,
  error,
}: {
  id: string;
  selected: Patient | null;
  onSelect: (patient: Patient) => void;
  /** What to do when nobody matches, added to the "No patient matches" message. */
  noMatchHelp?: string;
  error?: string;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Patient[] | null>(null);
  const [state, setState] = useState<"idle" | "loading" | "error">("idle");
  const [searchError, setSearchError] = useState("");
  const [searched, setSearched] = useState(""); // the text the results are for
  const [open, setOpen] = useState(false);
  const latest = useRef(0);
  const searchRef = useRef<HTMLDivElement>(null);
  const listId = `${id}-results`;

  const search = async () => {
    const q = query.trim();
    if (!q) {
      setResults(null);
      setOpen(false);
      return;
    }
    const ticket = ++latest.current;
    setState("loading");
    try {
      const found = await appointmentsService.searchPatients(q);
      if (ticket !== latest.current) return;
      setResults(found);
      setSearched(q);
      setState("idle");
    } catch (e) {
      if (ticket !== latest.current) return;
      setSearchError(errorMessage(e, "The search did not work. Try again."));
      setState("error");
    }
    setOpen(true);
  };

  const pick = (patient: Patient) => {
    onSelect(patient);
    setOpen(false);
  };

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-xs text-muted-foreground">
        Patient
      </label>
      <form
        role="search"
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void search();
        }}
      >
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverAnchor asChild>
            <div ref={searchRef} className="min-w-0 flex-1">
              <Input
                id={id}
                value={query}
                placeholder="Search by mobile, name or patient number"
                onChange={(event) => {
                  setQuery(event.target.value);
                  // an emptied search closes the dropdown and forgets the old results
                  if (!event.target.value.trim()) {
                    latest.current++; // drop a search still running, so it cannot reopen the dropdown
                    setState("idle");
                    setResults(null);
                    setOpen(false);
                  }
                }}
                // reopen the last results when the box is clicked again
                onClick={() => (results || state === "error") && setOpen(true)}
                autoComplete="off"
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? `${id}-error` : undefined}
                aria-expanded={open}
                aria-controls={open ? listId : undefined}
              />
            </div>
          </PopoverAnchor>
          <PopoverContent
            container={searchRef.current?.closest<HTMLElement>('[data-slot="dialog-content"]')}
            id={listId}
            align="start"
            // keep typing in the search box: the dropdown does not take the focus when it opens
            onOpenAutoFocus={(event) => event.preventDefault()}
            // a click on the search box itself is not "outside"
            onInteractOutside={(event) => {
              if (event.target instanceof Node && document.getElementById(id)?.contains(event.target)) event.preventDefault();
            }}
            className="w-(--radix-popover-trigger-width) max-w-[calc(100vw-2rem)] overflow-hidden rounded-lg p-0 shadow-overlay"
          >
            {state === "error" ? (
              <p role="alert" className="p-3 text-sm text-critical-text">
                {searchError}
              </p>
            ) : results && results.length === 0 ? (
              <p role="status" className="p-3 text-sm text-muted-foreground">
                No patient matches “{searched}”. {noMatchHelp}
              </p>
            ) : (
              <ul aria-label="Search results" className="max-h-[min(16rem,var(--radix-popover-content-available-height))] divide-y overflow-y-auto overscroll-contain">
                {(results ?? []).map((patient) => (
                  <PatientRow
                    key={patient.id}
                    patient={patient}
                    isSelected={patient.id === selected?.id}
                    onSelect={pick}
                  />
                ))}
              </ul>
            )}
          </PopoverContent>
        </Popover>
        <Button type="submit" variant="outline" loading={state === "loading"}>
          Search
        </Button>
      </form>

      {selected && (
        <p role="status" className="flex items-center gap-2 rounded-lg border bg-muted/40 px-3 py-2 text-sm">
          <CheckCircle2 aria-hidden className="size-4 shrink-0 text-primary" />
          <span className="min-w-0 truncate">
            <span className="font-semibold text-foreground">{selected.name}</span>
            <span className="text-muted-foreground"> · {patientSearchLine(selected)}</span>
          </span>
        </p>
      )}
      {error && <ErrorText id={`${id}-error`}>{error}</ErrorText>}
    </div>
  );
}
