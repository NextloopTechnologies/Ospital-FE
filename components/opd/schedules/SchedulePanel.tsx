import { Card } from "@/components/ui/card";

/** A titled card on the Doctor schedules page; its fields lay out by the card's own width. */
export function SchedulePanel({ id, title, action, children }: { id: string; title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <Card role="region" aria-labelledby={id} className="@container gap-3 p-4">
      <div className="flex min-h-8 items-center justify-between gap-2">
        <h3 id={id} className="text-sm font-semibold text-foreground">
          {title}
        </h3>
        {action}
      </div>
      {children}
    </Card>
  );
}

export function PanelList({ items, empty }: { items: { id: string; text: string; actions: React.ReactNode }[]; empty: string }) {
  if (items.length === 0) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <ul className="divide-y">
      {items.map(({ id, text, actions }) => (
        <li key={id} className="flex flex-wrap items-center justify-between gap-2 py-2 first:pt-0 last:pb-0">
          <span className="min-w-0 text-sm text-foreground">{text}</span>
          <span className="flex gap-2">{actions}</span>
        </li>
      ))}
    </ul>
  );
}
