"use client";

import { useState } from "react";
import { ActionDialog } from "@/components/ui/dialog";
import { appointmentsService } from "@/services/appointments";
import type { Patient, WaitListEntry } from "@/types/appointments";
import { FORM_DIALOG } from "./AppointmentParts";
import PatientSearch from "./PatientSearch";

const NO_CONSENT = "Has not agreed to messages";

/** Adds a patient to the doctor's wait list for the day (proposed feature). */
export default function AddToWaitListDialog({
  doctorId,
  doctorName,
  date,
  entries,
  onClose,
  onAdded,
}: {
  doctorId: string;
  doctorName: string;
  date: string;
  entries: WaitListEntry[];
  onClose: () => void;
  onAdded: (message: string) => void;
}) {
  const [patient, setPatient] = useState<Patient | null>(null);
  const [error, setError] = useState<string | undefined>();

  const unavailable = (p: Patient) =>
    entries.some((e) => e.patient.id === p.id) ? "Already on the wait list" : p.messageConsent ? null : NO_CONSENT;

  const add = async () => {
    if (!patient) {
      setError("Search for the patient and select them.");
      return;
    }
    await appointmentsService.addToWaitList(doctorId, date, patient.id);
    onAdded(`${patient.name} was added to ${doctorName}'s wait list.`);
  };

  return (
    <ActionDialog
      open
      onClose={onClose}
      {...FORM_DIALOG}
      title={`Add to wait list · ${doctorName}`}
      description="Only patients who agreed to messages are offered a slot."
      errorFallback="The patient could not be added. Try again."
      secondaryAction={{ label: "Cancel", onClick: onClose }}
      primaryAction={{ label: "Add to wait list", onClick: add }}
    >
      <PatientSearch
        id="wait-search"
        selectedId={patient?.id ?? null}
        onSelect={(p) => {
          setPatient(p);
          setError(undefined);
        }}
        unavailable={unavailable}
        error={error}
      />
    </ActionDialog>
  );
}
