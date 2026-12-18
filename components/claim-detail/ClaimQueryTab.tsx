"use client";

import { AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { QueryCard } from "./QueryParts";
import QueryItemsCard from "./QueryItemsCard";
import QueryReplyCard from "./QueryReplyCard";
import QueryListTable from "./QueryListTable";
import { useClaimQueries } from "./useClaimQueries";
import { useNow } from "./useNow";
import type { ClaimQueryService } from "@/services/claimQuery";

export const QUERY_HELP = "Query: the insurer asks for more details before it decides.";
export const NO_QUERIES_MESSAGE = "No queries on this claim";

function QuerySkeleton() {
  return (
    <div role="status" aria-label="Loading queries" className="space-y-5">
      <div className="h-56 animate-pulse rounded-xl bg-muted" />
      <div className="h-44 animate-pulse rounded-xl bg-muted" />
      <div className="h-64 animate-pulse rounded-xl bg-muted" />
    </div>
  );
}

type Props = {
  claimId: string;
  service?: ClaimQueryService;
  /** called after a change that other tabs show: a file added to Documents, or the open-query count */
  onChanged?: () => void;
};

export default function ClaimQueryTab({ claimId, service, onChanged }: Props) {
  const q = useClaimQueries(claimId, { service, onChanged });
  const now = useNow();
  const { selected } = q;

  return (
    <div className="space-y-5">
      <p className="text-sm text-muted-foreground">{QUERY_HELP}</p>

      {q.status === "loading" && <QuerySkeleton />}

      {q.status === "error" && (
        <div role="alert" className="flex flex-col items-center gap-3 rounded-xl border border-critical bg-critical-bg p-8 text-center">
          <AlertCircle className="size-6 text-critical-text" aria-hidden="true" />
          <p className="text-sm font-semibold text-critical-text">We could not load the queries.</p>
          <p className="text-xs text-critical-text">Check your connection and try again.</p>
          <Button variant="outline" onClick={q.reload}>
            Try again
          </Button>
        </div>
      )}

      {q.status === "ready" && q.queries.length === 0 && (
        <p className="rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground shadow-card">{NO_QUERIES_MESSAGE}</p>
      )}

      {q.status === "ready" && selected && (
        <>
          <QueryCard query={selected} now={now} />
          <QueryItemsCard
            // a different query starts with its own error state
            key={`items-${selected.id}`}
            items={selected.items}
            readOnly={selected.status !== "open"}
            busy={q.busy}
            error={q.error}
            onAttach={q.attachFile}
            onReplace={q.replaceFile}
            onRemove={q.removeFile}
            onConfirm={q.confirmItem}
          />
          <QueryReplyCard key={`reply-${selected.id}`} query={selected} busy={q.busy} error={q.error} onSave={q.saveDraft} onAdvance={q.advance} />
        </>
      )}

      {q.status === "ready" && q.queries.length > 0 && <QueryListTable queries={q.queries} selectedId={selected?.id ?? null} onSelect={q.select} />}
    </div>
  );
}
