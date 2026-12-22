"use client";

import { useId, useState } from "react";
import { CalendarIcon, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { OutlinedLabel, outlinedBoxClasses } from "@/components/ui/outlined-field";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { formatDayTitle, fromDateKey, toDateKey } from "@/lib/appointments";

/** Two or more buttons that pick one option (Day / List, Registered / Not registered yet). */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-lg border border-input bg-background p-0.5">
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={cn(
              "focus-ring rounded-md px-3 py-1.5 text-sm font-semibold outline-none pointer-coarse:min-h-11",
              active ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-accent",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

/** Marks a value the system fills in or a step it runs by itself. */
export const AutoBadge = ({ inverted = false }: { inverted?: boolean }) => (
  <span
    className={cn(
      "rounded-full border px-1.5 py-px text-[10px] font-semibold leading-none",
      inverted ? "border-primary-foreground bg-primary-foreground text-primary" : "border-primary text-primary",
    )}
  >
    Auto
  </span>
);

export function InfoNote({
  children,
  auto = false,
  tone = "info",
  className,
}: {
  children: React.ReactNode;
  auto?: boolean;
  /** "warning" (amber) for a change the desk must notice, such as a moved session. */
  tone?: "info" | "warning";
  className?: string;
}) {
  const warning = tone === "warning";
  return (
    <p
      className={cn(
        "flex items-start gap-2 rounded-lg border px-3 py-2 text-xs",
        warning ? "border-warning bg-warning-bg text-warning-text" : "border-primary/40 bg-accent text-foreground",
        className,
      )}
    >
      <Info className={cn("mt-px size-3.5 shrink-0", warning ? "text-warning-text" : "text-primary")} aria-hidden="true" />
      <span className="flex-1">{children}</span>
      {auto && <AutoBadge />}
    </p>
  );
}

/** Open slots as buttons; the chosen one is pressed. */
export function SlotPicker({
  times,
  value,
  onChange,
  label,
  loading = false,
  error,
}: {
  times: string[];
  value: string;
  onChange: (time: string) => void;
  label: string;
  loading?: boolean;
  error?: string;
}) {
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 text-sm font-semibold text-foreground">{label}</legend>
      {loading ? (
        <p role="status" className="text-sm text-muted-foreground">Loading open slots…</p>
      ) : times.length === 0 ? (
        <p className="text-sm text-muted-foreground">No open slots left in this session.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {times.map((time) => (
            <Button
              key={time}
              type="button"
              size="sm"
              variant={time === value ? "default" : "outline"}
              aria-pressed={time === value}
              onClick={() => onChange(time)}
              className="min-w-16"
            >
              {time}
            </Button>
          ))}
        </div>
      )}
      {error && (
        <p role="alert" className="text-xs font-semibold text-critical-text">
          {error}
        </p>
      )}
    </fieldset>
  );
}

/**
 * Size of the OPD form dialogs: wider than the default and at least this tall, so a form has room and the dialog
 * does not jump in height as the form changes. The minimum never exceeds 90% of the screen height (a min-height
 * would otherwise beat the dialog's max-height and run off the screen); the body scrolls past that.
 */
export const FORM_DIALOG = { size: "lg", className: "sm:min-h-[min(34rem,90vh)]" } as const;
export const LARGE_FORM_DIALOG = { size: "xl", className: "sm:min-h-[min(36rem,90vh)]" } as const;
/** The Book and Walk-in dialog: 576px wide, as tall as its content, 20px between sections. */
export const COMPACT_FORM_DIALOG = { size: "md", className: "sm:max-w-xl", bodyClassName: "gap-5 pt-2" } as const;

/** A date shown as "Mon 14 Dec 2026" that opens a calendar. With a label it is an outlined field like the others. */
export function DayField({
  id,
  label,
  value,
  onChange,
  className,
}: {
  id?: string;
  /** Puts the label on the top border, as on OutlinedInput and OutlinedSelect. */
  label?: string;
  value: string;
  onChange: (date: string) => void;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const text = (
    <>
      {formatDayTitle(value)}
      <CalendarIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
    </>
  );
  return (
    <Popover open={open} onOpenChange={setOpen}>
      {label ? (
        <div className={cn("relative min-w-0", className)}>
          <PopoverTrigger asChild>
            <button
              id={fieldId}
              type="button"
              className={cn(outlinedBoxClasses({}), "flex h-10 items-center justify-between gap-2 pr-2.5 text-left pointer-coarse:h-11")}
            >
              {text}
            </button>
          </PopoverTrigger>
          <OutlinedLabel htmlFor={fieldId} float="always">
            {label}
          </OutlinedLabel>
        </div>
      ) : (
        <PopoverTrigger asChild>
          <Button id={fieldId} type="button" variant="outline" className={cn("justify-between font-normal", className)}>
            {text}
          </Button>
        </PopoverTrigger>
      )}
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          selected={fromDateKey(value)}
          defaultMonth={fromDateKey(value)}
          onSelect={(date) => {
            if (!date) return;
            onChange(toDateKey(date));
            setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}

