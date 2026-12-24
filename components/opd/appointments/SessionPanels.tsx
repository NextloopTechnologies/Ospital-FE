"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { StatusChip } from "@/components/ui/status-chip";
import { APPOINTMENT_RULES, formatMobile, offerMinutesLeft, type SessionSummary } from "@/lib/appointments";
import { cn } from "@/lib/utils";
import type { WaitListEntry, WaitListStatus } from "@/types/appointments";

/** A titled card in the Session column. */
function Panel({ id, title, busy, badge, className, titleClassName, children }: {
  id: string;
  title: string;
  busy?: boolean;
  /** Shown beside the title. */
  badge?: React.ReactNode;
  className?: string;
  titleClassName?: string;
  children: React.ReactNode;
}) {
  return (
    <Card role="region" aria-labelledby={id} aria-busy={busy || undefined} className={cn("block p-4", className)}>
      <div className={cn("mb-3 flex flex-wrap items-center justify-between gap-2", titleClassName)}>
        <h3 id={id} className="text-sm text-muted-foreground">
          {title}
        </h3>
        {badge}
      </div>
      {children}
    </Card>
  );
}

export function SessionSummaryCard({ summary, room, loading }: { summary: SessionSummary | null; room: string | null; loading: boolean }) {
  const stats = [
    { label: "Booked", value: summary ? `${summary.booked} of ${summary.total}` : "—" },
    { label: "Kept for walk-ins", value: summary ? String(summary.keptForWalkIns) : "—" },
    { label: "Arrived", value: summary ? String(summary.arrived) : "—" },
    { label: "Room", value: room ?? "—" },
  ];
  return (
    <Panel id="session-summary-title" title="This session" busy={loading}>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
        {stats.map((stat) => (
          <div key={stat.label}>
            <dt className="text-xs text-muted-foreground">{stat.label}</dt>
            <dd className="text-lg font-bold text-foreground">{stat.value}</dd>
          </div>
        ))}
      </dl>
    </Panel>
  );
}

const WAIT_STATUS: Record<Exclude<WaitListStatus, "offered">, { label: string; tone: "info" | "neutral" | "warning" }> = {
  next: { label: "Next", tone: "info" },
  waiting: { label: "Waiting", tone: "neutral" },
};

/** "Offered · 15 min left", counting down. */
function OfferChip({ expiresAt }: { expiresAt: string }) {
  const [minutes, setMinutes] = useState(() => offerMinutesLeft(expiresAt));
  useEffect(() => {
    const timer = setInterval(() => setMinutes(offerMinutesLeft(expiresAt)), 1000);
    return () => clearInterval(timer);
  }, [expiresAt]);
  return <StatusChip tone="warning" showIcon={false} label={`Offered · ${minutes} min left`} />;
}

/** What the chip does not say: the slot on offer, or that the patient is skipped. */
function waitDetail({ offeredTime, patient }: WaitListEntry) {
  if (offeredTime) return `For the ${offeredTime} slot`;
  return patient.messageConsent ? null : "Has not agreed to messages · skipped for offers";
}

const WAIT_LIST_HELP =
  "A cancelled slot is offered on WhatsApp to the first person for 15 minutes, then the next; only to patients who agreed to messages.";

type WaitListProps = {
  entries: WaitListEntry[];
  status: "loading" | "ready" | "error";
  onRemove: (entry: WaitListEntry) => void;
  onRetry: () => void;
};

function WaitListEntries({ entries, status, onRemove, onRetry }: WaitListProps) {
  if (status === "error") {
    return (
      <div role="alert" className="space-y-2 rounded-lg bg-critical-bg p-3 text-sm text-critical-text">
        <p>The wait list could not be loaded.</p>
        <Button size="sm" variant="outline" onClick={onRetry}>
          Try again
        </Button>
      </div>
    );
  }
  if (entries.length === 0) {
    return status === "loading" ? (
      <div role="status" aria-label="Loading wait list" className="h-24 animate-pulse rounded-lg bg-muted" />
    ) : (
      <p className="rounded-lg border bg-background p-3 text-sm text-muted-foreground">No one is waiting for this doctor.</p>
    );
  }
  return (
    <ul className="divide-y rounded-lg border bg-background">
      {entries.map((entry) => {
        const detail = waitDetail(entry);
        return (
          <li key={entry.id} className="space-y-2 p-3">
            <p className="text-sm text-foreground">
              {entry.patient.name} · {formatMobile(entry.patient.mobile)}
            </p>
            {detail && <p className="text-xs text-muted-foreground">{detail}</p>}
            <div className="flex flex-wrap items-center gap-2">
              {entry.status === "offered" ? (
                <OfferChip key={entry.offerExpiresAt} expiresAt={entry.offerExpiresAt ?? ""} />
              ) : (
                <StatusChip showIcon={false} {...WAIT_STATUS[entry.status]} />
              )}
              <Button size="sm" variant="outline" aria-label={`Remove ${entry.patient.name}`} onClick={() => onRemove(entry)}>
                Remove
              </Button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** Proposed, not agreed yet: the dashed border and the label say so. */
export function WaitListCard({ onAdd, disabled, ...list }: WaitListProps & { onAdd: () => void; disabled: boolean }) {
  return (
    <Panel
      id="wait-list-title"
      title="Wait list"
      className="border-dashed border-input"
      badge={<StatusChip tone="neutral" showIcon={false} label="Proposed" />}
    >
      <WaitListEntries {...list} />
      <p className="my-3 text-xs text-muted-foreground">{WAIT_LIST_HELP}</p>
      <Button variant="outline" onClick={onAdd} disabled={disabled}>
        Add to wait list
      </Button>
    </Panel>
  );
}

export function RulesCard() {
  return (
    <Panel id="rules-title" title="Rules" titleClassName="mb-2">
      <ul className="list-disc space-y-2 pl-4 text-sm text-foreground">
        {APPOINTMENT_RULES.map((rule) => (
          <li key={rule}>{rule}</li>
        ))}
      </ul>
    </Panel>
  );
}
