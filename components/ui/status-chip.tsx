import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import {
  AlertTriangle,
  CheckCheck,
  CheckCircle2,
  Circle,
  Clock,
  Info,
  MinusCircle,
  RefreshCw,
  XCircle,
  type LucideIcon,
} from "lucide-react"

import { cn } from "@/lib/utils"

// One configurable chip for every status. Each tone pairs a colour with its own icon and a word,
// so meaning never depends on colour alone.
const statusChipVariants = cva(
  "inline-flex items-center gap-1.5 whitespace-nowrap rounded-md font-semibold [&_svg]:shrink-0",
  {
    variants: {
      tone: {
        success: "bg-success-bg text-success-text",
        pending: "bg-warning-bg text-warning-text",
        progress: "bg-info-bg text-info-text",
        completed: "bg-success-bg text-success-text",
        failed: "bg-critical-bg text-critical-text",
        warning: "bg-warning-bg text-warning-text",
        inactive: "bg-neutral-bg text-neutral-text",
        info: "bg-info-bg text-info-text",
        neutral: "bg-neutral-bg text-neutral-text",
      },
      size: {
        sm: "px-2 py-0.5 text-xs [&_svg]:size-3",
        md: "px-2.5 py-1 text-sm [&_svg]:size-3.5",
      },
    },
    defaultVariants: { tone: "neutral", size: "sm" },
  }
)

export type StatusTone = NonNullable<VariantProps<typeof statusChipVariants>["tone"]>

export const STATUS_TONE_ICONS: Record<StatusTone, LucideIcon> = {
  success: CheckCircle2,
  pending: Clock,
  progress: RefreshCw,
  completed: CheckCheck,
  failed: XCircle,
  warning: AlertTriangle,
  inactive: MinusCircle,
  info: Info,
  neutral: Circle,
}

type StatusChipProps = Omit<React.ComponentProps<"span">, "children"> &
  VariantProps<typeof statusChipVariants> & {
    /** The visible word. Always provide one; the icon is decorative. */
    label: string
    showIcon?: boolean
  }

function StatusChip({ tone = "neutral", size, label, showIcon = true, className, ...props }: StatusChipProps) {
  const Icon = STATUS_TONE_ICONS[tone ?? "neutral"]
  return (
    <span
      data-slot="status-chip"
      data-tone={tone}
      className={cn(statusChipVariants({ tone, size }), className)}
      {...props}
    >
      {showIcon && <Icon aria-hidden="true" />}
      {label}
    </span>
  )
}

export { StatusChip, statusChipVariants }
export type { StatusChipProps }
