"use client";

import { useState } from "react";
import { ActionDialog } from "@/components/ui/dialog";
import type { Patient } from "@/types/appointments";
import { PatientRow } from "./PatientSearch";

/**
 * Opens over the registration form when registered patients already have the same mobile number. The desk picks the
 * existing patient, registers a new one anyway (families often share a number), or goes back to the form.
 */
export default function PossibleDuplicateDialog({
  matches,
  onUseExisting,
  onRegisterNew,
  onClose,
}: {
  matches: Patient[];
  onUseExisting: (patient: Patient) => Promise<void>;
  onRegisterNew: () => Promise<void>;
  onClose: () => void;
}) {
  const [selected, setSelected] = useState<Patient | null>(matches.length === 1 ? matches[0] : null);

  return (
    <ActionDialog
      open
      onClose={onClose}
      title="Possible duplicate"
      description="A registered patient already has this mobile number. Use the existing record if it is the same person."
      errorFallback="The registration could not be saved. Try again."
      secondaryAction={{ label: "Back", onClick: onClose }}
      extraActions={[{ label: "Register as new", onClick: onRegisterNew }]}
      primaryAction={{ label: "Use this patient", disabled: !selected, onClick: () => (selected ? onUseExisting(selected) : undefined) }}
    >
      <ul aria-label="Patients with this mobile number" className="divide-y overflow-hidden rounded-lg border">
        {matches.map((patient) => (
          <PatientRow key={patient.id} patient={patient} isSelected={patient.id === selected?.id} onSelect={setSelected} />
        ))}
      </ul>
    </ActionDialog>
  );
}
