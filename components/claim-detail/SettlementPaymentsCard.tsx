"use client";

import { useState } from "react";
import { toast } from "sonner";
import ImagePreview from "@/components/ImagePreview";
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AutoBadge } from "./QueryParts";
import { documentOpenMode } from "./ClaimDocumentsCard";
import { NO_PAYMENT_MESSAGE, PAYMENT_FOOTER, PAYMENT_NOTE } from "@/lib/settlement";
import { formatDate, formatRs, textOrNotSet } from "@/lib/format";
import type { AdviceDocument, SettlementPayment } from "@/types/claimSettlement";

/** Payments the insurer made. One payment can cover many claims; the amount is this claim's share. */
export default function SettlementPaymentsCard({ payments }: { payments: SettlementPayment[] }) {
  const [preview, setPreview] = useState<{ url: string; name: string } | null>(null);

  /** Opens the advice the way the Documents tab opens a paper: images in the preview, other files in a new tab. */
  const view = (advice: AdviceDocument) => {
    const mode = documentOpenMode({ id: advice.id, fileName: advice.fileName, url: advice.url, stage: "DISCHARGE", documentType: "Payment advice", date: null });
    if (mode === "image") setPreview({ url: advice.url as string, name: advice.fileName });
    else if (mode === "tab") window.open(advice.url as string, "_blank", "noopener");
    else toast.info("This is a sample document. It opens once the Claim API provides file links.");
  };

  return (
    <section aria-labelledby="payments-heading" className="rounded-xl border bg-card p-4 shadow-card md:p-5">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <h2 id="payments-heading" className="flex items-center gap-2 text-base font-semibold text-foreground">
          Payment received <AutoBadge />
        </h2>
        <p className="text-xs text-muted-foreground">{PAYMENT_NOTE}</p>
      </div>

      <div className="mt-3">
        <Table>
          <TableHeader className="bg-transparent text-muted-foreground">
            <TableRow className="hover:bg-transparent">
              <TableHead>Date</TableHead>
              <TableHead>Bank reference</TableHead>
              <TableHead>Advice</TableHead>
              <TableHead>Also covers</TableHead>
              <TableHead className="text-right">Amount</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {payments.length === 0 ? (
              <TableEmpty colSpan={5}>{NO_PAYMENT_MESSAGE}</TableEmpty>
            ) : (
              payments.map((payment) => (
                <TableRow key={payment.id} data-payment={payment.id}>
                  <TableCell className="whitespace-nowrap">{formatDate(payment.receivedAt)}</TableCell>
                  <TableCell className="whitespace-nowrap">{textOrNotSet(payment.bankReference)}</TableCell>
                  <TableCell>
                    {payment.advice ? (
                      <button
                        type="button"
                        onClick={() => view(payment.advice!)}
                        aria-label={`View ${payment.advice.fileName}`}
                        className="focus-ring rounded text-sm text-link underline outline-none"
                      >
                        {payment.advice.fileName}
                      </button>
                    ) : (
                      textOrNotSet(null)
                    )}
                  </TableCell>
                  <TableCell className="whitespace-normal break-words">{payment.alsoCovers.length > 0 ? payment.alsoCovers.join(", ") : "None"}</TableCell>
                  <TableCell className="whitespace-nowrap text-right tabular-nums">{formatRs(payment.amount)}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <p className="mt-3 text-xs text-muted-foreground sm:text-sm">{PAYMENT_FOOTER}</p>
      <ImagePreview open={!!preview} onClose={() => setPreview(null)} file={preview?.url} documentName={preview?.name} />
    </section>
  );
}
