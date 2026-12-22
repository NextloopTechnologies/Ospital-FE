"use client"

import * as SelectPrimitive from "@radix-ui/react-select"
import { ChevronDownIcon } from "lucide-react"

import {
  OutlinedLabel,
  OutlinedMessages,
  outlinedBoxClasses,
  useOutlinedField,
  type OutlinedCommonProps,
} from "@/components/ui/outlined-field"
import { SelectContent, SelectItem } from "@/components/ui/select"
import { cn } from "@/lib/utils"

type OutlinedSelectOption = {
  value: string
  label: string
  disabled?: boolean
}

type OutlinedSelectProps = OutlinedCommonProps & {
  options: OutlinedSelectOption[]
  /** The selected option's value; "" for none. */
  value: string
  onChange: (value: string) => void
  /** Shown in the field when nothing is selected. */
  placeholder?: string
  /** Defaults to a generated id. Also builds the ids of the helper and error text. */
  id?: string
  name?: string
  required?: boolean
  disabled?: boolean
  /** Lets a long selected value wrap onto more lines instead of being cut short; the field grows to fit. */
  multiline?: boolean
}

/**
 * An outlined dropdown with its label on the top border, matching OutlinedInput: a black border while focused or
 * open, red when invalid. Built on the Radix Select, so the menu, keyboard support and screen-reader
 * names are those of the other selects.
 */
function OutlinedSelect({
  label,
  options,
  value,
  onChange,
  placeholder,
  id,
  name,
  required,
  disabled,
  error,
  helperText,
  size = "md",
  multiline = false,
  className,
  labelClassName,
}: OutlinedSelectProps) {
  const field = useOutlinedField({ id, error, helperText })

  return (
    <div data-slot="outlined-select" className={cn("flex min-w-0 flex-col gap-1", className)}>
      <div className="relative">
        <SelectPrimitive.Root value={value || undefined} onValueChange={onChange} name={name} required={required} disabled={disabled}>
          <SelectPrimitive.Trigger
            id={field.fieldId}
            aria-invalid={field.invalid || undefined}
            aria-required={required || undefined}
            aria-describedby={field.describedBy}
            className={cn(
              outlinedBoxClasses({ size, invalid: field.invalid }),
              "group/trigger flex items-center justify-between gap-2 pr-2.5 text-left data-[placeholder]:text-muted-foreground",
              multiline ? (size === "md" ? "py-2" : "py-1.5") : size === "md" ? "h-10 pointer-coarse:h-11" : "h-8 pointer-coarse:h-11"
            )}
          >
            <span className={cn("min-w-0 flex-1", multiline ? "whitespace-normal" : "truncate")}>
              <SelectPrimitive.Value placeholder={placeholder} />
            </span>
            <SelectPrimitive.Icon asChild>
              <ChevronDownIcon
                aria-hidden="true"
                className="size-4 shrink-0 text-muted-foreground transition-transform duration-150 group-data-[state=open]/trigger:rotate-180"
              />
            </SelectPrimitive.Icon>
          </SelectPrimitive.Trigger>
          <SelectContent>
            {options.map((option) => (
              <SelectItem key={option.value} value={option.value} disabled={option.disabled}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </SelectPrimitive.Root>

        {/* After the trigger so it can follow the trigger's focus and open state (peer) */}
        <OutlinedLabel
          htmlFor={field.fieldId}
          float={value !== "" || placeholder ? "always" : "focus"}
          invalid={field.invalid}
          required={required}
          className={labelClassName}
        >
          {label}
        </OutlinedLabel>
      </div>
      <OutlinedMessages errorId={field.errorId} error={field.message} helperId={field.helperId} helperText={helperText} />
    </div>
  )
}

export { OutlinedSelect }
export type { OutlinedSelectOption, OutlinedSelectProps }
