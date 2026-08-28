import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "inline-flex items-center justify-center rounded-full border px-2.5 py-0.5 text-[10px] font-bold w-fit whitespace-nowrap shrink-0 [&>svg]:size-3 gap-1 [&>svg]:pointer-events-none transition-colors",
  {
    variants: {
      variant: {
        default:
          "border-transparent bg-[#0381fe]/15 text-[#0381fe] border-[#0381fe]/25",
        secondary:
          "border-transparent bg-muted text-muted-foreground border-border/60",
        destructive:
          "border-transparent bg-[#ff647c]/15 text-[#ff647c] border-[#ff647c]/25",
        outline:
          "text-foreground border-border/70",
        accent:
          "border-transparent bg-[#7122fa]/15 text-[#7122fa] border-[#7122fa]/25",
        success:
          "border-transparent bg-[#00c9a7]/15 text-[#00c9a7] border-[#00c9a7]/25",
        warning:
          "border-transparent bg-[#ffa100]/15 text-[#ffa100] border-[#ffa100]/25",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function Badge({
  className,
  variant,
  asChild = false,
  ...props
}: React.ComponentProps<"span"> &
  VariantProps<typeof badgeVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : "span"

  return (
    <Comp
      data-slot="badge"
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  )
}

export { Badge, badgeVariants }
