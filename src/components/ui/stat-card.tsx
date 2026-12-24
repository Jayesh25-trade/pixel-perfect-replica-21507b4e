import * as React from "react";
import { cn } from "@/lib/utils";

export interface StatCardProps {
  label: string;
  badge?: React.ReactNode | undefined;
  value: React.ReactNode;
  subtext?: React.ReactNode | undefined;
  icon?: React.ReactNode | undefined;
  tone?: "default" | "receive" | "pay" | "warning";
  emphasis?: "hero" | "secondary";
  onClick?: (() => void) | undefined;
  className?: string | undefined;
}

export function StatCard({
  label,
  badge,
  value,
  subtext,
  icon,
  tone = "default",
  emphasis = "hero",
  onClick,
  className,
}: StatCardProps) {
  const Comp = onClick ? "button" : "div";
  const isHero = emphasis === "hero";

  return (
    <Comp
      {...(onClick ? { type: "button" as const, onClick } : {})}
      className={cn(
        "rounded-xl border bg-card text-left transition-[background-color,border-color,transform] duration-150 flex flex-col justify-between w-full shadow-card",
        isHero ? "p-5 gap-3" : "p-4 gap-2",
        tone === "warning" ? "border-warning/35" : "border-border",
        onClick &&
          "cursor-pointer hover:bg-secondary/40 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2 w-full">
        <div className="space-y-1 min-w-0">
          <span
            className={cn(
              "font-semibold text-muted-foreground block",
              isHero ? "text-sm" : "text-[13px]",
            )}
          >
            {label}
          </span>
          {badge && <div className="inline-flex">{badge}</div>}
        </div>
        {icon && (
          <span
            className={cn(
              "inline-flex shrink-0 items-center justify-center rounded-lg",
              isHero ? "h-10 w-10" : "h-8 w-8",
              tone === "receive" && "bg-positive-subtle text-positive",
              tone === "pay" && "bg-destructive-subtle text-destructive",
              tone === "warning" && "bg-warning-subtle text-warning",
              tone === "default" && "bg-secondary text-foreground",
            )}
          >
            {icon}
          </span>
        )}
      </div>

      <div className="space-y-1 w-full">
        <div
          className={cn(
            "font-bold tracking-tight tabular-nums leading-tight whitespace-nowrap",
            isHero ? "text-[30px] sm:text-[32px]" : "text-[22px] sm:text-[24px]",
            tone === "receive" && "text-positive",
            tone === "pay" && "text-destructive",
            tone === "warning" && "text-warning",
            tone === "default" && "text-foreground",
          )}
        >
          {value}
        </div>
        {subtext && (
          <p className="text-[13px] sm:text-sm text-muted-foreground leading-normal">{subtext}</p>
        )}
      </div>
    </Comp>
  );
}
