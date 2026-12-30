// For the real API, implement BillingService and change the assignment below.
import type { AppointmentsOptions } from "@/services/appointments";
import { mockBillingService } from "@/services/billing.mock";
import type { PayerCategory } from "@/types/appointments";
import type { Bill, CheckInRequest, CheckInResult, PaymentMode, Refund, Shift, VisitFee } from "@/types/billing";

export interface BillingService {
  /** Without a patient the visit counts as new. */
  getFee(visit: { patientId: string | null; doctorId: string; payer: PayerCategory }, options?: AppointmentsOptions): Promise<VisitFee>;
  /** Makes the visit, the token and the bill together, and marks today's booking with this doctor arrived. */
  checkIn(request: CheckInRequest): Promise<CheckInResult>;
  getBills(options?: AppointmentsOptions): Promise<Bill[]>;
  takePayment(billId: string, mode: PaymentMode): Promise<Bill>;
  finaliseBill(billId: string): Promise<Bill>;
  askRefund(billId: string, receiptId: string, amount: number, reason: string): Promise<Refund>;
  getRefunds(options?: AppointmentsOptions): Promise<Refund[]>;
  decideRefund(refundId: string, decision: "approved" | "rejected"): Promise<Refund>;
  getShift(options?: AppointmentsOptions): Promise<Shift>;
  closeShift(counted: number, note: string): Promise<Shift>;
}

export const billingService: BillingService = mockBillingService;
