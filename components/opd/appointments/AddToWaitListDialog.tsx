"use client";

import { useState } from "react";
import { ActionDialog } from "@/components/ui/dialog";
import { appointmentsService } from "@/services/appointments";
import type { Patient, WaitListEntry } from "@/types/appointments";
import { FORM_DIALOG, InfoNote } from "./AppointmentParts";
import PatientSearch from "./PatientSearch";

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
  const isWaiting = entries.some((e) => e.patient.id === patient?.id);

  const add = async () => {
    if (!patient) return;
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
      primaryAction={{ label: "Add to wait list", onClick: add, disabled: !patient || isWaiting }}
    >
      <PatientSearch
        id="wait-search"
        selected={patient}
        onSelect={setPatient}
        error={patient && isWaiting ? `${patient.name} is already on ${doctorName}'s wait list. Choose another patient.` : undefined}
      />
      {patient && !isWaiting && !patient.messageConsent && (
        <InfoNote tone="warning">{patient.name} has not agreed to messages, so they will be skipped when a slot is offered.</InfoNote>
      )}
    </ActionDialog>
  );
}
