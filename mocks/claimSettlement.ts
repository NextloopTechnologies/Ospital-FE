// MOCK settlement data for the Settlement tab. Used only by services/claimSettlement.mock.ts, never by a component.
// Test ids pick a starting state: "scenario-no-payment", "scenario-overdue", "scenario-decided", "scenario-closed",
// "scenario-no-deductions", "scenario-multi" (two payments). Any other id gets the demo claim.
import { calculateFee } from "@/lib/settlement";
import type { Deduction, SettlementData, SettlementPayment } from "@/types/claimSettlement";

const iso = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const daysBefore = (now: Date, days: number) => {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  d.setDate(d.getDate() - days);
  return iso(d);
};
/** the most recent Monday to Friday on or before `now`, so a deduction made "today" is never already late */
const lastWorkingDay = (now: Date) => {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() - 1);
  return iso(d);
};

const PAYMENT: SettlementPayment = {
  id: "pay-1",
  receivedAt: "2026-12-08",
  bankReference: "UTR 6120458831",
  advice: { id: "adv-1", fileName: "advice-0412.pdf", url: null },
  alsoCovers: ["CLM-2026-0398", "CLM-2026-0401"],
  amount: 240000,
};

const demoDeductions = (receivedAt: string): Deduction[] => [
  { id: "ded-1", reason: "Non-payable items", amount: 16400, auto: false, receivedAt, preventableBy: "hospital", decision: "undecided" },
  { id: "ded-2", reason: "Room-rent proportion", amount: 24000, auto: false, receivedAt, preventableBy: "not_preventable", decision: "undecided" },
  { id: "ded-3", reason: "Co-payment or limit", amount: 14000, auto: false, receivedAt, preventableBy: "not_preventable", decision: "undecided" },
  { id: "ded-4", reason: "Tax deducted at source (TDS)", amount: 2000, auto: true, receivedAt, preventableBy: "not_preventable", decision: "accepted" },
];

export function buildDemoSettlement(now: Date = new Date()): SettlementData {
  return {
    claimed: 296400,
    approved: 280000,
    payments: [{ ...PAYMENT }],
    deductions: demoDeductions(lastWorkingDay(now)),
    dischargedAt: "2026-10-04",
    submittedAt: "2026-10-06", // 2 days after discharge
    fee: calculateFee({ amountPaid: 240000, cap: 499, percent: 5 }),
    closedAt: null,
  };
}

/** The first payment is the 8 Dec one; the insurer's 31 days run from submission to it. */
export function buildSettlementScenario(claimId: string, now: Date = new Date()): SettlementData {
  const data = buildDemoSettlement(now);
  if (claimId.startsWith("scenario-no-payment")) {
    data.payments = [];
    data.fee = calculateFee({ amountPaid: 0, cap: 499, percent: 5 });
  }
  if (claimId.startsWith("scenario-multi")) {
    data.payments = [
      { ...PAYMENT, amount: 150000 },
      { id: "pay-2", receivedAt: "2026-12-12", bankReference: "UTR 6120999104", advice: { id: "adv-2", fileName: "advice-0415.pdf", url: null }, alsoCovers: [], amount: 90000 },
    ];
  }
  if (claimId.startsWith("scenario-overdue")) data.deductions = demoDeductions(daysBefore(now, 14));
  if (claimId.startsWith("scenario-decided")) {
    data.deductions.forEach((d, i) => (d.decision = i === 1 ? "disputed" : "accepted"));
  }
  if (claimId.startsWith("scenario-no-deductions")) data.deductions = [];
  if (claimId.startsWith("scenario-closed")) {
    data.deductions.forEach((d) => (d.decision = "accepted"));
    data.closedAt = now.toISOString();
  }
  return data;
}
