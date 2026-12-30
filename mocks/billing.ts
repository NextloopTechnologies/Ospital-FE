// Mock config and demo data for OPD Check-in and bill.
import { toDateKey } from "@/lib/appointments";
import type { PayerCategory, VisitType } from "@/types/appointments";
import type { Bill, PaymentMode, Refund, Shift } from "@/types/billing";

export const PAYMENT_MODE_LABEL: Record<PaymentMode, string> = { cash: "Cash", card: "Card", upi: "UPI" };

export const FOLLOW_UP_DAYS = 7;

export const CLERK = "Ravi S.";

export const REFUND_APPROVER_ROLES = ["HOSPITAL_MANAGER", "ADMIN", "SUPER_ADMIN"];

type FeeByVisit = Record<VisitType, number>;

const fees = (newFee: number, followUp: number): FeeByVisit => ({ new: newFee, "follow-up": followUp });

const TARIFF: Record<string, { cash: FeeByVisit; insured: FeeByVisit }> = {
  "doc-meera": { cash: fees(500, 300), insured: fees(600, 400) },
  "doc-sneha": { cash: fees(400, 250), insured: fees(500, 300) },
  "doc-anil": { cash: fees(450, 300), insured: fees(550, 350) },
  "doc-rahul": { cash: fees(500, 350), insured: fees(600, 450) },
};

export function tariffFor(doctorId: string, payer: PayerCategory, visitType: VisitType): { tariff: string; amount: number | null } {
  if (payer === "government") return { tariff: "PM-JAY, state scheme, CGHS", amount: null };
  const row = payer === "cash" ? "cash" : "insured";
  const amount = TARIFF[doctorId]?.[row][visitType];
  if (amount === undefined) throw new Error("No fee is set for this doctor.");
  return { tariff: row === "cash" ? "Cash" : "Insurer, TPA, corporate", amount };
}

export const buildTokenCounters = (): Record<string, { prefix: string; last: number; waiting: number }> => ({
  "doc-meera": { prefix: "A", last: 5, waiting: 3 },
  "doc-sneha": { prefix: "B", last: 8, waiting: 4 },
  "doc-anil": { prefix: "C", last: 0, waiting: 0 },
  "doc-rahul": { prefix: "D", last: 3, waiting: 1 },
});

export const LAST_BILL_NUMBER = 4512;
export const LAST_RECEIPT_NUMBER = 22873;

export const daysAgo = (days: number) => {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return toDateKey(date);
};

export const buildDemoBills = (): Bill[] => [
  {
    id: "B-OPD-04512",
    date: daysAgo(5),
    patientId: "PN-20460",
    patientName: "Ganesh More",
    doctorId: "doc-meera",
    doctorName: "Dr. Meera Joshi",
    lines: [
      { id: "1", label: "Consultation, Dr. Meera Joshi (new)", source: "Check-in", amount: 500 },
      { id: "2", label: "X-ray knee", source: "test ordered in consultation", auto: true, amount: 600 },
      { id: "3", label: "Paid UPI · receipt R-22871", source: "Payment", amount: -500 },
    ],
    receipts: [{ id: "R-22871", mode: "upi", amount: 500 }],
  },
  {
    id: "B-OPD-04508",
    date: daysAgo(0),
    patientId: "PN-20455",
    patientName: "Vikas Jagtap",
    doctorId: "doc-meera",
    doctorName: "Dr. Meera Joshi",
    lines: [
      { id: "1", label: "Consultation, Dr. Meera Joshi (new)", source: "Check-in", amount: 500 },
      { id: "2", label: "Paid Cash · receipt R-22860", source: "Payment", amount: -500 },
    ],
    receipts: [{ id: "R-22860", mode: "cash", amount: 500, refundWaiting: true }],
  },
  {
    id: "B-OPD-04503",
    date: daysAgo(0),
    patientId: "PN-20441",
    patientName: "Neeta Kale",
    doctorId: "doc-rahul",
    doctorName: "Dr. Rahul Patil",
    lines: [
      { id: "1", label: "Consultation, Dr. Rahul Patil (new)", source: "Check-in", amount: 600 },
      { id: "2", label: "Paid Card · receipt R-22855", source: "Payment", amount: -600 },
    ],
    receipts: [{ id: "R-22855", mode: "card", amount: 600, refundWaiting: true }],
  },
];

export const buildDemoRefunds = (): Refund[] => [
  { id: "refund-1", billId: "B-OPD-04508", receiptId: "R-22860", patientName: "Vikas Jagtap", mode: "cash", amount: 500, reason: "Patient left before the consultation", askedBy: "Pooja K.", status: "waiting" },
  { id: "refund-2", billId: "B-OPD-04503", receiptId: "R-22855", patientName: "Neeta Kale", mode: "card", amount: 600, reason: "Charged the wrong fee", askedBy: "Ravi S.", status: "waiting" },
];

export const buildDemoShift = (): Shift => ({
  clerk: `${CLERK} (BIL)`,
  date: daysAgo(0),
  received: { cash: 18400, card: 6300, upi: 21700 },
  cashRefunds: 0,
});
