import { signedRs } from "@/lib/billing";
import { formatDate, formatRs } from "@/lib/format";
import { PAYMENT_MODE_LABEL } from "@/mocks/billing";
import type { CheckInResult } from "@/types/billing";

const slipText = ({ token, bill }: CheckInResult) =>
  [
    `TOKEN ${token.number}`,
    `${bill.doctorName} · Room ${token.room}`,
    `${bill.patientName} · ${bill.patientId}`,
    formatDate(bill.date),
    "",
    `OPD bill ${bill.id}`,
    ...bill.lines.filter((line) => line.source !== "Payment").map((line) => `${line.label}: ${signedRs(line.amount)}`),
    ...bill.receipts.map((r) => `Receipt ${r.id} · ${PAYMENT_MODE_LABEL[r.mode]} · ${formatRs(r.amount)}`),
  ].join("\n");

export function printSlip(result: CheckInResult) {
  const frame = document.createElement("iframe");
  frame.title = "Token slip and receipt";
  frame.className = "fixed size-0 border-0";
  document.body.append(frame);
  const slip = frame.contentWindow;
  if (!slip) return frame.remove();
  const text = slip.document.createElement("pre");
  text.textContent = slipText(result);
  slip.document.body.append(text);
  slip.addEventListener("afterprint", () => frame.remove());
  setTimeout(() => slip.print());
}
