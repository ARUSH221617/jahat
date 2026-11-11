import * as React from "react"
import { cn } from "@/lib/utils"

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "placeholder:text-muted-foreground selection:bg-[#0381fe] selection:text-white flex min-h-24 w-full rounded-[20px] border border-border/70 bg-muted/30 p-4 text-xs shadow-xs transition-all outline-none disabled:cursor-not-allowed disabled:opacity-50 focus:border-[#0381fe] focus:ring-2 focus:ring-[#0381fe]/20 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive leading-relaxed",
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
