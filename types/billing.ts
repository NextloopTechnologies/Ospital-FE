import type { PayerCategory, VisitType } from "@/types/appointments";

export type PaymentMode = "cash" | "card" | "upi";

/** The consultation fee from the tariff; a null amount means the payer's scheme covers the visit. */
export type VisitFee = {
  tariff: string;
  amount: number | null;
  visitType: VisitType;
  lastVisit: string | null;
  followUpDays: number;
};

/** Payments and waivers are negative, so the lines add up to the amount due. */
export type BillLine = { id: string; label: string; source: string; auto?: boolean; amount: number };

export type Receipt = { id: string; mode: PaymentMode; amount: number; refunded?: number; refundWaiting?: boolean };

export type Bill = {
  id: string;
  date: string;
  patientId: string;
  patientName: string;
  doctorId: string;
  doctorName: string;
  lines: BillLine[];
  receipts: Receipt[];
  waived?: boolean;
  final?: boolean;
};

export type CheckInRequest = {
  patientId: string;
  doctorId: string;
  payer: PayerCategory;
  /** Ignored when there is no fee. */
  payment: PaymentMode | "waive";
  waiveReason: string;
};

export type Token = { number: string; room: string; waitMinutes: number };

export type CheckInResult = { token: Token; bill: Bill };

export type Refund = {
  id: string;
  billId: string;
  receiptId: string;
  patientName: string;
  mode: PaymentMode;
  amount: number;
  reason: string;
  askedBy: string;
  status: "waiting" | "approved" | "rejected";
  decidedOn?: string;
};

export type Shift = {
  clerk: string;
  date: string;
  received: Record<PaymentMode, number>;
  cashRefunds: number;
  closed?: { counted: number; note: string };
};
