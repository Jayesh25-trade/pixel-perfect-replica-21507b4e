import * as React from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryAction?: React.ReactNode;
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  secondaryAction,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "rounded-xl border border-dashed border-border bg-card p-8 sm:p-10 text-center space-y-4",
        className,
      )}
    >
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-secondary text-muted-foreground">
        {icon}
      </div>
      <div className="space-y-1.5 max-w-md mx-auto">
        <h3 className="text-lg font-semibold text-foreground">{title}</h3>
        <p className="text-[15px] text-muted-foreground">{description}</p>
      </div>
      {(actionLabel && onAction) || secondaryAction ? (
        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          {actionLabel && onAction && (
            <Button type="button" variant="primary" onClick={onAction}>
              {actionLabel}
            </Button>
          )}
          {secondaryAction}
        </div>
      ) : null}
    </div>
  );
}
