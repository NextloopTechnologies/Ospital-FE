"use client";

import { useRef, useState } from "react";
import { AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { StatusChip } from "@/components/ui/status-chip";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AiBadge } from "./QueryParts";
import { DOCUMENT_STAGE_LABELS } from "@/lib/claimWorkflow";
import {
  DOCUMENTS_ACCEPT,
  DOCUMENT_TYPE_OPTIONS,
  DROP_HELP,
  DROP_TITLE,
  STAGE_HELP,
  STAGE_NEEDED_TEXT,
  STAGE_OPTIONS,
  batchSummary,
  fileMeta,
  hasOwnStages,
  isUploadable,
  needsStage,
} from "@/lib/documents";
import { cn } from "@/lib/utils";
import type { DocumentStage } from "@/types/claimDetail";
import type { PendingFile } from "@/types/claimDocuments";

const NOT_SET_VALUE = "not-set";

function StageSelect({ value, label, disabled, onChange, className, id }: { value: DocumentStage | null; label: string; disabled?: boolean; onChange: (stage: DocumentStage) => void; className?: string; id?: string }) {
  return (
    <Select value={value ?? ""} disabled={disabled} onValueChange={(next) => onChange(next as DocumentStage)}>
      <SelectTrigger id={id} aria-label={label} className={cn("w-full min-w-36", className)}>
        <SelectValue placeholder="Choose a stage" />
      </SelectTrigger>
      <SelectContent>
        {STAGE_OPTIONS.map((stage) => (
          <SelectItem key={stage} value={stage}>
            {DOCUMENT_STAGE_LABELS[stage]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

type RowProps = {
  item: PendingFile;
  onStage: (id: string, stage: DocumentStage) => void;
  onType: (id: string, type: string | null) => void;
  onRemove: (id: string) => void;
  onRetry: (id: string) => void;
};

function PendingRow({ item, onStage, onType, onRemove, onRetry }: RowProps) {
  const locked = item.state === "uploading" || item.state === "uploaded";
  const missingStage = needsStage(item);
  const failed = item.state === "failed" && !missingStage;
  return (
    <TableRow data-file={item.file.name} data-state={missingStage ? "stage-needed" : item.state} data-stage={item.stage ?? ""} data-type={item.documentType ?? ""} className="align-top">
      <TableCell className="min-w-40 max-w-64">
        <span className="block break-all">{item.file.name}</span>
        <span className="block text-xs text-muted-foreground">{fileMeta(item.file.name, item.file.size)}</span>
      </TableCell>
      <TableCell>
        <StageSelect value={item.stage} disabled={locked} label={`Stage for ${item.file.name}`} onChange={(stage) => onStage(item.id, stage)} />
      </TableCell>
      <TableCell>
        <Select value={item.documentType ?? NOT_SET_VALUE} disabled={locked} onValueChange={(next) => onType(item.id, next === NOT_SET_VALUE ? null : next)}>
          <SelectTrigger aria-label={`Document type for ${item.file.name}`} className="w-full min-w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={NOT_SET_VALUE}>Not set</SelectItem>
            {DOCUMENT_TYPE_OPTIONS.map((type) => (
              <SelectItem key={type} value={type}>
                {type}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </TableCell>
      <TableCell className="min-w-56 whitespace-normal">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            {item.state === "uploaded" && <StatusChip tone="success" showIcon={false} label="Uploaded" className="rounded-full" />}
            {item.state === "uploading" && (
              <>
                <StatusChip tone="info" showIcon={false} label={`Uploading ${item.progress}%`} className="rounded-full" />
                <div role="progressbar" aria-label={`Uploading ${item.file.name}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={item.progress} className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${item.progress}%` }} />
                </div>
              </>
            )}
            {missingStage && (
              <>
                <StatusChip tone="failed" showIcon={false} label="Stage needed" className="rounded-full" />
                <span className="mt-1 block text-xs text-muted-foreground">{STAGE_NEEDED_TEXT}</span>
              </>
            )}
            {failed && (
              <>
                <StatusChip tone="failed" showIcon={false} label="Upload failed" className="rounded-full" />
                {item.error && (
                  <span role="alert" className="mt-1 block break-words text-xs text-critical-text">
                    {item.error}
                  </span>
                )}
              </>
            )}
            {item.state === "pending" && !missingStage && <StatusChip tone="neutral" showIcon={false} label="Ready to upload" className="rounded-full" />}
          </div>
          {!locked && (
            <div className="flex gap-2">
              {failed && (
                <Button type="button" variant="outline" size="sm" aria-label={`Try again ${item.file.name}`} onClick={() => onRetry(item.id)}>
                  Try again
                </Button>
              )}
              <Button type="button" variant="outline" size="sm" aria-label={`Remove ${item.file.name}`} onClick={() => onRemove(item.id)}>
                Remove
              </Button>
            </div>
          )}
        </div>
      </TableCell>
    </TableRow>
  );
}

type Props = {
  pending: PendingFile[];
  sharedStage: DocumentStage | null;
  errors: string[];
  onAdd: (files: File[]) => void;
  onStageForAll: (stage: DocumentStage, force?: boolean) => void;
  onStage: (id: string, stage: DocumentStage) => void;
  onType: (id: string, type: string | null) => void;
  onRemove: (id: string) => void;
  onRetry: (id: string) => void;
  onClear: () => void;
  onUpload: () => void;
};

export default function DocumentUploadCard({ pending, sharedStage, errors, onAdd, onStageForAll, onStage, onType, onRemove, onRetry, onClear, onUpload }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const uploading = pending.some((p) => p.state === "uploading");
  const canUpload = pending.some(isUploadable);
  const canClear = pending.some((p) => p.state === "pending" || p.state === "failed");

  return (
    <section aria-labelledby="upload-heading" className="rounded-xl border bg-card p-4 shadow-card md:p-5">
      <h2 id="upload-heading" className="text-base font-semibold text-foreground">
        Upload documents
      </h2>

      <div
        data-slot="drop-zone"
        data-dragging={dragging}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
        }}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          onAdd(Array.from(event.dataTransfer.files));
        }}
        className={cn("mt-3 flex flex-col items-center gap-3 rounded-lg border-2 border-dashed border-primary p-5 text-center", dragging ? "bg-primary-tint" : "bg-muted")}
      >
        <p className="text-sm font-bold text-foreground">{DROP_TITLE}</p>
        <p className="max-w-3xl text-sm text-foreground">{DROP_HELP}</p>
        <Button type="button" onClick={() => input.current?.click()}>
          Choose files
        </Button>
        <input
          ref={input}
          type="file"
          multiple
          accept={DOCUMENTS_ACCEPT}
          aria-label="Choose files to upload"
          tabIndex={-1}
          className="sr-only"
          onChange={(event) => {
            onAdd(Array.from(event.target.files ?? []));
            event.target.value = ""; // the same file can be chosen again after removing it
          }}
        />
      </div>

      {errors.length > 0 && (
        <ul role="alert" className="mt-2 space-y-1 text-xs text-critical-text">
          {errors.map((error) => (
            <li key={error} className="flex items-start gap-1.5 break-all">
              <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
              {error}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-3 flex flex-col gap-2 md:flex-row md:items-end md:gap-4">
        <div className="md:w-64">
          <label htmlFor="stage-for-all" className="mb-1 block text-xs text-muted-foreground">
            Set the stage for all files
          </label>
          <StageSelect id="stage-for-all" value={sharedStage} label="Set the stage for all files" onChange={(stage) => onStageForAll(stage)} />
        </div>
        <p className="text-xs text-muted-foreground md:pb-2.5">
          {STAGE_HELP}
          {sharedStage && hasOwnStages(pending, sharedStage) && (
            <button type="button" onClick={() => onStageForAll(sharedStage, true)} className="focus-ring ml-2 rounded font-medium text-link underline outline-none">
              Apply to all files again
            </button>
          )}
        </p>
      </div>

      {pending.length > 0 && (
        <>
          <div className="mt-3">
            <Table>
              <TableHeader className="bg-transparent text-muted-foreground">
                <TableRow className="hover:bg-transparent">
                  <TableHead>File</TableHead>
                  <TableHead>Stage *</TableHead>
                  <TableHead>
                    <span className="inline-flex items-center gap-2">
                      Document type (optional) <AiBadge />
                    </span>
                  </TableHead>
                  <TableHead>Upload status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pending.map((item) => (
                  <PendingRow key={item.id} item={item} onStage={onStage} onType={onType} onRemove={onRemove} onRetry={onRetry} />
                ))}
              </TableBody>
            </Table>
          </div>

          <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p data-slot="batch-summary" aria-live="polite" className="text-xs text-muted-foreground">
              {batchSummary(pending)}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" disabled={!canClear} onClick={onClear}>
                Clear list
              </Button>
              <Button type="button" loading={uploading && !canUpload} disabled={!canUpload} onClick={onUpload}>
                Upload remaining files
              </Button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
