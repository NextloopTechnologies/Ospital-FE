import { Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { clockTone, QUERY_TYPE_LABELS, type ClockTone } from "@/lib/claimQuery";
import { formatDuration, formatReceived, textOrNotSet, timeLeft } from "@/lib/format";
import type { ClaimQuery } from "@/types/claimQuery";

/** Small "AI" mark beside a card title: the content under it was written or read by the AI and a person checks it. */
export function AiBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-primary-tint px-1.5 py-0.5 text-[11px] font-bold text-primary-pressed">
      <Sparkles className="size-3" aria-hidden="true" />
      AI
    </span>
  );
}

/** Badge for a duration the system worked out by itself. */
export function AutoBadge() {
  return <span className="rounded bg-info-bg px-1.5 py-0.5 text-[11px] font-bold text-info-text">Auto</span>;
}

const CLOCK_CLASSES: Record<ClockTone, string> = {
  normal: "text-foreground",
  amber: "text-warning-text",
  red: "text-critical-text",
};

/** What the insurer reply clock shows and how it is coloured, worked out from the deadline in the data. */
export function replyClock(query: Pick<ClaimQuery, "status" | "deadlineAt" | "reply">, now: Date): { text: string; tone: ClockTone } {
  if (query.status === "answered") return { text: query.reply.sentAt ? `Replied ${formatReceived(query.reply.sentAt)}` : "Replied", tone: "normal" };
  const left = timeLeft(query.deadlineAt, now);
  if (!left) return { text: "No time limit", tone: "normal" };
  return { text: left.text, tone: clockTone(left.state) };
}

export const insurerTimeText = (query: Pick<ClaimQuery, "insurerMinutes">) =>
  query.insurerMinutes === null ? "Paused while the query is open" : formatDuration(query.insurerMinutes);

function InfoChip({ label, value }: { label: string; value: string }) {
  return (
    <li className="min-w-0 max-w-full break-all rounded-md bg-neutral-bg px-2.5 py-1 text-xs text-neutral-text">
      <span className="font-medium">{label}: </span>
      <span className="font-semibold">{value}</span>
    </li>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 min-h-6 break-words text-sm font-semibold text-foreground">{children}</dd>
    </div>
  );
}

/** The open (or answered) query: who asked, the insurer's own words, and the timing. */
export function QueryCard({ query, now }: { query: ClaimQuery; now: Date }) {
  const clock = replyClock(query, now);
  return (
    <section aria-labelledby="query-heading" className="rounded-xl border bg-card p-4 shadow-card md:p-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <h2 id="query-heading" className="min-w-0 break-words text-base font-semibold text-foreground">
          Query {query.queryNumber} from {query.payerName}
        </h2>
        <ul aria-label="Query details" className="flex min-w-0 flex-wrap gap-2 lg:justify-end">
          <InfoChip label="Type" value={QUERY_TYPE_LABELS[query.type] ?? textOrNotSet(query.type)} />
          <InfoChip label="Reference" value={textOrNotSet(query.reference)} />
          <InfoChip label="Received" value={formatReceived(query.receivedAt)} />
        </ul>
      </div>

      {/* The insurer's wording is shown as received. It is plain text in a read-only block: no field, no edit action. */}
      <blockquote
        aria-label="The insurer's query (read-only)"
        className="mt-4 whitespace-pre-wrap break-words rounded-lg border border-warning bg-warning-bg p-3 text-sm text-foreground md:p-4"
      >
        {query.originalText}
      </blockquote>

      <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Fact label="Insurer reply clock">
          <span className={cn(CLOCK_CLASSES[clock.tone])} data-tone={clock.tone}>
            {clock.text}
          </span>
        </Fact>
        <Fact label="Hospital side so far">
          <span className="inline-flex flex-wrap items-center gap-2">
            {formatDuration(query.hospitalMinutes)}
            {query.hospitalTimeAuto && <AutoBadge />}
          </span>
        </Fact>
        <Fact label="Insurer side so far">{insurerTimeText(query)}</Fact>
        <Fact label="Assigned to">{query.assignedTo ? `${query.assignedTo.name} (${query.assignedTo.role})` : textOrNotSet(null)}</Fact>
      </dl>
    </section>
  );
}
