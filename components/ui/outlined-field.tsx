"use client"

import * as React from "react"
import { AlertCircle } from "lucide-react"

import { cn } from "@/lib/utils"

/*
 * Outlined fields: the label sits on the top border, the border turns black while the field is focused (one
 * border, no ring outside it) and red when it is invalid. OutlinedSelect (outlined-select.tsx) uses the same pieces, so every outlined field looks alike.
 */

type OutlinedSize = "sm" | "md"

/** The box: border, corners, colours and states. Put "peer" on the same element so the label can follow it. */
function outlinedBoxClasses({ size = "md", invalid = false }: { size?: OutlinedSize; invalid?: boolean }) {
  return cn(
    "peer w-full min-w-0 rounded-lg border border-input bg-background px-3 text-sm text-foreground transition-colors outline-none",
    "hover:border-foreground placeholder:text-muted-foreground",
    size === "md" ? "min-h-10 pointer-coarse:min-h-11" : "min-h-8 pointer-coarse:min-h-11",
    // focused or open: the same border turns black and 2 px thick; invalid: red. The inset shadow adds the second
    // pixel, so nothing moves and there is only ever one border
    invalid
      ? "border-critical shadow-[inset_0_0_0_1px_var(--critical)] hover:border-critical"
      : "focus:border-foreground focus:shadow-[inset_0_0_0_1px_var(--foreground)] data-[state=open]:border-foreground data-[state=open]:shadow-[inset_0_0_0_1px_var(--foreground)]",
    "disabled:cursor-not-allowed disabled:border-border disabled:bg-muted disabled:text-muted-foreground"
  )
}

/**
 * When the label sits on the border:
 * "always" for a field that always shows something (a value or a placeholder);
 * "auto" for a text box, where it rests inside until the box is focused or has text (the box needs a placeholder,
 * at least " ", for this to work);
 * "focus" rests inside until the field is focused or opened.
 */
type LabelFloat = "always" | "auto" | "focus"

const FLOATING = "top-0 text-xs"
const ON_FOCUS = "peer-focus:top-0 peer-focus:text-xs peer-data-[state=open]:top-0 peer-data-[state=open]:text-xs"

function OutlinedLabel({
  htmlFor,
  float,
  invalid,
  required,
  multiline,
  className,
  children,
}: {
  htmlFor: string
  float: LabelFloat
  invalid?: boolean
  required?: boolean
  /** Rests on the first line of a tall box instead of its middle. */
  multiline?: boolean
  className?: string
  children: React.ReactNode
}) {
  const resting = multiline ? "top-5 text-sm" : "top-1/2 text-sm"
  return (
    <label
      htmlFor={htmlFor}
      className={cn(
        "pointer-events-none absolute left-2 inline-flex max-w-[calc(100%-3rem)] -translate-y-1/2 items-center gap-1.5 truncate bg-background px-1 leading-none whitespace-nowrap text-muted-foreground transition-all duration-150",
        float === "always"
          ? FLOATING
          : cn(resting, ON_FOCUS, float === "auto" && "peer-[:not(:placeholder-shown)]:top-0 peer-[:not(:placeholder-shown)]:text-xs"),
        invalid && "text-critical-text",
        "peer-disabled:text-muted-foreground peer-disabled:opacity-70",
        className
      )}
    >
      {children}
      {required && (
        <>
          <span aria-hidden="true" className="-ml-1 text-critical">
            *
          </span>
          <span className="sr-only"> (required)</span>
        </>
      )}
    </label>
  )
}

/** The error (announced) and helper text under a field. */
function OutlinedMessages({ errorId, error, helperId, helperText }: { errorId?: string; error?: string; helperId?: string; helperText?: string }) {
  return (
    <>
      {error && (
        <p id={errorId} role="alert" className="flex items-center gap-1.5 px-3 text-xs font-semibold text-critical-text">
          <AlertCircle className="size-3.5 shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}
      {helperText && (
        <p id={helperId} className="px-3 text-xs text-muted-foreground">
          {helperText}
        </p>
      )}
    </>
  )
}

/** Ids and aria values shared by every outlined field. */
function useOutlinedField({
  id,
  error,
  helperText,
  describedBy,
  ariaInvalid,
}: {
  id?: string
  error?: boolean | string
  helperText?: string
  /** Ids the caller already points at, kept alongside ours. */
  describedBy?: string
  ariaInvalid?: React.AriaAttributes["aria-invalid"]
}) {
  const generatedId = React.useId()
  const fieldId = id ?? generatedId
  const message = typeof error === "string" && error ? error : undefined
  const invalid = Boolean(error) || (ariaInvalid !== undefined && ariaInvalid !== false && ariaInvalid !== "false")
  const errorId = message ? `${fieldId}-error` : undefined
  const helperId = helperText ? `${fieldId}-helper` : undefined
  return {
    fieldId,
    message,
    invalid,
    errorId,
    helperId,
    describedBy: [errorId, helperId, describedBy].filter(Boolean).join(" ") || undefined,
  }
}

type OutlinedCommonProps = {
  /** Sits on the top border once there is text or a placeholder; inside the box until then. */
  label: React.ReactNode
  /** true marks the field invalid; a message is also shown under it. */
  error?: boolean | string
  helperText?: string
  /** "md" (default) is 40 px tall, like inputs and buttons; "sm" is 32 px, like small buttons. */
  size?: OutlinedSize
  /** Classes for the outer wrapper (width, grid placement, margins). */
  className?: string
  /** Background behind the label; set it to the surface colour when the field is not on white. */
  labelClassName?: string
}

type OutlinedInputProps = OutlinedCommonProps & Omit<React.ComponentProps<"input">, "size">

/** A text box with its label on the top border. Takes every prop a plain input takes. */
function OutlinedInput({
  label,
  error,
  helperText,
  size = "md",
  className,
  labelClassName,
  id,
  required,
  placeholder,
  "aria-describedby": ariaDescribedBy,
  "aria-invalid": ariaInvalid,
  ...props
}: OutlinedInputProps) {
  const field = useOutlinedField({ id, error, helperText, describedBy: ariaDescribedBy, ariaInvalid })
  return (
    <div data-slot="outlined-input" className={cn("flex min-w-0 flex-col gap-1", className)}>
      <div className="relative">
        <input
          id={field.fieldId}
          required={required}
          // a blank placeholder lets the label tell an empty box from a filled one
          placeholder={placeholder || " "}
          aria-invalid={field.invalid || undefined}
          aria-required={required || undefined}
          aria-describedby={field.describedBy}
          className={cn(outlinedBoxClasses({ size, invalid: field.invalid }), size === "md" ? "h-10 pointer-coarse:h-11" : "h-8 pointer-coarse:h-11")}
          {...props}
        />
        <OutlinedLabel htmlFor={field.fieldId} float={placeholder ? "always" : "auto"} invalid={field.invalid} required={required} className={labelClassName}>
          {label}
        </OutlinedLabel>
      </div>
      <OutlinedMessages errorId={field.errorId} error={field.message} helperId={field.helperId} helperText={helperText} />
    </div>
  )
}

type OutlinedTextareaProps = OutlinedCommonProps & React.ComponentProps<"textarea">

/** A multi-line text box with its label on the top border. */
function OutlinedTextarea({
  label,
  error,
  helperText,
  size = "md",
  className,
  labelClassName,
  id,
  required,
  placeholder,
  "aria-describedby": ariaDescribedBy,
  "aria-invalid": ariaInvalid,
  ...props
}: OutlinedTextareaProps) {
  const field = useOutlinedField({ id, error, helperText, describedBy: ariaDescribedBy, ariaInvalid })
  return (
    <div data-slot="outlined-textarea" className={cn("flex min-w-0 flex-col gap-1", className)}>
      <div className="relative">
        <textarea
          id={field.fieldId}
          required={required}
          placeholder={placeholder || " "}
          aria-invalid={field.invalid || undefined}
          aria-required={required || undefined}
          aria-describedby={field.describedBy}
          className={cn(outlinedBoxClasses({ size, invalid: field.invalid }), "block min-h-20 py-2.5 leading-relaxed")}
          {...props}
        />
        <OutlinedLabel
          htmlFor={field.fieldId}
          float={placeholder ? "always" : "auto"}
          invalid={field.invalid}
          required={required}
          multiline
          className={labelClassName}
        >
          {label}
        </OutlinedLabel>
      </div>
      <OutlinedMessages errorId={field.errorId} error={field.message} helperId={field.helperId} helperText={helperText} />
    </div>
  )
}

export { OutlinedInput, OutlinedLabel, OutlinedMessages, OutlinedTextarea, outlinedBoxClasses, useOutlinedField }
export type { LabelFloat, OutlinedCommonProps, OutlinedInputProps, OutlinedSize, OutlinedTextareaProps }
