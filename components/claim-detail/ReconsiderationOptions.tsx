"use client";

import { cn } from "@/lib/utils";

export type OptionKey = "reconsideration" | "accept" | "writeoff";

export const OPTIONS: { key: OptionKey; title: string; description: string }[] = [
  { key: "reconsideration", title: "Ask for reconsideration", description: "Send a reasoned letter with papers. Best when the records support the claim." },
  { key: "accept", title: "Accept the rejection", description: "Record that the insurer was right. The claim moves to closed." },
  { key: "writeoff", title: "Propose a write-off", description: "The money will not be recovered. The hospital administrator must approve with a reason." },
];

type Props = { value: OptionKey; onChange: (key: OptionKey) => void };

/** Three radio-style cards. Choosing one only changes the section shown below; it sends, closes or writes off nothing. */
export default function ReconsiderationOptions({ value, onChange }: Props) {
  return (
    <fieldset className="rounded-xl border bg-card p-4 shadow-card md:p-5">
      <legend className="float-left mb-3 w-full text-base font-semibold text-foreground">What do you want to do?</legend>
      <div className="clear-both grid grid-cols-1 gap-3 lg:grid-cols-3">
        {OPTIONS.map((option) => {
          const selected = option.key === value;
          return (
            <label
              key={option.key}
              data-selected={selected}
              className={cn(
                "flex min-w-0 cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors pointer-coarse:min-h-11",
                selected ? "border-2 border-primary bg-primary-tint" : "bg-card hover:bg-neutral-bg",
              )}
            >
              <input
                type="radio"
                name="reconsideration-option"
                value={option.key}
                checked={selected}
                onChange={() => onChange(option.key)}
                className="focus-ring mt-0.5 size-4 shrink-0 appearance-none rounded-full border border-input bg-background outline-none transition-colors checked:border-[5px] checked:border-primary"
              />
              <span className="min-w-0">
                <span className="block break-words text-sm font-semibold text-foreground">{option.title}</span>
                <span className="mt-1 block break-words text-xs text-muted-foreground">{option.description}</span>
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
