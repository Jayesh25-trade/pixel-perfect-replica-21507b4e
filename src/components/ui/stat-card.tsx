import * as React from "react";
import { cn } from "@/lib/utils";

export interface StatCardProps {
  label: string;
  value: React.ReactNode;
  subtext?: React.ReactNode | undefined;
  icon?: React.ReactNode | undefined;
  tone?: "default" | "receive" | "pay" | "warning";
  onClick?: (() => void) | undefined;
  className?: string | undefined;
}

export function StatCard({
  label,
  value,
  subtext,
  icon,
  tone = "default",
  onClick,
  className,
}: StatCardProps) {
  const Comp = onClick ? "button" : "div";

  return (
    <Comp
      {...(onClick ? { type: "button" as const, onClick } : {})}
      className={cn(
        "rounded-xl border bg-card p-5 text-left transition-colors flex flex-col justify-between gap-2.5 w-full",
        tone === "warning" ? "border-warning/35" : "border-border",
        onClick &&
          "cursor-pointer hover:bg-secondary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2 w-full">
        <span className="text-sm font-semibold text-muted-foreground">{label}</span>
        {icon && (
          <span
            className={cn(
              "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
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
            "text-[28px] font-bold tracking-tight tabular-nums leading-tight whitespace-nowrap",
            tone === "receive" && "text-positive",
            tone === "pay" && "text-destructive",
            tone === "warning" && "text-warning",
            tone === "default" && "text-foreground",
          )}
        >
          {value}
        </div>
        {subtext && <p className="text-sm text-muted-foreground leading-normal">{subtext}</p>}
      </div>
    </Comp>
  );
}
