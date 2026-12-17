"use client";

import { useRef, useState } from "react";
import type { ChangeEvent } from "react";
import { AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusChip } from "@/components/ui/status-chip";
import { AiBadge } from "./QueryParts";
import { COMMENT_FILE_ACCEPT, checkCommentFiles } from "@/lib/commentAttachments";
import { ITEM_STATUS_LABELS, itemsSummary } from "@/lib/claimQuery";
import type { ActionError, Busy } from "./useClaimQueries";
import type { QueryItem } from "@/types/claimQuery";

type Props = {
  items: QueryItem[];
  /** an answered query: no buttons */
  readOnly?: boolean;
  busy?: Busy;
  error?: ActionError;
  onAttach: (itemId: string, file: File) => Promise<boolean>;
  onConfirm: (itemId: string) => Promise<boolean>;
};

/** Second line of a row: the file and, for a "check" item, why a person must confirm it. */
export function itemDetail(item: QueryItem): string | null {
  const file = item.attachment?.fileName;
  if (item.status === "check") return [file, item.confirmationDetails].filter(Boolean).join(" · ") || null;
  if (item.status === "done") return file ? (item.confirmedBy ? `${file} · Confirmed by ${item.confirmedBy}` : file) : null;
  return null;
}

export default function QueryItemsCard({ items, readOnly = false, busy = null, error = null, onAttach, onConfirm }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const target = useRef<string | null>(null);
  const [fileError, setFileError] = useState<{ itemId: string; message: string } | null>(null);
  const working = busy !== null;

  const choose = (itemId: string) => {
    target.current = itemId;
    setFileError(null);
    input.current?.click();
  };

  const onPick = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    const itemId = target.current;
    if (!file || !itemId) return;
    const { errors } = checkCommentFiles([file]);
    if (errors.length > 0) return setFileError({ itemId, message: errors[0] });
    void onAttach(itemId, file);
  };

  return (
    <section aria-labelledby="items-heading" className="rounded-xl border bg-card p-4 shadow-card md:p-5">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <h2 id="items-heading" className="flex items-center gap-2 text-base font-semibold text-foreground">
          What the insurer asked for <AiBadge />
        </h2>
        <p className="text-xs text-muted-foreground">The items are read from the insurer&apos;s letter. A person checks them.</p>
      </div>

      <input ref={input} type="file" accept={COMMENT_FILE_ACCEPT} className="sr-only" tabIndex={-1} aria-hidden="true" onChange={onPick} />

      <ul className="mt-3 divide-y">
        {items.map((item) => {
          const detail = itemDetail(item);
          const rowError = fileError?.itemId === item.id ? fileError.message : error?.itemId === item.id ? error.message : null;
          const attaching = busy?.action === "attach" && busy.itemId === item.id;
          const confirming = busy?.action === "confirm" && busy.itemId === item.id;
          return (
            <li key={item.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
              <div className="min-w-0">
                <p className="break-words text-sm font-bold text-foreground">{item.name}</p>
                {item.description && <p className="break-words text-xs text-muted-foreground">{item.description}</p>}
                {detail && <p className="mt-1 break-words text-xs text-foreground">{detail}</p>}
                {rowError && (
                  <p role="alert" className="mt-1 flex items-start gap-1 break-words text-xs text-critical-text">
                    <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                    {rowError}
                  </p>
                )}
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">
                <StatusChip tone={item.status === "done" ? "success" : "warning"} label={ITEM_STATUS_LABELS[item.status]} showIcon={false} />
                {!readOnly && item.status === "missing" && (
                  <Button type="button" variant="outline" size="sm" loading={attaching} disabled={working} onClick={() => choose(item.id)}>
                    Attach file
                  </Button>
                )}
                {!readOnly && item.status === "check" && (
                  <Button type="button" size="sm" loading={confirming} disabled={working} onClick={() => void onConfirm(item.id)}>
                    Hospital confirms
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      <p aria-live="polite" className="mt-2 text-xs text-muted-foreground sm:text-sm">
        {itemsSummary(items)}
      </p>
    </section>
  );
}
