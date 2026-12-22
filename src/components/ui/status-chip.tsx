import * as React from "react";
import { cn } from "@/lib/utils";

export type StatusChipTone = "neutral" | "positive" | "rose" | "amber";

const TONE_CLASSES: Record<StatusChipTone, string> = {
  neutral: "border-border bg-neutral-status-subtle text-neutral-status-foreground",
  positive: "border-positive/25 bg-positive-subtle text-positive",
  rose: "border-destructive/25 bg-destructive-subtle text-destructive",
  amber: "border-warning/25 bg-warning-subtle text-warning",
};

export interface StatusChipProps {
  tone?: StatusChipTone;
  icon?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

export function StatusChip({ tone = "neutral", icon, children, className }: StatusChipProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-medium leading-tight whitespace-nowrap",
        TONE_CLASSES[tone],
        className,
      )}
    >
      {icon && <span className="inline-flex shrink-0 items-center">{icon}</span>}
      <span>{children}</span>
    </span>
  );
}
