"use client";

import { useState } from "react";
import { StatusChip } from "@/components/ui/status-chip";
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DOCUMENT_STAGE_LABELS, sortDocumentsNewestFirst } from "@/lib/claimWorkflow";
import { NO_DOCUMENTS_MESSAGE, PAGE_SIZE, fileMeta, filterByStage, filterChips, type StageFilter } from "@/lib/documents";
import { formatDate, textOrNotSet } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ClaimDocument } from "@/types/claimDetail";

type Props = {
  documents: ClaimDocument[];
  /** the document being fetched for download, so it cannot be asked for twice */
  downloading?: string | null;
  onView: (document: ClaimDocument) => void;
  onDownload: (document: ClaimDocument) => void;
  initialFilter?: StageFilter;
};

const action = "focus-ring rounded text-sm font-medium text-link underline outline-none disabled:opacity-50 pointer-coarse:min-h-11";

export default function UploadedDocumentsCard({ documents, downloading = null, onView, onDownload, initialFilter = "ALL" }: Props) {
  const [filter, setFilter] = useState<StageFilter>(initialFilter);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const matching = sortDocumentsNewestFirst(filterByStage(documents, filter));
  const shown = matching.slice(0, limit);

  return (
    <section aria-labelledby="uploaded-heading" className="rounded-xl border bg-card p-4 shadow-card md:p-5">
      <h2 id="uploaded-heading" className="text-base font-semibold text-foreground">
        Uploaded documents
      </h2>

      <div role="group" aria-label="Filter by stage" className="mt-3 flex flex-wrap gap-2">
        {filterChips(documents).map((chip) => (
          <button
            key={chip.key}
            type="button"
            aria-pressed={filter === chip.key}
            data-filter={chip.key}
            onClick={() => {
              setFilter(chip.key);
              setLimit(PAGE_SIZE);
            }}
            className={cn(
              "focus-ring rounded-md border px-3 py-1.5 text-xs font-medium outline-none pointer-coarse:min-h-11",
              filter === chip.key ? "border-primary bg-primary text-primary-foreground" : "bg-card text-foreground hover:bg-muted",
            )}
          >
            {chip.label} {chip.count}
          </button>
        ))}
      </div>

      <div className="mt-3">
        <Table>
          <TableHeader className="bg-transparent text-muted-foreground">
            <TableRow className="hover:bg-transparent">
              <TableHead>File</TableHead>
              <TableHead>Stage</TableHead>
              <TableHead>Document type</TableHead>
              <TableHead>Uploaded by</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {shown.length === 0 ? (
              <TableEmpty colSpan={6}>{documents.length === 0 ? NO_DOCUMENTS_MESSAGE : "No documents in this stage yet."}</TableEmpty>
            ) : (
              shown.map((doc) => (
                <TableRow key={doc.id} data-document={doc.id}>
                  <TableCell className="min-w-44 max-w-72">
                    <span className="block truncate" title={doc.fileName}>
                      {doc.fileName}
                    </span>
                    <span className="block text-xs text-muted-foreground">{fileMeta(doc.fileName, doc.size)}</span>
                  </TableCell>
                  <TableCell>
                    <StatusChip tone="neutral" showIcon={false} label={DOCUMENT_STAGE_LABELS[doc.stage] ?? textOrNotSet(doc.stage)} className="rounded-full" />
                  </TableCell>
                  <TableCell>{textOrNotSet(doc.documentType)}</TableCell>
                  <TableCell>{textOrNotSet(doc.uploadedBy)}</TableCell>
                  <TableCell className="whitespace-nowrap">{formatDate(doc.date)}</TableCell>
                  <TableCell>
                    <span className="inline-flex gap-3">
                      <button type="button" className={action} aria-label={`View ${doc.fileName}`} onClick={() => onView(doc)}>
                        View
                      </button>
                      <button type="button" className={action} aria-label={`Download ${doc.fileName}`} disabled={downloading === doc.id} onClick={() => onDownload(doc)}>
                        Download
                      </button>
                    </span>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {matching.length > 0 && (
        <p className="mt-3 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
          <span data-slot="showing">
            Showing {shown.length} of {matching.length} {matching.length === 1 ? "document" : "documents"}
          </span>
          {matching.length > shown.length && (
            <button type="button" onClick={() => setLimit((n) => n + PAGE_SIZE)} className={action}>
              Show more
            </button>
          )}
        </p>
      )}
    </section>
  );
}
