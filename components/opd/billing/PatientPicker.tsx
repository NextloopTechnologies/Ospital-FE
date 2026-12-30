"use client";

import Link from "next/link";
import { ErrorText, LABEL_CLASS } from "@/components/opd/appointments/AppointmentParts";
import { PatientRow } from "@/components/opd/appointments/PatientSearch";
import SectionCard from "@/components/opd/registration/SectionCard";
import { usePatientSearch } from "@/components/opd/registration/usePatientSearch";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { StatusChip } from "@/components/ui/status-chip";
import { patientSearchLine } from "@/lib/appointments";
import { PAYER_LABEL } from "@/mocks/registration";
import type { PatientRecord } from "@/types/registration";

export default function PatientPicker({ selected, onSelect, loadingSelected, selectedError }: {
  selected: PatientRecord | null;
  onSelect: (patient: PatientRecord) => void;
  loadingSelected: boolean;
  selectedError: string;
}) {
  const { query, results, loading, error, change, search } = usePatientSearch();
  const message = error || (selected ? "" : selectedError);

  return (
    <SectionCard id="check-in-patient" title="Patient" busy={loading || loadingSelected}>
      <form
        role="search"
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          void search();
        }}
      >
        <Field label="Search by mobile, name or patient number" id="check-in-search" labelClassName={LABEL_CLASS} className="min-w-56 flex-1">
          <Input
            value={query}
            onChange={(e) => change(e.target.value)}
            placeholder="Search by mobile, name or patient number"
            autoComplete="off"
          />
        </Field>
        <Button type="submit" loading={loading}>
          Search
        </Button>
      </form>
      <div className="mt-3 space-y-3 empty:hidden">
        {message && <ErrorText>{message}</ErrorText>}
        {results?.length === 0 && (
          <p role="status" className="text-sm text-foreground">
            No patient found.{" "}
            <Link href="/opd/registration" className="font-semibold text-primary underline">
              Register the patient
            </Link>
          </p>
        )}
        {!!results?.length && (
          <ul aria-label="Search results" className="divide-y overflow-hidden rounded-lg border">
            {results.map((patient) => (
              <PatientRow key={patient.id} patient={patient} isSelected={patient.id === selected?.id} onSelect={() => onSelect(patient)} />
            ))}
          </ul>
        )}
        {loadingSelected && !selected && <div role="status" aria-label="Loading the patient" className="h-14 animate-pulse rounded-lg bg-muted" />}
        {selected && (
          <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-accent px-3 py-2">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-foreground">{selected.name}</p>
              <p className="text-xs text-muted-foreground">{patientSearchLine(selected)}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {selected.allergies && <StatusChip tone="failed" showIcon={false} label={`Allergy: ${selected.allergies}`} />}
              {selected.allergies === null && <StatusChip tone="warning" showIcon={false} label="Allergies not recorded" />}
              {selected.payerCategory && <StatusChip tone="info" showIcon={false} label={PAYER_LABEL[selected.payerCategory]} className="bg-card text-primary" />}
            </div>
          </div>
        )}
      </div>
    </SectionCard>
  );
}
