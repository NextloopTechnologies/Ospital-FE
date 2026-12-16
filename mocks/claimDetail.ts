// MOCK data for the Claim Detail page. Replace by mapping the Claim API response into `ClaimDetail`.
import { StatusType } from "@/types/claims";
import type { ClaimDetail, ClaimDocument } from "@/types/claimDetail";

export const MOCK_DOCUMENTS: ClaimDocument[] = [
  { id: "d1", fileName: "pre-auth-form.pdf", stage: "PRE_AUTH", documentType: "ICP", date: "2026-11-28" },
  { id: "d2", fileName: "clinic-paper.jpg", stage: "PRE_AUTH", documentType: "Clinic paper", date: "2026-11-28" },
  { id: "d3", fileName: "blood-report.pdf", stage: "PRE_AUTH", documentType: "Current investigation", date: "2026-11-28" },
  { id: "d4", fileName: "enhancement-request.docx", stage: "ENHANCEMENT", documentType: null, date: "2026-12-03" },
  { id: "d5", fileName: "tpa-query-letter.pdf", stage: "QUERY", documentType: "Other", date: "2026-12-04" },
  { id: "d6", fileName: "past-history-summary.pdf", stage: "PRE_AUTH", documentType: "Past investigation", date: "2026-11-27" },
  { id: "d7", fileName: "patient-id-proof.jpg", stage: "PRE_AUTH", documentType: "Other", date: "2026-11-27" },
  { id: "d8", fileName: "admission-note.pdf", stage: "PRE_AUTH", documentType: "Clinic paper", date: "2026-11-27" },
  { id: "d9", fileName: "chest-xray.jpg", stage: "PRE_AUTH", documentType: "Current investigation", date: "2026-11-26" },
  { id: "d10", fileName: "ecg-report.pdf", stage: "PRE_AUTH", documentType: "Current investigation", date: "2026-11-26" },
  { id: "d11", fileName: "consent-form.pdf", stage: "PRE_AUTH", documentType: "Other", date: "2026-11-26" },
  { id: "d12", fileName: "insurance-card.jpg", stage: "PRE_AUTH", documentType: "Other", date: "2026-11-25" },
];

/** A claim in the enhancement stage with an open query. `now` makes the decision time limit 24 minutes away. */
export function buildDemoClaim(id: string, now: Date = new Date()): ClaimDetail {
  return {
    id,
    refNumber: "ID25326001",
    patientNumber: "PN-20418",
    patientName: "Sunita Patil",
    hospitalName: "Pune Pilot Hospital A",
    statusType: StatusType.QUERIED,
    statusLabel: "Pre-auth sent",
    payerScheme: "PM-JAY",
    decisionDueAt: new Date(now.getTime() + 24 * 60 * 1000).toISOString(),
    tpaName: "TPA One",
    insuranceCompany: "Insurer A",
    admissionDate: "2026-11-28",
    doctorName: "Dr. Rajesh Panda",
    diagnosis: "Cholelithiasis",
    approvedAmount: 180000,
    assignee: "Asha Verma",
    workflow: {
      currentStage: "ENHANCEMENT",
      notes: {
        PRE_AUTH: "Approved on 28 Nov. Approved amount ₹1,80,000.",
        ENHANCEMENT: "Query open. TPA asked for more papers on 4 Dec, 10:42.",
      },
      now: "Query raised by TPA One on the enhancement request.",
      next: { text: "Reply to the query.", auto: true },
      autoSteps: [{ stage: "DISCHARGE", text: "At discharge the approval request is prepared and the three-hour clock starts." }],
    },
    queryCount: 2, // open queries; see mocks/claimQuery.ts
    documents: MOCK_DOCUMENTS.map((d) => ({ ...d })),
  };
}

/** Same claim with most values missing, to see the "Not set" and empty states. */
export function buildSparseClaim(id: string): ClaimDetail {
  return {
    id,
    refNumber: null,
    patientNumber: null,
    patientName: "Ravi Deshmukh",
    hospitalName: null,
    statusType: StatusType.PENDING,
    statusLabel: null,
    payerScheme: null,
    decisionDueAt: null,
    tpaName: null,
    insuranceCompany: "",
    admissionDate: null,
    doctorName: null,
    diagnosis: null,
    approvedAmount: null,
    assignee: null,
    workflow: null,
    queryCount: 0,
    documents: [],
  };
}
