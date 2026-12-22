// MOCK data for the Discharge tab. Replace by mapping the Discharge API response into `DischargeData`.
// The papers are references to the claim's own documents (see mocks/claimDetail.ts), not copies.
import { evaluateChecks, insurerDeadline } from "@/lib/discharge";
import { formatDate, formatReceived } from "@/lib/format";
import type { DischargeCheck, DischargeData, FinalBill } from "@/types/claimDischarge";

const HOUR = 3_600_000;

/** Bill by head. The total is worked out from these, never stored: 2,96,400 against 2,80,000 approved. */
export const DEMO_BILL: FinalBill = {
  approvedAmount: 280000,
  heads: [
    { key: "room", label: "Room", detail: "semi-private, 5 days", amount: 40000 },
    { key: "theatre", label: "Theatre", detail: null, amount: 62000 },
    { key: "professional_fees", label: "Professional fees", detail: null, amount: 70000 },
    { key: "medicines", label: "Medicines", detail: null, amount: 38400 },
    { key: "consumables", label: "Consumables and implants", detail: null, amount: 54000 },
    { key: "investigations", label: "Investigations", detail: null, amount: 18000 },
    { key: "other", label: "Other", detail: null, amount: 14000 },
  ],
};

const NAME_NOTE = "blood-report.pdf reads “Sunita Roa”.";

const demoChecks = (): DischargeCheck[] => [
  {
    key: "discharge_summary",
    status: "pass",
    document: { id: "dis-d1", fileName: "discharge-summary-signed.pdf" },
    confirmedBy: null,
    note: null,
    detail: `Signed by Dr. Anil Kale on ${formatReceived("2026-12-05T11:05:00")}. Papers are never edited.`,
  },
  { key: "final_bill", status: "pass", document: { id: "dis-d2", fileName: "final-bill.xlsx" }, confirmedBy: null, note: null, detail: "final-bill.xlsx, 5 lines read." },
  { key: "operation_notes", status: "fail", document: null, confirmedBy: null, note: null, detail: "TPA One asks for them with this procedure." },
  { key: "patient_name", status: "check", document: null, confirmedBy: null, note: NAME_NOTE, detail: null },
  { key: "bill_vs_approved", status: "check", document: null, confirmedBy: null, note: null, detail: null },
  { key: "consent", status: "pass", document: { id: "d11", fileName: "consent-form.pdf" }, confirmedBy: null, note: null, detail: `Signed ${formatDate("2026-11-28")}.` },
];

/**
 * The state in the design: papers ready, one failed check (operation notes) and two to check, nothing sent. The
 * hospital preparation time and the doctor come with the discharge; the clock has not started.
 */
export function buildDemoDischarge(): DischargeData {
  const data: DischargeData = {
    step: "papers_ready",
    treatingDoctor: "Dr. Anil Kale",
    preparationMinutes: 65,
    insurerLimitMinutes: 180,
    sentAt: null,
    deadlineAt: null,
    checks: demoChecks(),
    bill: structuredClone(DEMO_BILL),
    override: null,
  };
  return { ...data, checks: evaluateChecks(data) };
}

/**
 * The states the tab can be in, picked by a claim id that starts with the scenario name (for demos and tests):
 * all-pass, override, sent, sent-soon, sent-overdue, final-approval, claim-submitted, paid, empty (no discharge).
 * Any other id gives the demo state. Ids ending in "-error" only change the service.
 */
export function buildDischargeScenario(claimId: string, now: Date = new Date()): DischargeData | null {
  const is = (name: string) => claimId.startsWith(`scenario-${name}`);
  if (is("empty")) return null;
  const data = buildDemoDischarge();
  const attachNotes = () => {
    const notes = data.checks.find((c) => c.key === "operation_notes")!;
    notes.document = { id: "dis-d3", fileName: "operation-notes.pdf" };
    notes.detail = null;
    data.checks.find((c) => c.key === "patient_name")!.confirmedBy = "Hospital";
  };
  const sentAgo = (hours: number) => {
    attachNotes();
    data.sentAt = new Date(now.getTime() - hours * HOUR).toISOString();
    data.deadlineAt = insurerDeadline(data.sentAt, data.insurerLimitMinutes);
    data.step = "sent";
  };

  if (is("all-pass")) attachNotes();
  else if (is("override")) {
    data.override = {
      reason: "The operation notes are with the surgeon and will be uploaded tomorrow.",
      by: { name: "Meera Iyer", role: "HOSPITAL_MANAGER" },
      at: now.toISOString(),
      coveredKeys: ["operation_notes"],
    };
  } else if (is("sent-soon")) sentAgo(2.5);
  else if (is("sent-overdue")) sentAgo(3.5);
  else if (is("sent")) sentAgo(0.5);
  else if (is("final-approval")) {
    sentAgo(1);
    data.step = "final_approval";
  } else if (is("claim-submitted")) {
    sentAgo(2);
    data.step = "claim_submitted";
  } else if (is("paid")) {
    sentAgo(5);
    data.step = "paid";
  }
  return { ...data, checks: evaluateChecks(data) };
}
