import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

export type ProgressState = "completed" | "current" | "pending" | "skipped";

const STEP_CLASSES: Record<ProgressState, { dot: string; label: string }> = {
  completed: { dot: "bg-primary text-primary-foreground", label: "text-foreground" },
  current: { dot: "border-2 border-primary bg-card text-primary", label: "font-bold text-primary-pressed" },
  pending: { dot: "border bg-card text-muted-foreground", label: "text-muted-foreground" },
  skipped: { dot: "border border-dashed bg-neutral-bg text-muted-foreground", label: "text-muted-foreground line-through" },
};

/** Numbered steps with a completed, current, pending or skipped state. Used by the Query reply and the Reconsideration letter. */
export default function StepProgress({ steps, ariaLabel }: { steps: { key: string; label: string; state: ProgressState }[]; ariaLabel: string }) {
  return (
    <ol aria-label={ariaLabel} className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {steps.map((step, index) => (
        <li key={step.key} aria-current={step.state === "current" ? "step" : undefined} data-state={step.state} className="flex min-w-0 items-center gap-2">
          <span className={cn("flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold", STEP_CLASSES[step.state].dot)}>
            {step.state === "completed" ? <Check className="size-4" aria-hidden="true" /> : index + 1}
          </span>
          <span className="min-w-0">
            <span className={cn("block break-words text-xs sm:text-sm", STEP_CLASSES[step.state].label)}>{step.label}</span>
            {step.state === "skipped" && <span className="block text-[11px] text-muted-foreground">Not needed</span>}
          </span>
        </li>
      ))}
    </ol>
  );
}
