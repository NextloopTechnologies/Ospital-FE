import { StatusChip } from "@/components/ui/status-chip";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AutoBadge, insurerTimeText } from "./QueryParts";
import { QUERY_TYPE_LABELS, sortQueriesNewestFirst } from "@/lib/claimQuery";
import { formatDuration, formatReceived } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ClaimQuery } from "@/types/claimQuery";

type Props = { queries: ClaimQuery[]; selectedId: string | null; onSelect: (id: string) => void };

/** Every query on the claim, newest first. A row loads that query into the cards above. */
export default function QueryListTable({ queries, selectedId, onSelect }: Props) {
  return (
    <section aria-labelledby="all-queries-heading" className="rounded-xl border bg-card p-4 shadow-card md:p-5">
      <h2 id="all-queries-heading" className="text-base font-semibold text-foreground">
        All queries on this claim
      </h2>
      <div className="mt-3">
        <Table>
          <TableHeader className="bg-transparent text-muted-foreground">
            <TableRow className="hover:bg-transparent">
              <TableHead>
                <span className="sr-only">Query</span>
              </TableHead>
              <TableHead>Received</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Hospital time</TableHead>
              <TableHead>Insurer time</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sortQueriesNewestFirst(queries).map((query) => {
              const selected = query.id === selectedId;
              return (
                <TableRow
                  key={query.id}
                  data-selected={selected}
                  aria-selected={selected}
                  onClick={() => onSelect(query.id)}
                  className={cn("cursor-pointer", selected && "bg-primary-tint")}
                >
                  <TableCell className="whitespace-nowrap font-semibold">
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        onSelect(query.id);
                      }}
                      aria-current={selected ? "true" : undefined}
                      aria-label={`Show query ${query.queryNumber}`}
                      className="focus-ring rounded text-link underline outline-none"
                    >
                      Query {query.queryNumber}
                    </button>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">{formatReceived(query.receivedAt)}</TableCell>
                  <TableCell>{QUERY_TYPE_LABELS[query.type]}</TableCell>
                  <TableCell>
                    <StatusChip tone={query.status === "open" ? "warning" : "success"} label={query.status === "open" ? "Open" : "Answered"} showIcon={false} />
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <span className="inline-flex items-center gap-2">
                      {formatDuration(query.hospitalMinutes)}
                      {query.hospitalTimeAuto && <AutoBadge />}
                    </span>
                  </TableCell>
                  <TableCell>{query.insurerMinutes === null ? "Paused" : insurerTimeText(query)}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </section>
  );
}
