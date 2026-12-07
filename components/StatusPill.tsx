import { STATUS_TONE } from "@/lib/claimStatus";
import { STATUS_LABELS } from "@/lib/utils";
import { StatusChip } from "@/components/ui/status-chip";
import type { StatusType } from "@/types/claims";

// Claim status as a StatusChip (claims and settlements tables); unknown statuses fall back to neutral.
export function StatusPill({ status }: { status: string }) {
  return <StatusChip tone={STATUS_TONE[status as StatusType] ?? "neutral"} label={STATUS_LABELS[status] ?? status} />;
}
