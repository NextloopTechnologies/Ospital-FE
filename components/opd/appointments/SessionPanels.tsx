"use client";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { StatusChip } from "@/components/ui/status-chip";
import { APPOINTMENT_RULES, formatMobile, type SessionSummary } from "@/lib/appointments";
import type { WaitListEntry, WaitListStatus } from "@/types/appointments";

export function SessionSummaryCard({ summary, room, loading }: { summary: SessionSummary | null; room: string | null; loading: boolean }) {
  const stats = [
    { label: "Booked", value: summary ? `${summary.booked} of ${summary.total}` : "—" },
    { label: "Kept for walk-ins", value: summary ? String(summary.keptForWalkIns) : "—" },
    { label: "Arrived", value: summary ? String(summary.arrived) : "—" },
    { label: "Room", value: room ?? "—" },
  ];
  return (
    <Card role="region" aria-labelledby="session-summary-title" aria-busy={loading || undefined} className="block p-4">
      <h3 id="session-summary-title" className="mb-3 text-sm text-muted-foreground">
        This session
      </h3>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
        {stats.map((stat) => (
          <div key={stat.label}>
            <dt className="text-xs text-muted-foreground">{stat.label}</dt>
            <dd className="text-lg font-bold text-foreground">{stat.value}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

const WAIT_STATUS: Record<WaitListStatus, { label: string; tone: "info" | "neutral" | "warning" }> = {
  next: { label: "Next", tone: "info" },
  waiting: { label: "Waiting", tone: "neutral" },
  offered: { label: "Offered", tone: "warning" },
};

const WAIT_LIST_HELP =
  "A cancelled slot is offered on WhatsApp to the first person for 15 minutes, then the next. Only to patients who agreed to messages.";

export function WaitListCard({
  entries,
  status,
  onRemove,
  onAdd,
  onRetry,
  disabled,
}: {
  entries: WaitListEntry[];
  status: "loading" | "ready" | "error";
  onRemove: (entry: WaitListEntry) => void;
  onAdd: () => void;
  onRetry: () => void;
  /** The doctor has no session that day. */
  disabled: boolean;
}) {
  return (
    <Card role="region" aria-labelledby="wait-list-title" className="block p-4">
      <h3 id="wait-list-title" className="mb-3 text-sm text-muted-foreground">
        Wait list
      </h3>

      {status === "loading" && entries.length === 0 && (
        <div role="status" aria-label="Loading wait list" className="h-24 animate-pulse rounded-lg bg-muted" />
      )}
      {status === "error" && (
        <div role="alert" className="space-y-2 rounded-lg bg-critical-bg p-3 text-sm text-critical-text">
          <p>The wait list could not be loaded.</p>
          <Button size="sm" variant="outline" onClick={onRetry}>
            Try again
          </Button>
        </div>
      )}
      {status !== "error" && !(status === "loading" && entries.length === 0) && (
        entries.length === 0 ? (
          <p className="rounded-lg border bg-background p-3 text-sm text-muted-foreground">No one is waiting for this doctor.</p>
        ) : (
          <ul className="divide-y rounded-lg border bg-background">
            {entries.map((entry) => {
              const s = WAIT_STATUS[entry.status];
              return (
                <li key={entry.id} className="space-y-2 p-3">
                  <p className="text-sm text-foreground">
                    {entry.patient.name} · {formatMobile(entry.patient.mobile)}
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusChip tone={s.tone} showIcon={false} label={entry.offeredTime ? `${s.label} ${entry.offeredTime}` : s.label} />
                    <Button size="sm" variant="outline" onClick={() => onRemove(entry)}>
                      Remove
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )
      )}

      <p className="my-3 text-xs text-muted-foreground">{WAIT_LIST_HELP}</p>
      <Button variant="outline" onClick={onAdd} disabled={disabled}>
        Add to wait list
      </Button>
    </Card>
  );
}

export function RulesCard() {
  return (
    <Card role="region" aria-labelledby="rules-title" className="block p-4">
      <h3 id="rules-title" className="mb-2 text-sm text-muted-foreground">
        Rules
      </h3>
      <ul className="list-disc space-y-2 pl-4 text-sm text-foreground">
        {APPOINTMENT_RULES.map((rule) => (
          <li key={rule}>{rule}</li>
        ))}
      </ul>
    </Card>
  );
}
