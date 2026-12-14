import { formatDate, formatINR, textOrNotSet } from "@/lib/format";
import type { ClaimDetail } from "@/types/claimDetail";

/** The eight fields shown on the Details tab, in reading order (two rows of four). */
export function claimInfoFields(claim: ClaimDetail): { label: string; value: string }[] {
  return [
    { label: "Hospital", value: textOrNotSet(claim.hospitalName) },
    { label: "TPA", value: textOrNotSet(claim.tpaName) },
    { label: "Insurance company", value: textOrNotSet(claim.insuranceCompany) },
    { label: "Admission date", value: formatDate(claim.admissionDate) },
    { label: "Doctor", value: textOrNotSet(claim.doctorName) },
    { label: "Diagnosis", value: textOrNotSet(claim.diagnosis) },
    { label: "Approved amount", value: formatINR(claim.approvedAmount) },
    { label: "Assignee", value: textOrNotSet(claim.assignee) },
  ];
}

export default function ClaimInfoCard({ claim }: { claim: ClaimDetail }) {
  return (
    <section aria-label="Claim information" className="rounded-xl border bg-card p-4 shadow-card md:p-5">
      <dl className="grid grid-cols-1 gap-x-6 gap-y-5 sm:grid-cols-2 lg:grid-cols-4">
        {claimInfoFields(claim).map((field) => (
          <div key={field.label} className="min-w-0">
            <dt className="text-xs text-muted-foreground">{field.label}</dt>
            <dd className="mt-1 break-words text-sm font-medium text-foreground">{field.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
