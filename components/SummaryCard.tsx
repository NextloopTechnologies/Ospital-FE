// A white stat card: title, big teal figure and a small note ("6  of 8 claims").
export function SummaryCard({ title, value, note }: { title: string; value: string | number; note: string }) {
  return (
    <div className="rounded-2xl border bg-white px-5 py-4 shadow-sm">
      <p className="text-sm font-semibold text-gray-600">{title}</p>
      <p className="mt-2 flex flex-wrap items-baseline gap-x-2">
        <span className="whitespace-nowrap text-2xl font-bold text-[var(--brand-primary)] xl:text-3xl">{value}</span>
        <span className="text-xs text-gray-500">{note}</span>
      </p>
    </div>
  );
}
