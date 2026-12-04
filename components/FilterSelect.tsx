"use client";

import type { ReactNode } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

// Radix Select rejects an empty-string item value, so "all" travels as a sentinel and maps to "".
const ALL_VALUE = "__all__";

type Option = { value: string; label: string };

// A dropdown whose first option means "no filter" (value ""). Used for the Payer filter and the hospital switcher.
export function FilterSelect({
  value,
  onChange,
  options,
  allLabel,
  ariaLabel,
  icon,
  className = "h-9 w-[9.5rem] bg-white",
  testId,
}: {
  value: string;
  onChange: (value: string) => void;
  options: Option[];
  allLabel: string;
  ariaLabel: string;
  icon?: ReactNode;
  className?: string;
  testId?: string;
}) {
  return (
    <Select value={value || ALL_VALUE} onValueChange={(v) => onChange(v === ALL_VALUE ? "" : v)}>
      <SelectTrigger aria-label={ariaLabel} data-testid={testId} className={className}>
        {icon}
        <SelectValue placeholder={allLabel} />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL_VALUE}>{allLabel}</SelectItem>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
