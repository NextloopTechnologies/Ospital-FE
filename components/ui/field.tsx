import * as React from "react"
import { AlertCircle } from "lucide-react"

import { cn } from "@/lib/utils"

type FieldProps = {
  label: string
  /** Id of the control. It is also used to build the helper and error ids. */
  id: string
  required?: boolean
  /** "word" adds "Required" after the label; "asterisk" shows a red * (read out as "required"). */
  requiredMark?: "word" | "asterisk"
  helper?: string
  /** Plain-language message shown beside the field; marks the control invalid. */
  error?: string
  className?: string
  /** Extra classes for the label, e.g. "text-xs uppercase tracking-wide" for compact forms. */
  labelClassName?: string
  /**
   * true (default): the single child receives id, aria-invalid, aria-describedby and aria-required.
   * false: children are rendered as they are; put the id on the control yourself
   * (use it for composite controls such as a Radix Select, where only the trigger takes the id).
   */
  injectProps?: boolean
  children: React.ReactNode
}

// Label above the control, optional helper text, and an error that is announced to screen readers.
function Field({
  label,
  id,
  required,
  requiredMark = "word",
  helper,
  error,
  className,
  labelClassName,
  injectProps = true,
  children,
}: FieldProps) {
  const helperId = helper ? `${id}-helper` : undefined
  const errorId = error ? `${id}-error` : undefined
  const describedBy = [errorId, helperId].filter(Boolean).join(" ") || undefined

  const control =
    injectProps && React.isValidElement<Record<string, unknown>>(children)
      ? React.cloneElement(children, {
          id,
          "aria-invalid": error ? true : undefined,
          "aria-describedby": describedBy,
          "aria-required": required || undefined,
        })
      : children

  return (
    <div data-slot="field" className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className={cn("text-sm font-semibold text-foreground", labelClassName)}>
        {label}
        {required && requiredMark === "word" && <span className="font-normal text-muted-foreground"> · Required</span>}
        {required && requiredMark === "asterisk" && (
          <>
            <span aria-hidden="true" className="ml-1 text-critical">
              *
            </span>
            <span className="sr-only"> (required)</span>
          </>
        )}
      </label>
      {control}
      {helper && (
        <p id={helperId} className="text-xs text-muted-foreground">
          {helper}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="flex items-center gap-1.5 text-xs font-semibold text-critical-text">
          <AlertCircle className="size-3.5 shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}
    </div>
  )
}

export { Field }
export type { FieldProps }
