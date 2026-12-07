import * as React from "react"
import { AlertCircle } from "lucide-react"

import { cn } from "@/lib/utils"

type FieldProps = {
  label: string
  /** Id of the control. It is also used to build the helper and error ids. */
  id: string
  /** The design system marks required fields with a word, not only an asterisk. */
  required?: boolean
  helper?: string
  /** Plain-language message shown beside the field; marks the control invalid. */
  error?: string
  className?: string
  /** One control (Input, Textarea, native select, ...). It receives id, aria-invalid and aria-describedby. */
  children: React.ReactElement<Record<string, unknown>>
}

// Label above the control, optional helper text, and an error that is announced to screen readers.
function Field({ label, id, required, helper, error, className, children }: FieldProps) {
  const helperId = helper ? `${id}-helper` : undefined
  const errorId = error ? `${id}-error` : undefined
  const describedBy = [errorId, helperId].filter(Boolean).join(" ") || undefined

  return (
    <div data-slot="field" className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-sm font-semibold text-foreground">
        {label}
        {required && <span className="font-normal text-muted-foreground"> · Required</span>}
      </label>
      {React.cloneElement(children, {
        id,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": describedBy,
        "aria-required": required || undefined,
      })}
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
