"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { errorMessage } from "@/components/opd/appointments/useAppointments";
import { formatMobile } from "@/lib/appointments";
import { fromSearch } from "@/lib/registration";
import { registrationService } from "@/services/registration";
import type { Patient } from "@/types/appointments";
import type { NewPatient, PatientRecord, ScanProfile } from "@/types/registration";
import { checkInPatient } from "./checkInPatient";
import { DeskTasksCard, ScanQueueCard } from "./DeskPanels";
import FindPatient from "./FindPatient";
import PatientRecordCard from "./PatientRecordCard";
import RegistrationForm from "./RegistrationForm";

type View =
  | { kind: "form"; key: number; initial: Partial<NewPatient>; profileId?: string; checkMatch?: boolean }
  | { kind: "record"; patientId: string; record: PatientRecord | null; justRegistered: boolean }
  | null;

export default function RegistrationPage() {
  const router = useRouter();
  const [view, setView] = useState<View>(null);
  const [queueVersion, setQueueVersion] = useState(0);
  const profileId = view?.kind === "form" ? view.profileId : undefined;

  const openForm = (initial: Partial<NewPatient>, fromProfile?: string, checkMatch?: boolean) =>
    setView((current) => ({ kind: "form", key: current?.kind === "form" ? current.key + 1 : 0, initial, profileId: fromProfile, checkMatch }));

  const showRecord = (patientId: string, record: PatientRecord | null, justRegistered = false) => {
    setView({ kind: "record", patientId, record, justRegistered });
    if (profileId) setQueueVersion((v) => v + 1);
  };

  const openCheckIn = async (patient: Pick<Patient, "id" | "name">) => {
    showRecord(patient.id, await checkInPatient(patient));
    router.push(`/opd/check-in/${patient.id}`);
  };

  const register = async (patient: NewPatient, andCheckIn: boolean) => {
    const record = await registrationService.register(patient, profileId);
    if (!andCheckIn) return showRecord(record.id, record, true);
    toast.success(`Registered. ${record.name} now has patient number ${record.patientNumber}.`);
    await openCheckIn(record);
  };

  const pickExisting = async (patient: Patient, andCheckIn: boolean) => {
    if (profileId) await registrationService.removeProfile(profileId);
    if (andCheckIn) await openCheckIn(patient);
    else showRecord(patient.id, null);
  };

  const confirm = ({ id, name, age, sex, mobile }: ScanProfile, checkMatch = true) =>
    openForm({ name, sex, age: String(age), mobile: formatMobile(mobile) }, id, checkMatch);

  const selectFirst = (profile: ScanProfile) => {
    if (!view) confirm(profile, false);
  };

  const reject = async ({ id, name }: ScanProfile) => {
    try {
      await registrationService.removeProfile(id);
      toast.success(`${name}'s profile was rejected.`);
      setView((current) => (current?.kind === "form" && current.profileId === id ? null : current));
      setQueueVersion((v) => v + 1);
    } catch (e) {
      toast.error(errorMessage(e, "The profile could not be rejected."));
    }
  };

  return (
    <div className="w-full space-y-3 p-3">
      <h2 className="text-xl font-bold text-foreground">Patient search and registration</h2>
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="grid min-w-0 gap-4">
          <FindPatient
            onSelect={(patient) => showRecord(patient.id, null)}
            onNew={(query) => openForm(fromSearch(query))}
          />
          {view?.kind === "form" && (
            <RegistrationForm
              key={view.key}
              initial={view.initial}
              checkMatch={view.checkMatch}
              onClose={() => setView(null)}
              onRegister={register}
              onUseExisting={pickExisting}
            />
          )}
          {view?.kind === "record" && (
            <PatientRecordCard key={view.patientId} patientId={view.patientId} initial={view.record} justRegistered={view.justRegistered} />
          )}
        </div>
        <aside aria-label="Desk" className="grid min-w-0 items-start gap-4 md:max-xl:grid-cols-2">
          <ScanQueueCard version={queueVersion} onFirstLoad={selectFirst} onConfirm={confirm} onReject={reject} />
          <DeskTasksCard />
        </aside>
      </div>
    </div>
  );
}
