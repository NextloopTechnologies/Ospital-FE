"use client"

import { useTheme } from "next-themes"
import { AlertTriangle, CheckCircle2, Info, XCircle } from "lucide-react"
import { Toaster as Sonner, ToasterProps } from "sonner"

// Toasts follow the status tones: each type has its own icon and light background, so colour is never the only cue.
// sonner renders the list as an aria-live region, so messages are announced to screen readers.
export const TOAST_CLASSES = {
  toast: "!rounded-lg !border !shadow-overlay !text-sm !font-medium",
  // line breaks and blank lines are kept as sent, and long text wraps instead of being cut off
  content: "min-w-0 flex-1",
  title: "whitespace-pre-wrap [overflow-wrap:anywhere]",
  description: "whitespace-pre-wrap [overflow-wrap:anywhere]",
  success: "!bg-success-bg !text-success-text !border-success",
  error: "!bg-critical-bg !text-critical-text !border-critical",
  warning: "!bg-warning-bg !text-warning-text !border-warning",
  info: "!bg-info-bg !text-info-text !border-info",
  closeButton: "!bg-background !text-foreground !border-input",
} as const

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = "light" } = useTheme()

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      className="toaster group"
      position="top-right"
      closeButton
      icons={{
        success: <CheckCircle2 className="size-4" aria-hidden="true" />,
        error: <XCircle className="size-4" aria-hidden="true" />,
        warning: <AlertTriangle className="size-4" aria-hidden="true" />,
        info: <Info className="size-4" aria-hidden="true" />,
      }}
      toastOptions={{ classNames: TOAST_CLASSES }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
        } as React.CSSProperties
      }
      {...props}
    />
  )
}

export { Toaster }
