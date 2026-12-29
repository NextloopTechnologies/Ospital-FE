import { Card } from "@/components/ui/card";

export default function SectionCard({ id, title, action, banner, busy, children }: {
  id: string;
  title: string;
  action?: React.ReactNode;
  banner?: React.ReactNode;
  busy?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Card role="region" aria-labelledby={id} aria-busy={busy || undefined} className="block p-4">
      {banner}
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 id={id} className="text-base font-semibold text-foreground">
          {title}
        </h3>
        {action}
      </div>
      {children}
    </Card>
  );
}
