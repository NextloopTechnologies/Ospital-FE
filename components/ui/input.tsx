import * as React from "react"

import { cn } from "@/lib/utils"

// Shared control look, also used by Textarea, Select trigger and native selects.
export const CONTROL_CLASSES =
  "focus-visible:border-primary w-full min-w-0 rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-60 aria-invalid:border-critical aria-invalid:border-2"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        CONTROL_CLASSES,
        "flex h-10 py-1 pointer-coarse:h-11 file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground",
        className
      )}
      {...props}
    />
  )
}

export { Input }
