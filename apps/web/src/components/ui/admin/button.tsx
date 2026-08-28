import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"
import { Loader2 } from "lucide-react"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[24px] text-xs font-bold transition-all disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 shrink-0 [&_svg]:shrink-0 outline-none focus-visible:ring-2 focus-visible:ring-[#0381fe]/40 shadow-xs cursor-pointer select-none active:scale-[0.98]",
  {
    variants: {
      variant: {
        default:
          "bg-[#0381fe] text-white shadow-xs hover:bg-[#006bd1]",
        destructive:
          "bg-[#ff647c] text-white shadow-xs hover:bg-[#e0536a]",
        outline:
          "border border-border/80 bg-card hover:bg-muted text-foreground shadow-xs",
        secondary:
          "bg-muted/80 text-foreground hover:bg-muted shadow-xs",
        ghost:
          "hover:bg-muted text-muted-foreground hover:text-foreground shadow-none",
        link: "text-[#0381fe] underline-offset-4 hover:underline shadow-none",
        accent:
          "bg-[#7122fa] text-white shadow-xs hover:bg-[#5b14d4]",
        cyanOutline:
          "border border-[#00c9a7] text-[#00c9a7] hover:bg-[#00c9a7]/10 font-bold shadow-xs",
      },
      size: {
        default: "h-10 px-5 py-2.5 has-[>svg]:px-4",
        sm: "h-8.5 rounded-[20px] gap-1.5 px-3.5 has-[>svg]:px-3 text-[11px]",
        lg: "h-12 rounded-[28px] px-7 has-[>svg]:px-5 text-sm",
        icon: "size-10 rounded-[20px]",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export interface ButtonProps
  extends React.ComponentProps<"button">,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
  loading?: boolean
  isLoading?: boolean
  loadingText?: React.ReactNode
}

function Button({
  className,
  variant,
  size,
  asChild = false,
  loading = false,
  isLoading = false,
  loadingText,
  disabled,
  children,
  ...props
}: ButtonProps) {
  const Comp = asChild && !(loading || isLoading) ? Slot : "button"
  const isCurrentlyLoading = loading || isLoading

  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      disabled={disabled || isCurrentlyLoading}
      aria-busy={isCurrentlyLoading || undefined}
      aria-disabled={disabled || isCurrentlyLoading || undefined}
      suppressHydrationWarning
      {...props}
    >
      {isCurrentlyLoading ? (
        <>
          <Loader2
            className={cn(
              "animate-spin shrink-0",
              size === "sm" ? "size-3.5" : size === "lg" ? "size-5" : "size-4"
            )}
          />
          {loadingText !== undefined ? loadingText : children}
        </>
      ) : (
        children
      )}
    </Comp>
  )
}

export { Button, buttonVariants }
