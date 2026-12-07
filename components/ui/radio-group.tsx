"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

type RadioOption = { value: string; label: string; disabled?: boolean }

type RadioGroupProps = {
  name: string
  legend: string
  options: RadioOption[]
  value?: string
  onValueChange?: (value: string) => void
  orientation?: "vertical" | "horizontal"
  className?: string
}

// Native radio inputs (arrow keys, grouping and form posting come from the browser), styled with the theme.
function RadioGroup({ name, legend, options, value, onValueChange, orientation = "vertical", className }: RadioGroupProps) {
  return (
    <fieldset data-slot="radio-group" className={cn("flex flex-col gap-2", className)}>
      <legend className="mb-1 text-sm font-semibold text-foreground">{legend}</legend>
      <div className={cn("flex gap-3", orientation === "vertical" ? "flex-col" : "flex-row flex-wrap gap-x-6")}>
        {options.map((option) => (
          <label
            key={option.value}
            className={cn(
              "flex items-center gap-2 text-sm text-foreground pointer-coarse:min-h-11",
              option.disabled && "cursor-not-allowed opacity-60"
            )}
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={value === undefined ? undefined : value === option.value}
              disabled={option.disabled}
              onChange={() => onValueChange?.(option.value)}
              className="focus-ring size-4 shrink-0 appearance-none rounded-full border border-input bg-background outline-none transition-colors checked:border-[5px] checked:border-primary disabled:cursor-not-allowed"
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export { RadioGroup }
export type { RadioGroupProps, RadioOption }
