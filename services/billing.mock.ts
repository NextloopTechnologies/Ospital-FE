// Mock billing service, kept in memory; patients and bookings come from the other OPD mock services.
import { amountDue, cashExpected, hasWaitingRefund, refundableAmount } from "@/lib/billing";
import { fromDateKey, toDateKey } from "@/lib/appointments";
import {
  CLERK,
  FOLLOW_UP_DAYS,
  LAST_BILL_NUMBER,
  LAST_RECEIPT_NUMBER,
  PAYMENT_MODE_LABEL,
  buildDemoBills,
  buildDemoRefunds,
  buildDemoShift,
  buildTokenCounters,
  tariffFor,
} from "@/mocks/billing";
import { bookingsToday, doctorOn, mockWait } from "@/services/appointments.mock";
import type { BillingService } from "@/services/billing";
import { recordOf } from "@/services/registration.mock";
import type { PayerCategory } from "@/types/appointments";
import type { Bill, PaymentMode, VisitFee } from "@/types/billing";

let bills = buildDemoBills();
const refunds = buildDemoRefunds();
const shift = buildDemoShift();
let closedShift: typeof shift | null = null;
const tokens = buildTokenCounters();
const visits: { patientId: string; doctorId: string; date: string; token: string }[] = [];
let billNumber = LAST_BILL_NUMBER;
let receiptNumber = LAST_RECEIPT_NUMBER;

const today = () => toDateKey(new Date());

const daysSince = (date: string) => Math.round((fromDateKey(today()).getTime() - fromDateKey(date).getTime()) / 86_400_000);

function feeFor(patientId: string | null, doctorId: string, payer: PayerCategory): VisitFee {
  const patient = patientId ? recordOf(patientId) : null;
  const lastVisit = patient?.seenByDoctorIds.includes(doctorId) ? patient.lastVisit : null;
  const visitType = lastVisit && daysSince(lastVisit) <= FOLLOW_UP_DAYS ? "follow-up" : "new";
  return { ...tariffFor(doctorId, payer, visitType), visitType, lastVisit, followUpDays: FOLLOW_UP_DAYS };
}

function billOf(id: string): Bill {
  const bill = bills.find((b) => b.id === id);
  if (!bill) throw new Error("This bill was not found.");
  return bill;
}

function openBill(id: string): Bill {
  const bill = billOf(id);
  if (bill.final) throw new Error("This bill is finalised. Only a credit note can change it.");
  return bill;
}

function addLine(bill: Bill, line: Omit<Bill["lines"][number], "id">) {
  bill.lines.push({ id: String(bill.lines.length + 1), ...line });
}

function pay(bill: Bill, mode: PaymentMode, amount: number) {
  const id = `R-${++receiptNumber}`;
  bill.receipts.push({ id, mode, amount });
  addLine(bill, { label: `Paid ${PAYMENT_MODE_LABEL[mode]} · receipt ${id}`, source: "Payment", amount: -amount });
  shift.received[mode] += amount;
}

export const mockBillingService: BillingService = {
  async getFee({ patientId, doctorId, payer }, options) {
    await mockWait(options?.signal);
    return feeFor(patientId, doctorId, payer);
  },

  async checkIn({ patientId, doctorId, payer, payment, waiveReason }) {
    await mockWait();
    const date = today();
    const patient = recordOf(patientId);
    const doctor = doctorOn(doctorId, date);
    if (!doctor.session) throw new Error(`${doctor.name} is on leave today.`);
    const earlier = visits.find((v) => v.patientId === patientId && v.doctorId === doctorId && v.date === date);
    if (earlier) throw new Error(`${patient.name} already has token ${earlier.token} with ${doctor.name} today.`);

    const { amount, visitType } = feeFor(patientId, doctorId, payer);
    const waived = !!amount && payment === "waive";
    if (waived && !waiveReason.trim()) throw new Error("Enter the reason for waiving the fee.");
    const counter = tokens[doctorId];
    const token = `${counter.prefix}-${String(++counter.last).padStart(2, "0")}`;
    const waitMinutes = counter.waiting++ * doctor.session.slotMinutes;
    visits.push({ patientId, doctorId, date, token });

    const booking = bookingsToday(patientId).find((a) => a.doctorId === doctorId && a.status === "booked");
    if (booking) booking.status = "arrived";

    const bill: Bill = {
      id: `B-OPD-${String(++billNumber).padStart(5, "0")}`,
      date,
      patientId,
      patientName: patient.name,
      doctorId,
      doctorName: doctor.name,
      lines: [],
      receipts: [],
    };
    addLine(bill, { label: `Consultation, ${doctor.name} (${visitType})`, source: "Check-in", amount: amount ?? 0 });
    if (waived) {
      bill.waived = true;
      addLine(bill, { label: "Fee waived", source: `Waiver · ${waiveReason.trim()}`, amount: -amount });
    } else if (amount && payment !== "waive") {
      pay(bill, payment, amount);
    }
    bills = [bill, ...bills];
    return structuredClone({ token: { number: token, room: doctor.session.room, waitMinutes }, bill });
  },

  async getBills(options) {
    await mockWait(options?.signal);
    return structuredClone(bills);
  },

  async takePayment(billId, mode) {
    await mockWait();
    const bill = openBill(billId);
    const due = amountDue(bill);
    if (due <= 0) throw new Error("Nothing is due on this bill.");
    pay(bill, mode, due);
    return structuredClone(bill);
  },

  async finaliseBill(billId) {
    await mockWait();
    const bill = openBill(billId);
    if (amountDue(bill) !== 0) throw new Error("Finalise the bill once the amount due is zero.");
    if (hasWaitingRefund(bill)) throw new Error("A refund on this bill is waiting for approval.");
    bill.final = true;
    return structuredClone(bill);
  },

  async askRefund(billId, receiptId, amount, reason) {
    await mockWait();
    const bill = openBill(billId);
    const receipt = bill.receipts.find((r) => r.id === receiptId);
    if (!receipt) throw new Error("This receipt was not found.");
    if (receipt.refundWaiting) throw new Error("A refund on this receipt is waiting for approval.");
    if (!(amount > 0 && amount <= refundableAmount(receipt))) throw new Error("The amount is more than can be refunded on this receipt.");
    if (!reason.trim()) throw new Error("Enter the reason for the refund.");
    receipt.refundWaiting = true;
    const refund = {
      id: `refund-${refunds.length + 1}`,
      billId,
      receiptId,
      patientName: bill.patientName,
      mode: receipt.mode,
      amount,
      reason: reason.trim(),
      askedBy: CLERK,
      status: "waiting" as const,
    };
    refunds.push(refund);
    return structuredClone(refund);
  },

  async getRefunds(options) {
    await mockWait(options?.signal);
    return structuredClone(refunds);
  },

  async decideRefund(refundId, decision) {
    await mockWait();
    const refund = refunds.find((r) => r.id === refundId);
    if (refund?.status !== "waiting") throw new Error("This refund was already decided.");
    const { billId, receiptId, amount, mode, reason } = refund;
    const bill = billOf(billId);
    const receipt = bill.receipts.find((r) => r.id === receiptId)!;
    refund.status = decision;
    refund.decidedOn = today();
    receipt.refundWaiting = false;
    if (decision === "rejected") return structuredClone(refund);
    receipt.refunded = (receipt.refunded ?? 0) + amount;
    addLine(bill, { label: `Charge reversed · ${reason}`, source: "Refund", amount: -amount });
    addLine(bill, { label: `Refund paid ${PAYMENT_MODE_LABEL[mode]} · receipt ${receiptId}`, source: "Refund", amount });
    if (mode === "cash") shift.cashRefunds += amount;
    return structuredClone(refund);
  },

  async getShift(options) {
    await mockWait(options?.signal);
    return structuredClone(closedShift ?? shift);
  },

  async closeShift(counted, note) {
    await mockWait();
    if (closedShift) throw new Error("This shift is already closed.");
    if (counted !== cashExpected(shift) && !note.trim()) throw new Error("Add a note when the count does not match.");
    closedShift = structuredClone({ ...shift, closed: { counted, note: note.trim() } });
    return structuredClone(closedShift);
  },
};
