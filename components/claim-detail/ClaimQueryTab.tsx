"use client";

import { QueryCard } from "./QueryParts";
import QueryItemsCard from "./QueryItemsCard";
import QueryReplyCard from "./QueryReplyCard";
import QueryListTable from "./QueryListTable";
import EmptyState from "./EmptyState";
import TabLoadingState from "./TabLoadingState";
import TabErrorState from "./TabErrorState";
import { useClaimQueries } from "./useClaimQueries";
import { useNow } from "./useNow";
import type { ClaimQueryService } from "@/services/claimQuery";

export const QUERY_HELP = "Query: the insurer asks for more details before it decides.";
export const NO_QUERIES_MESSAGE = "No query from the insurer";
export const noQueryText = (payer?: string | null) => `When ${payer?.trim() || "the insurer"} asks for more details, the question and what to send appear here.`;

type Props = {
  claimId: string;
  service?: ClaimQueryService;
  /** who the query would come from; named in the empty state */
  payerName?: string | null;
  /** called after a change that other tabs show: a file added to Documents, or the open-query count */
  onChanged?: () => void;
};

export default function ClaimQueryTab({ claimId, service, payerName, onChanged }: Props) {
  const q = useClaimQueries(claimId, { service, onChanged });
  const now = useNow();
  const { selected } = q;

  return (
    <div className="space-y-5">
      {q.status === "ready" && q.queries.length > 0 && <p className="text-sm text-muted-foreground">{QUERY_HELP}</p>}

      {q.status === "loading" && <TabLoadingState label="Loading queries" />}

      {q.status === "error" && <TabErrorState tabName="Query" onRetry={q.reload} />}

      {q.status === "ready" && q.queries.length === 0 && (
        <EmptyState title={NO_QUERIES_MESSAGE} description={noQueryText(payerName)} />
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
