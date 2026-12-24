import { cva } from "class-variance-authority";

/**
 * Three core button styles (48px tall):
 * 1. primary (solid green #0F7B55)
 * 2. secondary / outline (white surface, navy border & text)
 * 3. link (text link)
 * (`destructive` / `danger` is reserved for delete confirmation dialogs only.)
 */
export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-base font-semibold transition-[transform,background-color,border-color,color,box-shadow] duration-150 active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-60 cursor-pointer [&_svg]:pointer-events-none [&_svg]:size-5 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary-hover shadow-card",
        primary: "bg-primary text-primary-foreground hover:bg-primary-hover shadow-card",
        outline: "border border-border bg-card text-foreground hover:bg-secondary shadow-card",
        secondary: "border border-border bg-card text-foreground hover:bg-secondary shadow-card",
        ghost: "text-foreground hover:bg-secondary",
        link: "text-foreground underline-offset-4 hover:underline px-2 active:scale-100",
        destructive:
          "bg-destructive text-destructive-foreground hover:bg-destructive/90 shadow-card",
        danger: "bg-destructive text-destructive-foreground hover:bg-destructive/90 shadow-card",
      },
      size: {
        default: "min-h-12 h-12 px-5 py-2.5 text-base",
        md: "min-h-12 h-12 px-5 py-2.5 text-base",
        sm: "min-h-11 h-11 px-4 py-2 text-sm",
        lg: "min-h-12 h-12 px-6 text-base",
        icon: "h-12 w-12",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);
