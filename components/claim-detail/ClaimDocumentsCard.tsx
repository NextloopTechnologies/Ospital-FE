"use client";

import { useState } from "react";
import { toast } from "sonner";
import ImagePreview from "@/components/ImagePreview";
import { StatusChip } from "@/components/ui/status-chip";
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getFileIconType } from "@/lib/utils";
import { DOCUMENT_STAGE_LABELS, sortDocumentsNewestFirst } from "@/lib/claimWorkflow";
import { formatDate, isMissing, textOrNotSet } from "@/lib/format";
import type { ClaimDocument } from "@/types/claimDetail";

export const DEFAULT_DOCUMENT_LIMIT = 5;

/** How a document opens: images in the preview, other files in a new tab, nothing when there is no link yet. */
export function documentOpenMode(doc: ClaimDocument): "image" | "tab" | "unavailable" {
  if (isMissing(doc.url)) return "unavailable";
  return getFileIconType(doc.fileName) === "image" ? "image" : "tab";
}

type Props = {
  documents: ClaimDocument[];
  /** how many rows to show; pass Infinity to show all */
  limit?: number;
  /** called by "See all documents" (the Documents tab) */
  onSeeAll?: () => void;
};

export default function ClaimDocumentsCard({ documents, limit = DEFAULT_DOCUMENT_LIMIT, onSeeAll }: Props) {
  const [preview, setPreview] = useState<{ url: string; name: string } | null>(null);
  const sorted = sortDocumentsNewestFirst(documents);
  const shown = sorted.slice(0, limit);
  const total = documents.length;

  const view = (doc: ClaimDocument) => {
    const mode = documentOpenMode(doc);
    if (mode === "image") setPreview({ url: doc.url as string, name: doc.fileName });
    else if (mode === "tab") window.open(doc.url as string, "_blank", "noopener");
    else toast.info("This is a sample document. It opens once the Claim API provides file links.");
  };

  return (
    <section aria-labelledby="documents-heading" className="rounded-xl border bg-card p-4 shadow-card md:p-5">
      <h2 id="documents-heading" className="text-base font-semibold text-foreground">
        Documents ({total})
      </h2>

      <div className="mt-3">
        <Table>
          <TableHeader className="bg-transparent text-muted-foreground">
            <TableRow className="hover:bg-transparent">
              <TableHead>File</TableHead>
              <TableHead>Stage</TableHead>
              <TableHead>Document type</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>
                <span className="sr-only">View</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {shown.length === 0 ? (
              <TableEmpty colSpan={5}>No documents uploaded yet.</TableEmpty>
            ) : (
              shown.map((doc) => (
                <TableRow key={doc.id}>
                  <TableCell className="max-w-[16rem] truncate sm:max-w-[22rem]" title={doc.fileName}>
                    {doc.fileName}
                  </TableCell>
                  <TableCell>
                    <StatusChip tone="neutral" showIcon={false} label={DOCUMENT_STAGE_LABELS[doc.stage] ?? textOrNotSet(doc.stage)} className="rounded-full" />
                  </TableCell>
                  <TableCell>{textOrNotSet(doc.documentType)}</TableCell>
                  <TableCell>{formatDate(doc.date)}</TableCell>
                  <TableCell className="text-right">
                    <button
                      type="button"
                      onClick={() => view(doc)}
                      aria-label={`View ${doc.fileName}`}
                      className="focus-ring rounded text-sm font-medium text-link underline outline-none"
                    >
                      View
                    </button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {total > 0 && (
        <p className="mt-3 text-xs text-muted-foreground sm:text-sm">
          Showing {shown.length} of {total}.{" "}
          {total > shown.length && onSeeAll && (
            <button type="button" onClick={onSeeAll} className="focus-ring rounded font-medium text-link underline outline-none">
              See all documents
            </button>
          )}
        </p>
      )}

      <ImagePreview open={!!preview} onClose={() => setPreview(null)} file={preview?.url} documentName={preview?.name} />
    </section>
  );
}
