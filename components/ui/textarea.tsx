import * as React from "react"

import { cn } from "@/lib/utils"
import { CONTROL_CLASSES } from "@/components/ui/input"

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(CONTROL_CLASSES, "min-h-20 py-2 leading-relaxed", className)}
      {...props}
    />
  )
}

export { Textarea }
