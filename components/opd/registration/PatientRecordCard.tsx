"use client";

import { useRouter } from "next/navigation";
import { LoadError } from "@/components/opd/appointments/AppointmentParts";
import { useLoad } from "@/components/opd/appointments/useAppointments";
import { Button } from "@/components/ui/button";
import { StatusChip } from "@/components/ui/status-chip";
import { formatDayTitle, formatMobile } from "@/lib/appointments";
import { GENDER_LABEL, PAYER_LABEL } from "@/mocks/registration";
import { registrationService } from "@/services/registration";
import type { PatientRecord } from "@/types/registration";
import SectionCard from "./SectionCard";

const NOT_RECORDED = "Not recorded";

const facts = (record: PatientRecord) => [
  { label: "Name", value: record.name },
  { label: "Age and sex", value: `${record.age} years · ${GENDER_LABEL[record.sex]}` },
  { label: "Mobile", value: formatMobile(record.mobile) },
  { label: "Payer", value: record.payerCategory ? PAYER_LABEL[record.payerCategory] : NOT_RECORDED },
  { label: "Allergies", value: record.allergies === null ? NOT_RECORDED : record.allergies || "No known allergies" },
  { label: "Last visit", value: record.lastVisit ? formatDayTitle(record.lastVisit) : "None yet" },
];

export default function PatientRecordCard({ patientId, initial = null, justRegistered = false }: {
  patientId: string;
  initial?: PatientRecord | null;
  justRegistered?: boolean;
}) {
  const router = useRouter();
  const { data, status, reload } = useLoad(initial ? null : patientId, (signal) => registrationService.getRecord(patientId, { signal }));
  const record = initial ?? data;

  if (!record && status === "error") return <LoadError message="The patient record could not be loaded." onRetry={reload} />;
  if (!record) return <div role="status" aria-label="Loading the patient record" className="h-48 animate-pulse rounded-xl bg-muted" />;

  return (
    <SectionCard
      id="record-title"
      title="Patient record"
      action={<StatusChip tone="info" showIcon={false} label={record.patientNumber} className="bg-accent text-primary" />}
      banner={
        justRegistered && (
          <p role="status" className="mb-3 rounded-lg border border-success bg-success-bg px-3 py-2 text-sm text-success-text">
            <strong>Registered.</strong> {record.name} now has patient number {record.patientNumber}.
          </p>
        )
      }
    >
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3 xl:grid-cols-5">
        {facts(record).map(({ label, value }) => (
          <div key={label} className="min-w-0">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="text-sm font-semibold break-words text-foreground">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button onClick={() => router.push(`/opd/check-in?patient=${record.id}`)}>Check in</Button>
        <Button variant="outline" onClick={() => router.push(`/opd/appointments?patient=${record.id}`)}>
          Book an appointment
        </Button>
      </div>
    </SectionCard>
  );
}
