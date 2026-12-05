import { STATUS_PILL } from "@/lib/claimStatus";
import { STATUS_LABELS } from "@/lib/utils";
import type { StatusType } from "@/types/claims";

// Coloured dot + label for a claim status (claims and settlements tables).
export function StatusPill({ status }: { status: string }) {
  const style = STATUS_PILL[status as StatusType];
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-semibold ${style?.pill ?? "bg-gray-100 text-gray-700"}`}
    >
      <span className={`size-1.5 rounded-full ${style?.dot ?? "bg-gray-500"}`} />
      {STATUS_LABELS[status] ?? status}
    </span>
  );
}
