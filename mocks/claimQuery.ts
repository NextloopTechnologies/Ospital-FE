// MOCK queries for the Claim Detail page. Replace by mapping the Query API response into ClaimQuery[].
// Deadlines are worked out from `now`, so the reply clock is always realistic whenever the page is opened.
import type { ClaimQuery } from "@/types/claimQuery";

const MIN = 60 * 1000;
const at = (now: Date, minutes: number) => new Date(now.getTime() + minutes * MIN).toISOString();

export function buildDemoQueries(now: Date = new Date()): ClaimQuery[] {
  return [
    {
      id: "q1",
      queryNumber: 1,
      payerName: "TPA One",
      type: "billing",
      reference: "TPA-Q-87012",
      receivedAt: "2026-11-28T15:40:00",
      deadlineAt: "2026-11-29T15:40:00",
      originalText: "The package rate on the pre-auth form does not match the rate card.\nPlease send the admission note and a copy of the insurance card.",
      hospitalMinutes: 200,
      hospitalTimeAuto: true,
      insurerMinutes: 1565,
      assignedTo: { name: "Rahul Nair", role: "claims executive" },
      status: "answered",
      items: [
        { id: "q1-i1", name: "Admission note", description: "Signed note from the admitting doctor.", status: "done", attachment: { fileName: "admission-note.pdf", documentId: "d8" }, confirmationDetails: null },
        { id: "q1-i2", name: "Insurance card copy", description: "Front and back of the patient's card.", status: "done", attachment: { fileName: "insurance-card.jpg", documentId: "d12" }, confirmationDetails: null },
      ],
      reply: {
        draftText: "Dear TPA One team,\n\nThe package rate was entered from the latest rate card. The admission note and the insurance card copy are attached for your review.\n\nRegards,\nPune Pilot Hospital A",
        currentStep: "sent",
        medicalReviewStatus: "not_required",
        internalReviewStatus: "approved",
        sentAt: "2026-11-28T18:50:00",
      },
    },
    {
      id: "q2",
      queryNumber: 2,
      payerName: "TPA One",
      type: "medical",
      reference: "TPA-Q-88231",
      receivedAt: "2026-12-04T10:15:00",
      deadlineAt: at(now, 130),
      originalText:
        "Kindly clarify the following before we can proceed:\n1. The blood report attached shows a different patient name. Please send the correct report.\n2. Share the doctor's notes explaining why surgery is advised now.\n3. Provide the signed consent form.",
      hospitalMinutes: 110,
      hospitalTimeAuto: true,
      insurerMinutes: null,
      assignedTo: { name: "Rahul Nair", role: "claims executive" },
      status: "open",
      items: [
        { id: "q2-i1", name: "Signed consent form", description: "Signed by the patient or a family member.", status: "done", attachment: { fileName: "consent-form.pdf", documentId: "d11" }, confirmationDetails: null },
        {
          id: "q2-i2",
          name: "Blood report",
          description: "Report with the patient's correct name.",
          status: "check",
          attachment: { fileName: "blood-report.pdf", documentId: "d3" },
          confirmationDetails: "The report reads 'Sunita Roa'.",
        },
        { id: "q2-i3", name: "Doctor's notes", description: "Why surgery is advised now.", status: "missing", attachment: null, confirmationDetails: null },
      ],
      reply: {
        draftText:
          "Dear TPA One team,\n\nThank you for your query. We are sending the signed consent form with this reply. The corrected blood report and the doctor's notes explaining the need for surgery will follow once they are confirmed by the treating doctor.\n\nRegards,\nPune Pilot Hospital A",
        currentStep: "drafted",
        medicalReviewStatus: "pending",
        internalReviewStatus: "pending",
        sentAt: null,
      },
    },
    {
      id: "q3",
      queryNumber: 3,
      payerName: "TPA One",
      type: "administrative",
      reference: "TPA-Q-88540",
      receivedAt: "2026-12-07T09:30:00",
      deadlineAt: at(now, 3 * 24 * 60 + 40),
      originalText: "Please confirm the patient's identity proof and send the corrected itemised invoice.",
      hospitalMinutes: 45,
      hospitalTimeAuto: false,
      insurerMinutes: null,
      assignedTo: { name: "Asha Verma", role: "claims executive" },
      status: "open",
      items: [
        { id: "q3-i1", name: "Patient ID proof", description: "Government photo ID.", status: "done", attachment: { fileName: "patient-id-proof.jpg", documentId: "d7" }, confirmationDetails: null },
        { id: "q3-i2", name: "Corrected itemised invoice", description: "Invoice with the revised room charges.", status: "missing", attachment: null, confirmationDetails: null },
      ],
      reply: {
        draftText: "Dear TPA One team,\n\nThe patient's identity proof is attached. The corrected itemised invoice will be shared as soon as billing has reissued it.\n\nRegards,\nPune Pilot Hospital A",
        currentStep: "internal_review",
        medicalReviewStatus: "not_required",
        internalReviewStatus: "in_review",
        sentAt: null,
      },
    },
  ];
}
