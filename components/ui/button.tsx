import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const press = "active:scale-[0.98] active:duration-100"

const buttonVariants = cva(
  "inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-[color,background-color,transform] duration-200 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        // Dark mode matches mysocial-frontend's CalloutButton ("Get Started").
        default: `border border-transparent bg-primary text-primary-foreground hover:bg-primary/90 active:bg-primary/80 dark:border-[#27272A] dark:bg-[#0F0F11] dark:text-white dark:hover:bg-[#1A1A1D] dark:hover:text-[#FAFAFA] dark:active:bg-[#1A1A1D] ${press}`,
        destructive:
          `bg-destructive text-destructive-foreground hover:bg-destructive/90 active:bg-destructive/80 ${press}`,
        outline:
          `border border-input bg-background hover:bg-accent hover:text-accent-foreground active:bg-accent/80 ${press}`,
        secondary:
          `bg-secondary text-secondary-foreground hover:bg-accent active:bg-accent/80 ${press}`,
        ghost: `hover:bg-accent hover:text-accent-foreground active:bg-accent/80 ${press}`,
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-9 rounded-md px-3",
        lg: "h-11 rounded-md px-8",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button"
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    )
  }
)
Button.displayName = "Button"

export { Button, buttonVariants }