import * as React from "react";
import { cn } from "@/lib/utils";

export interface StatCardProps {
  label: string;
  value: React.ReactNode;
  subtext?: React.ReactNode;
  icon?: React.ReactNode;
  variant?: "default" | "hero";
  emphasize?: boolean;
  onClick?: () => void;
  className?: string;
}

export function StatCard({
  label,
  value,
  subtext,
  icon,
  variant = "default",
  emphasize = false,
  onClick,
  className,
}: StatCardProps) {
  const isHero = variant === "hero";
  const Comp = onClick ? "button" : "div";

  return (
    <Comp
      {...(onClick ? { type: "button" as const, onClick } : {})}
      className={cn(
        "rounded-xl border p-5 sm:p-6 text-left transition-colors flex flex-col justify-between gap-3",
        isHero
          ? "border-primary bg-primary text-primary-foreground"
          : "border-border bg-card text-card-foreground",
        emphasize && !isHero && "border-primary/40",
        onClick &&
          "cursor-pointer hover:border-info focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2 w-full">
        <span
          className={cn(
            "text-[13px] font-semibold uppercase tracking-wide",
            isHero ? "text-primary-foreground/85" : "text-muted-foreground",
          )}
        >
          {label}
        </span>
        {icon && (
          <span
            className={cn(
              "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
              isHero
                ? "bg-primary-foreground/15 text-primary-foreground"
                : "bg-secondary text-foreground",
            )}
          >
            {icon}
          </span>
        )}
      </div>

      <div className="space-y-1.5 w-full">
        <div
          className={cn(
            "font-semibold tracking-tight tabular-nums leading-tight",
            isHero || emphasize ? "text-[28px] sm:text-[32px]" : "text-[28px]",
            isHero ? "text-primary-foreground" : "text-foreground",
          )}
        >
          {value}
        </div>

        {subtext && (
          <div
            className={cn(
              "text-sm leading-normal",
              isHero ? "text-primary-foreground/85" : "text-muted-foreground",
            )}
          >
            {subtext}
          </div>
        )}
      </div>
    </Comp>
  );
}
