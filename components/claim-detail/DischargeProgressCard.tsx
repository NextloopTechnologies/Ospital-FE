import { cn } from "@/lib/utils";
import StepProgress from "./StepProgress";
import { AutoBadge } from "./QueryParts";
import { dischargeSteps, insurerClock, insurerLimitText } from "@/lib/discharge";
import { formatDuration, textOrNotSet } from "@/lib/format";
import type { ClockTone } from "@/lib/claimQuery";
import type { DischargeData } from "@/types/claimDischarge";

const CLOCK_CLASSES: Record<ClockTone, string> = { normal: "text-foreground", amber: "text-warning-text", red: "text-critical-text" };

function Fact({ label, badge, children }: { label: string; badge?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="flex items-center gap-2 text-xs text-muted-foreground">
        {label}
        {badge}
      </dt>
      <dd className="mt-1 min-h-6 break-words text-sm font-semibold text-foreground">{children}</dd>
    </div>
  );
}

/** Five steps on a line and four facts. The clock only runs after the papers are sent, from the time they were really sent. */
export default function DischargeProgressCard({ data, now }: { data: DischargeData; now: Date }) {
  const clock = insurerClock(data, now);
  return (
    <section aria-labelledby="discharge-progress-heading" className="rounded-xl border bg-card p-4 shadow-card md:p-5">
      <h2 id="discharge-progress-heading" className="sr-only">
        Discharge progress
      </h2>
      <StepProgress layout="line" steps={dischargeSteps(data.step)} ariaLabel="Discharge progress" />
      <dl className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Fact label="Insurer limit">{insurerLimitText(data.insurerLimitMinutes)}</Fact>
        <Fact label="Clock">
          <span className={cn(CLOCK_CLASSES[clock.tone])} data-tone={clock.tone} data-running={data.sentAt !== null}>
            {clock.text}
          </span>
        </Fact>
        <Fact label="Hospital preparation" badge={<AutoBadge />}>
          {formatDuration(data.preparationMinutes, { padMinutes: true })}
        </Fact>
        <Fact label="Treating doctor">{textOrNotSet(data.treatingDoctor)}</Fact>
      </dl>
    </section>
  );
}
