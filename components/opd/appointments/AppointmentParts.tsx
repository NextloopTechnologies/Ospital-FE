"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { CalendarIcon, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { StatusChip, type StatusTone } from "@/components/ui/status-chip";
import { cn } from "@/lib/utils";
import { BOOKED_CHIP_CLASS, formatDayTitle, fromDateKey, toDateKey } from "@/lib/appointments";

// loaded when a date picker is first opened; the Day view never needs it
const Calendar = dynamic(() => import("@/components/ui/calendar").then((m) => m.Calendar), {
  loading: () => <div role="status" aria-label="Loading calendar" className="h-72 w-64" />,
});

/** The small muted label of the filter and booking fields. */
export const LABEL_CLASS = "text-xs font-normal text-muted-foreground";

/** Select options from a value-to-label map, in the map's order. */
export const optionsOf = <T extends string>(labels: Record<T, string>) =>
  (Object.keys(labels) as T[]).map((value) => ({ value, label: labels[value] }));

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

/** A table cell's main line with a smaller detail under it. */
export const TwoLineText = ({ title, detail }: { title: string; detail?: string }) => (
  <>
    <span className="block font-semibold text-foreground">{title}</span>
    <span className="block text-xs text-muted-foreground">{detail}</span>
  </>
);

/** The status chip of a slot or an appointment; Booked is teal in OPD. */
export const AppointmentStatusChip = ({ status, tone, label }: { status: string; tone: StatusTone; label: string }) => (
  <StatusChip tone={tone} label={label} className={status === "booked" ? BOOKED_CHIP_CLASS : undefined} />
);

/** `title` is the tooltip; without `onClick` the button is disabled and `title` says why. */
export type RowAction = { label: string; onClick?: () => void; title?: string; ariaLabel?: string };

/** The buttons in a table row's Action cell. */
export const RowActionButtons = ({ actions }: { actions: RowAction[] }) => (
  <div className="flex flex-wrap gap-2">
    {actions.map(({ label, onClick, title, ariaLabel }) => (
      <Button key={label} size="sm" variant="outline" onClick={onClick} disabled={!onClick} title={title} aria-label={ariaLabel}>
        {label}
      </Button>
    ))}
  </div>
);

export const ErrorText = ({ id, children }: { id?: string; children: React.ReactNode }) => (
  <p id={id} role="alert" className="text-xs font-semibold text-critical-text">
    {children}
  </p>
);

export const LoadError = ({ message, onRetry }: { message: string; onRetry: () => void }) => (
  <div role="alert" className="flex flex-col items-center gap-3 rounded-xl border border-critical bg-critical-bg p-8 text-center">
    <p className="text-sm font-semibold text-critical-text">{message}</p>
    <Button variant="outline" onClick={onRetry}>
      Try again
    </Button>
  </div>
);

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
        <p className="text-sm text-muted-foreground">No open slot left. Add the patient to the wait list.</p>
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
      {error && <ErrorText>{error}</ErrorText>}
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

/** A date shown as "Mon 14 Dec 2026" that opens a calendar. */
export function DayField({ id, value, onChange, className }: { id?: string; value: string; onChange: (date: string) => void; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button id={id} type="button" variant="outline" className={cn("justify-between font-normal", className)}>
          {formatDayTitle(value)}
          <CalendarIcon className="text-muted-foreground" aria-hidden="true" />
        </Button>
      </PopoverTrigger>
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

type SimpleSelectProps<T extends string> = {
  id: string;
  value: T | "";
  onChange: (value: T) => void;
  options: { value: T; label: string }[];
  /** Adds a first option with this label that stands for "" (no filter). */
  allLabel?: string;
  placeholder?: string;
  invalid?: boolean;
};

const ALL = "all"; // Radix does not allow an empty option value

/** A Radix select for plain string options. */
export function SimpleSelect<T extends string>({ id, value, onChange, options, allLabel, placeholder, invalid }: SimpleSelectProps<T>) {
  const items = allLabel ? [{ value: ALL, label: allLabel }, ...options] : options;
  return (
    <Select
      value={value || (allLabel ? ALL : "")}
      onValueChange={(next) => onChange((allLabel && next === ALL ? "" : next) as T)}
    >
      <SelectTrigger id={id} aria-invalid={invalid || undefined} aria-describedby={invalid ? `${id}-error` : undefined} className="w-full">
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {items.map((item) => (
          <SelectItem key={item.value} value={item.value}>
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

type SelectFieldProps<T extends string> = Omit<SimpleSelectProps<T>, "invalid"> & {
  label: string;
  labelClassName?: string;
  required?: boolean;
  error?: string;
};

/** A labelled `SimpleSelect` with its error message. */
export const SelectField = <T extends string>({ label, labelClassName, required, error, ...select }: SelectFieldProps<T>) => (
  <Field label={label} id={select.id} labelClassName={labelClassName} required={required} requiredMark="asterisk" error={error} injectProps={false}>
    <SimpleSelect {...select} invalid={!!error} />
  </Field>
);
