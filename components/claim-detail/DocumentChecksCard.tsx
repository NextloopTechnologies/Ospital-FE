"use client";

import { AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusChip } from "@/components/ui/status-chip";
import { AiBadge, AutoBadge } from "./QueryParts";
import { BUILD_HELP, NO_DOCUMENTS_MESSAGE } from "@/lib/documents";
import type { LoadStatus } from "./useClaimDocuments";
import type { ClaimDocument } from "@/types/claimDetail";
import type { CheckStatus, ClaimFile, DocumentCheck } from "@/types/claimDocuments";

const CHIPS: Record<CheckStatus, { label: string; tone: "warning" | "success" }> = {
  missing: { label: "Missing", tone: "warning" },
  check: { label: "Check", tone: "warning" },
  ready: { label: "Ready", tone: "success" },
};

type Props = {
  checks: DocumentCheck[];
  status: LoadStatus;
  documents: ClaimDocument[];
  claimFile: ClaimFile | null;
  building: boolean;
  buildError: string | null;
  onRetry: () => void;
  onOpen: (documentId: string) => void;
  onBuild: () => void;
};

export default function DocumentChecksCard({ checks, status, documents, claimFile, building, buildError, onRetry, onOpen, onBuild }: Props) {
  const nameOf = new Map(documents.map((d) => [d.id, d.fileName]));
  const stale = claimFile !== null && (claimFile.documentIds.length !== documents.length || documents.some((d) => !claimFile.documentIds.includes(d.id)));

  return (
    <section aria-labelledby="checks-heading" className="rounded-xl border bg-card p-4 shadow-card md:p-5">
      <h2 id="checks-heading" className="text-base font-semibold text-foreground">
        Check before sending the claim file
      </h2>

      {status === "loading" && <div role="status" aria-label="Running the checks" className="mt-3 h-24 animate-pulse rounded-lg bg-muted" />}
      {status === "error" && (
        <div role="alert" className="mt-3 flex flex-wrap items-center gap-3 text-sm text-critical-text">
          We could not run the checks.
          <Button type="button" variant="outline" size="sm" onClick={onRetry}>
            Try again
          </Button>
        </div>
      )}
      {status === "ready" && (
        <ul className="mt-3 space-y-2">
          {checks.length === 0 && <li className="text-sm text-muted-foreground">{NO_DOCUMENTS_MESSAGE}</li>}
          {checks.map((check) => (
            <li key={check.id} data-check={check.id} data-status={check.status} data-source={check.source} className="flex flex-wrap items-center gap-2 text-sm text-foreground">
              <StatusChip tone={CHIPS[check.status].tone} showIcon={false} label={CHIPS[check.status].label} className="rounded-full" />
              <span className="min-w-0 break-words">
                {check.text}
                {check.document && (
                  <button type="button" onClick={() => onOpen(check.document!.id)} className="focus-ring break-all rounded text-link underline outline-none">
                    {check.document.fileName}
                  </button>
                )}
                {check.after}
              </span>
              {check.source === "ai" ? <AiBadge /> : <AutoBadge />}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
        <Button type="button" variant="outline" loading={building} disabled={building || documents.length === 0} onClick={onBuild}>
          Build claim file
        </Button>
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          <AutoBadge />
          <span>{BUILD_HELP}</span>
        </p>
      </div>

      {buildError && (
        <p role="alert" className="mt-2 flex items-start gap-1.5 text-xs text-critical-text">
          <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          {buildError}
        </p>
      )}
      {claimFile && (
        <div data-slot="claim-file" className="mt-3 rounded-lg border bg-muted p-3 text-sm">
          <p className="font-semibold text-foreground">Claim file built: {claimFile.documentIds.length} papers in order.</p>
          {stale && <p className="mt-1 text-xs text-warning-text">The documents changed since it was built. Build it again.</p>}
          <ol className="mt-2 list-decimal space-y-0.5 pl-5 text-xs text-muted-foreground">
            {claimFile.documentIds.map((id) => (
              <li key={id} className="break-all">
                {nameOf.get(id) ?? "Removed document"}
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}
