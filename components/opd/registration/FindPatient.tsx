"use client";

import { useRef, useState } from "react";
import { ErrorText, LABEL_CLASS } from "@/components/opd/appointments/AppointmentParts";
import { errorMessage } from "@/components/opd/appointments/useAppointments";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { formatDayTitle, patientSearchLine } from "@/lib/appointments";
import { registrationService } from "@/services/registration";
import type { PatientRecord } from "@/types/registration";
import SectionCard from "./SectionCard";

export default function FindPatient({ onSelect, onNew }: { onSelect: (patient: PatientRecord) => void; onNew: (query: string) => void }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PatientRecord[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const latest = useRef(0);

  const change = (next: string) => {
    latest.current++;
    setQuery(next);
    setResults(null);
    setLoading(false);
    setError("");
  };

  const search = async () => {
    if (!query.trim()) {
      setError("Enter a mobile number, name or patient number.");
      return;
    }
    const ticket = ++latest.current;
    setLoading(true);
    setResults(null);
    setError("");
    try {
      const found = await registrationService.searchPatients(query.trim());
      if (ticket === latest.current) setResults(found);
    } catch (e) {
      if (ticket === latest.current) setError(errorMessage(e, "The search did not work. Try again."));
    } finally {
      if (ticket === latest.current) setLoading(false);
    }
  };

  return (
    <SectionCard id="find-title" title="Find the patient" busy={loading}>
      <form
        role="search"
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          void search();
        }}
      >
        <Field label="Search by mobile, name or patient number" id="find-patient" labelClassName={LABEL_CLASS} className="min-w-56 flex-1">
          <Input value={query} onChange={(e) => change(e.target.value)} placeholder="Search by mobile, name or patient number" autoComplete="off" />
        </Field>
        <Button type="submit" loading={loading}>
          Search
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={results?.length !== 0}
          onClick={() => {
            onNew(query.trim());
            change("");
          }}
        >
          New patient
        </Button>
      </form>
      <div className="mt-3 space-y-3">
        <p className="text-xs text-muted-foreground">
          New patient is enabled only after a search finds no match. This stops a second record for someone already registered.
        </p>
        {error && <ErrorText>{error}</ErrorText>}
        {results?.length === 0 && (
          <p role="status" className="text-sm text-foreground">
            No patient found
          </p>
        )}
        {!!results?.length && (
          <ul aria-label="Search results" className="divide-y overflow-hidden rounded-lg border">
            {results.map((patient) => (
              <li key={patient.id}>
                <button
                  type="button"
                  className="w-full px-3 py-2 text-left hover:bg-accent focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset"
                  onClick={() => {
                    onSelect(patient);
                    change("");
                  }}
                >
                  <span className="block text-sm font-semibold text-foreground">{patient.name}</span>
                  <span className="block text-xs text-muted-foreground">
                    {patientSearchLine(patient)} · Last visit: {patient.lastVisit ? formatDayTitle(patient.lastVisit) : "None yet"}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </SectionCard>
  );
}
