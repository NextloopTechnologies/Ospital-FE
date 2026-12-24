"use client"

import * as React from "react"
import * as DialogPrimitive from "@radix-ui/react-dialog"
import { XIcon } from "lucide-react"

import { cn } from "@/lib/utils"
import { Button, type ButtonProps } from "@/components/ui/button"

function Dialog({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Root>) {
  return <DialogPrimitive.Root data-slot="dialog" {...props} />
}

function DialogTrigger({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Trigger>) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />
}

function DialogPortal({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Portal>) {
  return <DialogPrimitive.Portal data-slot="dialog-portal" {...props} />
}

function DialogClose({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Close>) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />
}

function DialogOverlay({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Overlay>) {
  return (
    <DialogPrimitive.Overlay
      data-slot="dialog-overlay"
      className={cn(
        "data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 fixed inset-0 z-50 bg-foreground/50",
        className
      )}
      {...props}
    />
  )
}

const DIALOG_SIZES = {
  sm: "sm:max-w-sm",
  md: "sm:max-w-lg",
  lg: "sm:max-w-2xl",
  xl: "sm:max-w-4xl",
} as const

function DialogContent({
  className,
  children,
  showCloseButton = true,
  size = "md",
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Content> & {
  showCloseButton?: boolean
  /** Width on tablet and up; on small screens the dialog fills the width minus a margin. */
  size?: keyof typeof DIALOG_SIZES
}) {
  return (
    <DialogPortal data-slot="dialog-portal">
      <DialogOverlay />
      <DialogPrimitive.Content
        data-slot="dialog-content"
        className={cn(
          "bg-background text-foreground data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 fixed top-[50%] left-[50%] z-50 grid max-h-[90vh] w-full max-w-[calc(100%-2rem)] translate-x-[-50%] translate-y-[-50%] gap-4 overflow-y-auto rounded-xl border p-6 shadow-overlay duration-200",
          DIALOG_SIZES[size],
          className
        )}
        {...props}
      >
        {children}
        {showCloseButton && (
          <DialogPrimitive.Close
            data-slot="dialog-close"
            className="focus-ring absolute top-3 right-3 flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground outline-none disabled:pointer-events-none pointer-coarse:size-11 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4"
          >
            <XIcon />
            <span className="sr-only">Close</span>
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Content>
    </DialogPortal>
  )
}

function DialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-header"
      className={cn("flex flex-col gap-1.5 text-left", className)}
      {...props}
    />
  )
}

function DialogBody({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-body"
      className={cn("flex flex-col gap-4 text-sm", className)}
      {...props}
    />
  )
}

function DialogFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn(
        "flex flex-col-reverse gap-2 sm:flex-row sm:justify-end",
        className
      )}
      {...props}
    />
  )
}

function DialogTitle({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn("text-lg leading-tight font-semibold text-foreground", className)}
      {...props}
    />
  )
}

function DialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn("text-muted-foreground text-sm", className)}
      {...props}
    />
  )
}


// ---- ActionDialog: title, scrolling content and a row of actions, for feature dialogs (forms, confirmations).
// The feature passes its form as children and keeps its own validation and API calls. This lays the dialog out,
// decides when it may close and runs async actions: while one runs it spins and the dialog is locked, and if it
// fails its error is shown above the actions.

type DialogAction = {
  label: React.ReactNode
  /** Return a promise to have the dialog spin this action until it settles and show its error if it fails. */
  onClick: () => void | Promise<unknown>
  variant?: ButtonProps["variant"]
  disabled?: boolean
  /** Spins this button only. `loading` on the dialog spins the primary action and locks everything. */
  loading?: boolean
}

type ActionDialogProps = {
  open: boolean
  /** Called when the dialog asks to close (X, Esc, backdrop). Not called while `loading`. */
  onClose: () => void
  title: React.ReactNode
  description?: React.ReactNode
  /** Keeps the description for screen readers only. */
  hideDescription?: boolean
  children?: React.ReactNode
  /** Width from tablet up (same scale as DialogContent). Default "md". */
  size?: keyof typeof DIALOG_SIZES
  /** Use the whole screen width minus a margin, whatever the size. */
  fullWidth?: boolean
  /** Fixed height (e.g. "80vh"); by default the dialog grows with its content up to 90% of the screen. */
  height?: React.CSSProperties["height"]
  showCloseButton?: boolean
  /** Defaults to true when there is at least one action. */
  showFooter?: boolean
  primaryAction?: DialogAction
  secondaryAction?: DialogAction
  /** More buttons, shown between the secondary and primary actions. */
  extraActions?: DialogAction[]
  /**
   * A submission is running: the dialog stays open, the primary action spins (or the action marked `loading`)
   * and the other actions are disabled, so nothing is sent twice.
   */
  loading?: boolean
  closeOnBackdrop?: boolean
  closeOnEscape?: boolean
  /** Shown when an async action fails without an error message of its own. */
  errorFallback?: string
  className?: string
  bodyClassName?: string
}

type CloseReason = "button" | "escape" | "backdrop"

/** Whether a close request is honoured: never while loading, and Esc and backdrop only when allowed. */
function canClose(
  reason: CloseReason,
  { loading = false, closeOnBackdrop = true, closeOnEscape = true }: Pick<ActionDialogProps, "loading" | "closeOnBackdrop" | "closeOnEscape">
): boolean {
  if (loading) return false
  if (reason === "escape") return closeOnEscape
  if (reason === "backdrop") return closeOnBackdrop
  return true
}

/** The footer buttons: secondary, extra, then primary (primary sits on the right and stacks on top on phones). */
function ActionDialogFooter({
  primaryAction,
  secondaryAction,
  extraActions = [],
  loading = false,
}: Pick<ActionDialogProps, "primaryAction" | "secondaryAction" | "extraActions" | "loading">) {
  // while loading, the primary action spins unless another action says it is the one running
  const spinPrimary = loading && !(secondaryAction?.loading || extraActions.some((a) => a.loading))
  const button = (action: DialogAction, fallback: ButtonProps["variant"], key: string, isPrimary = false) => (
    <Button
      key={key}
      type="button"
      variant={action.variant ?? fallback}
      onClick={action.onClick}
      loading={action.loading || (isPrimary && spinPrimary)}
      disabled={action.disabled || (loading && !action.loading && !(isPrimary && spinPrimary))}
    >
      {action.label}
    </Button>
  )
  return (
    <DialogFooter>
      {secondaryAction && button(secondaryAction, "outline", "secondary")}
      {extraActions.map((action, i) => button(action, "outline", `extra-${i}`))}
      {primaryAction && button(primaryAction, "default", "primary", true)}
    </DialogFooter>
  )
}

function ActionDialog({
  open,
  onClose,
  title,
  description,
  hideDescription = false,
  children,
  size = "md",
  fullWidth = false,
  height,
  showCloseButton = true,
  showFooter,
  primaryAction,
  secondaryAction,
  extraActions,
  loading = false,
  closeOnBackdrop = true,
  closeOnEscape = true,
  errorFallback = "Something went wrong. Try again.",
  className,
  bodyClassName,
}: ActionDialogProps) {
  // the action that is running, by its place in the footer ("primary", "secondary" or "extra-0", …)
  const [running, setRunning] = React.useState<string | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const busy = loading || running !== null
  const rules = { loading: busy, closeOnBackdrop, closeOnEscape }
  const hasActions = !!(primaryAction || secondaryAction || extraActions?.length)
  const footer = showFooter ?? hasActions

  // one action at a time: a click while another runs is ignored, so nothing is sent twice
  const wrap = (action: DialogAction | undefined, key: string): DialogAction | undefined =>
    action && {
      ...action,
      loading: action.loading || running === key,
      onClick: async () => {
        if (busy) return
        setError(null)
        const result = action.onClick()
        if (!(result instanceof Promise)) return
        setRunning(key)
        try {
          await result
        } catch (e) {
          setError(e instanceof Error && e.message ? e.message : errorFallback)
        } finally {
          setRunning(null)
        }
      },
    }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && canClose("button", rules) && onClose()}>
      <DialogContent
        size={size}
        showCloseButton={showCloseButton}
        // header and footer stay put; only the body scrolls, so long forms never hide the actions
        className={cn("flex flex-col gap-0 overflow-y-hidden p-0", fullWidth && "sm:max-w-[calc(100%-2rem)]", className)}
        style={height !== undefined ? { height } : undefined}
        // without a description, tell Radix there is none on purpose
        {...(description ? {} : { "aria-describedby": undefined })}
        onEscapeKeyDown={(event) => !canClose("escape", rules) && event.preventDefault()}
        onInteractOutside={(event) => !canClose("backdrop", rules) && event.preventDefault()}
        aria-busy={loading || undefined}
      >
        <DialogHeader className={cn("px-6 pt-6 pb-4", showCloseButton && "pr-12")}>
          <DialogTitle>{title}</DialogTitle>
          {description && (
            <DialogDescription className={cn("text-xs", hideDescription && "sr-only")}>{description}</DialogDescription>
          )}
        </DialogHeader>
        <DialogBody className={cn("min-h-0 flex-1 overflow-y-auto px-6 pt-1 pb-4", !footer && "pb-6", bodyClassName)}>
          {children}
          {error && (
            <p role="alert" className="rounded-lg border border-critical bg-critical-bg px-3 py-2 text-sm font-semibold text-critical-text">
              {error}
            </p>
          )}
        </DialogBody>
        {footer && (
          <div className="px-6 pt-2 pb-6">
            <ActionDialogFooter
              primaryAction={wrap(primaryAction, "primary")}
              secondaryAction={wrap(secondaryAction, "secondary")}
              extraActions={extraActions?.map((action, i) => wrap(action, `extra-${i}`)!)}
              loading={busy}
            />
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

export {
  ActionDialog,
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
}
export type { ActionDialogProps, DialogAction }
