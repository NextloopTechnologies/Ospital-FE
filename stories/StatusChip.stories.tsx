import { StatusChip, type StatusTone } from "@/components/ui/status-chip";
import { StatusPill } from "@/components/StatusPill";
import { StatusType } from "@/types/claims";
import type { Meta, StoryObj } from "./types";

const meta: Meta = {
  title: "Data/StatusChip",
  component: StatusChip,
  description: "One chip for every status. Pick a tone; the icon and the word are always shown with the colour.",
};
export default meta;

const TONES: StatusTone[] = ["success", "pending", "progress", "completed", "failed", "warning", "inactive", "info", "neutral"];

export const Tones: StoryObj = {
  render: () => (
    <div className="flex flex-wrap gap-2">
      {TONES.map((tone) => (
        <StatusChip key={tone} tone={tone} label={tone[0].toUpperCase() + tone.slice(1)} />
      ))}
    </div>
  ),
};

export const Sizes: StoryObj = {
  render: () => (
    <div className="flex flex-wrap items-center gap-2">
      <StatusChip tone="success" size="sm" label="Small" />
      <StatusChip tone="success" size="md" label="Medium" />
    </div>
  ),
};

export const ClaimStatuses: StoryObj = {
  render: () => (
    <div className="flex flex-wrap gap-2">
      {Object.values(StatusType).map((status) => (
        <StatusPill key={status} status={status} />
      ))}
    </div>
  ),
  note: "StatusPill maps each claim status to a tone (lib/claimStatus STATUS_TONE).",
};
