"use client";

import { useCallback, useRef, useState } from "react";
import { claimSettlementService, type ClaimSettlementService } from "@/services/claimSettlement";
import { checkSelection } from "@/lib/documents";
import { PAYMENT_ADVICE_STAGE, PAYMENT_ADVICE_TYPE } from "@/lib/settlement";
import type { ClaimDocument, DocumentStage } from "@/types/claimDetail";

type Options = {
  /** the Documents tab's upload, so the advice becomes a claim document like any other */
  uploadDocument: (file: File, stage: DocumentStage, documentType: string) => Promise<ClaimDocument>;
  service?: ClaimSettlementService;
};

/**
 * Uploads the payment advice and records it on the settlement. The page holds this, so switching tabs during an upload
 * cannot start a second one. `version` goes up after each success, and the Settlement tab reads its data again.
 */
export function usePaymentAdvice(claimId: string, options: Options) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const busyRef = useRef(false);
  // a file that uploaded but was not recorded is not uploaded a second time
  const uploaded = useRef<{ key: string; document: ClaimDocument } | null>(null);
  const latest = useRef(options);
  latest.current = options;

  const upload = useCallback(
    async (file: File) => {
      if (busyRef.current) return false;
      const { errors } = checkSelection([file], []);
      if (errors.length > 0) {
        setError(errors.join(" "));
        return false;
      }
      busyRef.current = true;
      setUploading(true);
      setError(null);
      try {
        const key = `${claimId}|${file.name}|${file.size}|${file.lastModified}`;
        if (uploaded.current?.key !== key) {
          uploaded.current = { key, document: await latest.current.uploadDocument(file, PAYMENT_ADVICE_STAGE, PAYMENT_ADVICE_TYPE) };
        }
        const { id, fileName, url } = uploaded.current.document;
        await (latest.current.service ?? claimSettlementService).recordPaymentAdvice(claimId, { id, fileName, url: url ?? null });
        uploaded.current = null;
        setVersion((n) => n + 1);
        return true;
      } catch (e) {
        setError(e instanceof Error && e.message ? e.message : "The payment advice could not be uploaded.");
        return false;
      } finally {
        busyRef.current = false;
        setUploading(false);
      }
    },
    [claimId],
  );

  return { uploading, error, version, upload };
}

export type PaymentAdviceState = ReturnType<typeof usePaymentAdvice>;
