import { Check } from "lucide-react";
import { StatusChip } from "@/components/ui/status-chip";
import { cn } from "@/lib/utils";
import { deriveSteps, type StepState } from "@/lib/claimWorkflow";
import { isMissing, NOT_SET } from "@/lib/format";
import type { ClaimWorkflow } from "@/types/claimDetail";

const BAR: Record<StepState, string> = {
  completed: "bg-success",
  current: "bg-warning",
  upcoming: "bg-border",
};

const STATE_WORD: Record<StepState, string> = {
  completed: "Completed",
  current: "Current step",
  upcoming: "Not started",
};

function AutoBadge() {
  return <StatusChip tone="info" showIcon={false} label="Auto" className="rounded-full align-middle" />;
}

export default function ClaimStatusCard({ workflow }: { workflow: ClaimWorkflow | null }) {
  const hasWorkflow = !!workflow && (workflow.currentStage !== null || workflow.closed);
  const steps = deriveSteps(workflow);

  return (
    <section aria-labelledby="claim-status-heading" className="rounded-xl border bg-card p-4 shadow-card md:p-5">
      <h2 id="claim-status-heading" className="text-base font-semibold text-foreground">
        Claim status
      </h2>

      {!hasWorkflow ? (
        <p className="mt-4 rounded-lg bg-muted px-4 py-6 text-center text-sm text-muted-foreground">
          No workflow information yet. The steps appear here once the claim is sent for pre-authorisation.
        </p>
      ) : (
        <>
          <ol className="mt-4 grid grid-cols-1 gap-x-4 gap-y-5 sm:grid-cols-3 lg:grid-cols-5">
            {steps.map((step) => (
              <li key={step.key} aria-current={step.state === "current" ? "step" : undefined} className="min-w-0">
                <div className={cn("h-1 rounded-full", BAR[step.state])} aria-hidden="true" />
                <div className="mt-3 flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className={cn(
                      "flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                      step.state === "completed" && "bg-success text-white",
                      step.state === "current" && "border-2 border-warning bg-warning-bg text-warning-text",
                      step.state === "upcoming" && "border bg-card text-muted-foreground",
                    )}
                  >
                    {step.state === "completed" ? <Check className="size-4" /> : step.number}
                  </span>
                  <span className="text-sm font-semibold text-foreground">
                    {step.label}
                    <span className="sr-only"> ({STATE_WORD[step.state]})</span>
                  </span>
                </div>
                <p className="mt-2 break-words text-xs text-muted-foreground sm:text-sm">{step.note}</p>
              </li>
            ))}
          </ol>

          <div className="mt-4 space-y-2 text-sm text-foreground">
            <p>
              <strong>Now:</strong> {isMissing(workflow?.now) ? NOT_SET : workflow?.now}{" "}
              <strong>Next:</strong> {isMissing(workflow?.next?.text) ? NOT_SET : workflow?.next?.text}{" "}
              {workflow?.next?.auto && <AutoBadge />}
            </p>
            {workflow?.autoSteps.map((auto) => (
              <p key={auto.stage} className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground sm:text-sm">
                <AutoBadge />
                {auto.text}
              </p>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
