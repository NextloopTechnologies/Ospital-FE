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
export default function StepProgress({
  steps,
  ariaLabel,
  className,
  layout = "inline",
}: {
  steps: { key: string; label: string; state: ProgressState }[];
  ariaLabel: string;
  /** replaces the default four-column grid, e.g. for five steps */
  className?: string;
  /** "line": the circles sit on one connecting line with the label below each (the Discharge progress card) */
  layout?: "inline" | "line";
}) {
  if (layout === "line") {
    return (
      <ol aria-label={ariaLabel} data-layout="line" className={cn("grid", className)} style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>
        {steps.map((step, index) => (
          <li key={step.key} aria-current={step.state === "current" ? "step" : undefined} data-state={step.state} className="relative flex min-w-0 flex-col items-center gap-1.5 px-1 text-center">
            {/* the line runs back from this circle to the one before it; it is filled once this step is reached */}
            {index > 0 && <span aria-hidden="true" className={cn("absolute right-1/2 top-3.5 h-0.5 w-full -translate-y-1/2", step.state === "pending" ? "bg-border" : "bg-primary")} />}
            <span className={cn("relative z-10 flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold", STEP_CLASSES[step.state].dot)}>
              {step.state === "completed" ? <Check className="size-4" aria-hidden="true" /> : index + 1}
            </span>
            <span className={cn("block max-w-full break-words text-xs sm:text-sm", STEP_CLASSES[step.state].label)}>{step.label}</span>
          </li>
        ))}
      </ol>
    );
  }
  return (
    <ol aria-label={ariaLabel} className={cn("grid grid-cols-2 gap-3 sm:grid-cols-4", className)}>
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
