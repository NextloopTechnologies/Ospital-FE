"use client";

import { useRef, useState } from "react";
import type { ChangeEvent } from "react";
import { toast } from "sonner";
import { AlertCircle } from "lucide-react";
import ImagePreview from "@/components/ImagePreview";
import { Button } from "@/components/ui/button";
import { StatusChip } from "@/components/ui/status-chip";
import { AiBadge, AutoBadge } from "./QueryParts";
import { documentOpenMode } from "./ClaimDocumentsCard";
import {
  CHECKS_FOOTER,
  CHECK_ACTION_LABELS,
  CHECK_DEFS,
  CHECK_STATUS_LABELS,
  checkAction,
  checksSummaryText,
  describeCheck,
  overrideLine,
} from "@/lib/discharge";
import { COMMENT_FILE_ACCEPT, checkCommentFiles } from "@/lib/commentAttachments";
import type { DischargeBusy, DischargeError } from "./useDischarge";
import type { ClaimDocument } from "@/types/claimDetail";
import type { CheckKey, DischargeCheck, DischargeData } from "@/types/claimDischarge";

const TONES = { pass: "success", fail: "failed", check: "warning" } as const;

type Props = {
  data: DischargeData;
  /** the claim's own documents: View opens the one a check points at */
  documents: ClaimDocument[];
  busy?: DischargeBusy;
  error?: DischargeError;
  onAttach: (key: CheckKey, file: File) => Promise<boolean>;
  onConfirm: (key: CheckKey) => Promise<boolean>;
};

/** The six automatic checks. A row shows the result and the one action that fits it. The papers are never edited. */
export default function DischargeChecksCard({ data, documents, busy = null, error = null, onAttach, onConfirm }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const target = useRef<CheckKey | null>(null);
  const [fileError, setFileError] = useState<{ key: CheckKey; message: string } | null>(null);
  const [preview, setPreview] = useState<{ url: string; name: string } | null>(null);
  const sent = data.sentAt !== null;
  const working = busy !== null;

  const choose = (key: CheckKey) => {
    target.current = key;
    setFileError(null);
    input.current?.click();
  };

  const onPick = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    const key = target.current;
    if (!file || !key) return;
    const { errors } = checkCommentFiles([file]);
    if (errors.length > 0) return setFileError({ key, message: errors[0] });
    void onAttach(key, file);
  };

  /** Opens the paper the way the Documents tab does: images in the preview, other files in a new tab. */
  const view = (check: DischargeCheck) => {
    if (!check.document) return;
    const doc = documents.find((d) => d.id === check.document!.id);
    const mode = doc ? documentOpenMode(doc) : "unavailable";
    if (doc && mode === "image") setPreview({ url: doc.url as string, name: doc.fileName });
    else if (doc && mode === "tab") window.open(doc.url as string, "_blank", "noopener");
    else toast.info("This is a sample document. It opens once the Claim API provides file links.");
  };

  return (
    <section aria-labelledby="checks-heading" className="rounded-xl border bg-card p-4 shadow-card md:p-5">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <h2 id="checks-heading" className="flex items-center gap-2 text-base font-semibold text-foreground">
          Check before sending <AutoBadge />
        </h2>
        <p aria-live="polite" data-slot="checks-summary" className="text-xs text-muted-foreground">
          {checksSummaryText(data.checks)}
        </p>
      </div>

      <input ref={input} type="file" accept={COMMENT_FILE_ACCEPT} className="sr-only" tabIndex={-1} aria-hidden="true" onChange={onPick} />

      <ul className="mt-3 divide-y">
        {data.checks.map((check) => {
          const def = CHECK_DEFS[check.key];
          const action = checkAction(check, sent);
          const rowError = fileError?.key === check.key ? fileError.message : error?.key === check.key ? error.message : null;
          const doing = (name: string) => busy?.action === name && busy.key === check.key;
          return (
            <li key={check.key} data-check={check.key} data-status={check.status} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-2 break-words text-sm font-bold text-foreground">
                  {def.name}
                  {def.ai && <AiBadge />}
                </p>
                <p className="break-words text-xs text-muted-foreground">{describeCheck(check, data.bill)}</p>
                {rowError && (
                  <p role="alert" className="mt-1 flex items-start gap-1 break-words text-xs text-critical-text">
                    <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                    {rowError}
                  </p>
                )}
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">
                <StatusChip tone={TONES[check.status]} label={CHECK_STATUS_LABELS[check.status]} showIcon={false} className="rounded-full px-3" />
                {action === "view" && (
                  <Button type="button" variant="outline" size="sm" disabled={working} aria-label={`View ${check.document?.fileName ?? def.name}`} onClick={() => view(check)}>
                    {CHECK_ACTION_LABELS.view}
                  </Button>
                )}
                {action === "add_file" && (
                  <Button type="button" variant="outline" size="sm" loading={doing("attach")} disabled={working} aria-label={`Add file for ${def.name}`} onClick={() => choose(check.key)}>
                    {CHECK_ACTION_LABELS.add_file}
                  </Button>
                )}
                {action === "confirm" && (
                  <Button type="button" size="sm" loading={doing("confirm")} disabled={working} onClick={() => void onConfirm(check.key)}>
                    {CHECK_ACTION_LABELS.confirm}
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      {data.override && (
        <p role="status" data-slot="override-note" className="mt-3 break-words rounded-md bg-warning-bg px-3 py-2 text-xs text-warning-text">
          {overrideLine(data.override)}
        </p>
      )}

      <p className="mt-3 text-xs text-muted-foreground sm:text-sm">{CHECKS_FOOTER}</p>

      <ImagePreview open={!!preview} onClose={() => setPreview(null)} file={preview?.url} documentName={preview?.name} />
    </section>
  );
}
