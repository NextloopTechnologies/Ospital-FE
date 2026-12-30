import type { StatusTone } from "@/components/ui/status-chip";
import { formatDate, formatRs } from "@/lib/format";
import type { Bill, Shift, VisitFee } from "@/types/billing";

export const signedRs = (amount: number) => (amount < 0 ? `− ${formatRs(-amount)}` : formatRs(amount));

export const amountDue = (bill: Bill) => bill.lines.reduce((sum, line) => sum + line.amount, 0);

export function billStatus(bill: Bill): { label: string; tone: StatusTone } {
  if (bill.final) return { label: "Finalised", tone: "neutral" };
  if (amountDue(bill) > 0) return { label: "Amount due", tone: "pending" };
  if (bill.waived) return { label: "Waived", tone: "info" };
  if (bill.receipts.length === 0) return { label: "No fee", tone: "info" };
  return bill.receipts.every((r) => r.refund === "approved") ? { label: "Refunded", tone: "neutral" } : { label: "Paid", tone: "success" };
}

export const refundableReceipts = (bill: Bill) => (bill.final ? [] : bill.receipts.filter((r) => !r.refund));

export const hasWaitingRefund = (bill: Bill) => bill.receipts.some((r) => r.refund === "waiting");

export function visitTypeReason({ visitType, lastVisit, followUpDays }: VisitFee, doctorName: string): string {
  if (!lastVisit) return "No earlier visit with this doctor in the follow-up window.";
  const visit = `Last visit with ${doctorName} was ${formatDate(lastVisit)}`;
  return visitType === "follow-up"
    ? `${visit}, inside the ${followUpDays}-day window. The follow-up fee applies without asking.`
    : `${visit}, outside the ${followUpDays}-day window. The new visit fee applies.`;
}

export const cashExpected = (shift: Shift) => shift.received.cash - shift.cashRefunds;

export function varianceText(variance: number): string {
  if (variance === 0) return "The count matches the cash expected.";
  return `${formatRs(Math.abs(variance))} ${variance < 0 ? "short" : "over"}. Add a note to close the shift.`;
}
