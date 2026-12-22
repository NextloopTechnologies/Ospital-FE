"use client";

import { useRef, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { OutlinedInput } from "@/components/ui/outlined-field";
import { Button } from "@/components/ui/button";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover";
import { patientSearchLine } from "@/lib/appointments";
import { appointmentsService } from "@/services/appointments";
import type { Patient } from "@/types/appointments";
import { errorMessage } from "./useAppointments";

/**
 * Search by mobile, name or patient number, then pick one result. `unavailable` returns why a patient cannot be
 * picked (shown instead of the Select button), or null.
 *
 * Results open in a dropdown under the search box that floats over the fields below, so the dialog never grows. It
 * is drawn outside the dialog (a portal), so it is never clipped, and it closes on a pick, an emptied search, Escape or
 * a click outside. The picked patient then shows on one line under the search.
 */
export default function PatientSearch({
  id,
  selectedId,
  onSelect,
  initialQuery = "",
  unavailable,
  error,
}: {
  id: string;
  selectedId: string | null;
  onSelect: (patient: Patient) => void;
  initialQuery?: string;
  unavailable?: (patient: Patient) => string | null;
  error?: string;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState<Patient[] | null>(null);
  const [state, setState] = useState<"idle" | "loading" | "error">("idle");
  const [searchError, setSearchError] = useState("");
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<Patient | null>(null);
  const latest = useRef(0);
  const listId = `${id}-results`;
  const shownPick = picked && picked.id === selectedId ? picked : null;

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
      setState("idle");
    } catch (e) {
      if (ticket !== latest.current) return;
      setSearchError(errorMessage(e, "The search did not work. Try again."));
      setState("error");
    }
    setOpen(true);
  };

  const pick = (patient: Patient) => {
    setPicked(patient);
    onSelect(patient);
    setOpen(false);
  };

  return (
    <div className="flex flex-col gap-2">
      <form
        role="search"
        className="flex items-start gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void search();
        }}
      >
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverAnchor asChild>
            <div className="min-w-0 flex-1">
              <OutlinedInput
                id={id}
                label="Search by mobile, name or patient number"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  // an emptied search closes the dropdown and forgets the old results
                  if (!event.target.value.trim()) {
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
                No patient matches “{query.trim()}”.
              </p>
            ) : (
              <ul aria-label="Search results" className="max-h-64 divide-y overflow-y-auto overscroll-contain">
                {(results ?? []).map((patient) => {
                  const selected = patient.id === selectedId;
                  const reason = unavailable?.(patient) ?? null;
                  return (
                    <li key={patient.id} className="flex items-center justify-between gap-3 px-3 py-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-foreground">{patient.name}</p>
                        <p className="text-xs text-muted-foreground">{patientSearchLine(patient)}</p>
                      </div>
                      {reason ? (
                        <span className="shrink-0 text-xs text-muted-foreground">{reason}</span>
                      ) : (
                        <Button
                          type="button"
                          size="sm"
                          variant={selected ? "default" : "outline"}
                          aria-pressed={selected}
                          aria-label={`${selected ? "Selected" : "Select"} ${patient.name}, ${patient.patientNumber}`}
                          onClick={() => pick(patient)}
                        >
                          {selected ? "Selected" : "Select"}
                        </Button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </PopoverContent>
        </Popover>
        <Button type="submit" variant="outline" loading={state === "loading"}>
          Search
        </Button>
      </form>

      {shownPick && (
        <p role="status" className="flex items-center gap-2 rounded-lg border bg-muted/40 px-3 py-2 text-sm">
          <CheckCircle2 aria-hidden className="size-4 shrink-0 text-primary" />
          <span className="min-w-0 truncate">
            <span className="font-semibold text-foreground">{shownPick.name}</span>
            <span className="text-muted-foreground"> · {patientSearchLine(shownPick)}</span>
          </span>
        </p>
      )}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-xs font-semibold text-critical-text">
          {error}
        </p>
      )}
    </div>
  );
}
