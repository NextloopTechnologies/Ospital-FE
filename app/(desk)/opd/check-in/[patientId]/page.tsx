"use client";

import { useParams } from "next/navigation";
import PatientRecordCard from "@/components/opd/registration/PatientRecordCard";

export default function OpdCheckIn() {
  const { patientId } = useParams<{ patientId: string }>();
  return (
    <div className="w-full space-y-3 p-3">
      <h2 className="text-xl font-bold text-foreground">Check-in and bill</h2>
      <PatientRecordCard key={patientId} patientId={patientId} isCheckInPage />
      <p className="text-sm text-muted-foreground">Billing is not available yet.</p>
    </div>
  );
}
