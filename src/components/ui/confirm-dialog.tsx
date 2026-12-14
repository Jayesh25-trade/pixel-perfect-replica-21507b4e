import * as React from "react";
import { AlertTriangle } from "lucide-react";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "default" | "danger";
  /** Optional string user must type verbatim before confirm becomes enabled */
  confirmTextMatch?: string;
  confirmTextLabel?: string;
  loading?: boolean;
  onConfirm: () => void | Promise<void>;
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  variant = "default",
  confirmTextMatch,
  confirmTextLabel,
  loading = false,
  onConfirm,
}: ConfirmDialogProps) {
  const [typedText, setTypedText] = React.useState("");

  React.useEffect(() => {
    if (open) {
      setTypedText("");
    }
  }, [open]);

  const isMatchValid = confirmTextMatch
    ? typedText.trim().toUpperCase() === confirmTextMatch.trim().toUpperCase()
    : true;

  const handleConfirm = async () => {
    if (!isMatchValid || loading) return;
    await onConfirm();
  };

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="rounded-xl border border-border bg-card max-w-md">
        <AlertDialogHeader>
          <div className="flex items-start gap-3">
            {variant === "danger" && (
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-destructive-subtle text-destructive">
                <AlertTriangle className="h-5 w-5" />
              </div>
            )}
            <div className="space-y-1.5 text-left">
              <AlertDialogTitle className="text-lg font-semibold text-foreground">
                {title}
              </AlertDialogTitle>
              <AlertDialogDescription className="text-[15px] text-muted-foreground leading-relaxed">
                {description}
              </AlertDialogDescription>
            </div>
          </div>
        </AlertDialogHeader>

        {confirmTextMatch && (
          <div className="space-y-1.5 pt-1">
            <Label htmlFor="confirm-match-input" className="text-sm font-semibold text-foreground">
              {confirmTextLabel ?? `Type "${confirmTextMatch}" to confirm`}
            </Label>
            <Input
              id="confirm-match-input"
              value={typedText}
              onChange={(e) => setTypedText(e.target.value)}
              placeholder={confirmTextMatch}
              autoComplete="off"
              className="font-mono uppercase"
            />
          </div>
        )}

        <AlertDialogFooter className="gap-2 sm:gap-2 pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={loading}
          >
            {cancelLabel}
          </Button>
          <Button
            type="button"
            variant={variant === "danger" ? "danger" : "primary"}
            disabled={!isMatchValid}
            loading={loading}
            onClick={handleConfirm}
          >
            {confirmLabel}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
