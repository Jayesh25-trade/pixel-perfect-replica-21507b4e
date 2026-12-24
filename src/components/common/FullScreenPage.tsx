import { useEffect } from "react";
import { ArrowLeft } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

interface FullScreenPageProps {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  rightSlot?: React.ReactNode;
  footer?: React.ReactNode;
  maxWidthClass?: string;
  children: React.ReactNode;
}

/**
 * Full-screen page overlay with top-left Back arrow for elderly-friendly clarity on 360px+ screens.
 * Supports Esc key to navigate back.
 */
export function FullScreenPage({
  open,
  onClose,
  title,
  subtitle,
  rightSlot,
  footer,
  maxWidthClass = "max-w-3xl",
  children,
}: FullScreenPageProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const prefersReduced = useReducedMotion();

  if (!open) return null;

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      initial={prefersReduced ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
      className="fixed inset-0 z-50 flex flex-col bg-background text-foreground print:static print:inset-auto"
    >
      {/* Top Bar with Back Arrow */}
      <header className="no-print shrink-0 border-b border-border bg-card safe-top">
        <div
          className={cn(
            "mx-auto flex min-h-16 items-center justify-between gap-3 px-4 py-2",
            maxWidthClass,
          )}
        >
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onClose}
              aria-label="Back"
              className="inline-flex h-12 min-w-12 items-center justify-center gap-1.5 rounded-lg border border-border bg-card px-3 text-base font-semibold text-foreground hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer shrink-0"
            >
              <ArrowLeft className="h-5 w-5" />
              <span className="hidden sm:inline">Back</span>
            </button>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-bold text-foreground truncate leading-snug">
                {title}
              </h1>
              {subtitle && (
                <p className="text-sm text-muted-foreground truncate leading-snug">{subtitle}</p>
              )}
            </div>
          </div>
          {rightSlot && <div className="shrink-0 flex items-center gap-2">{rightSlot}</div>}
        </div>
      </header>

      {/* Scrollable Page Content */}
      <div className="flex-1 overflow-y-auto print:overflow-visible">
        <div className={cn("mx-auto px-4 py-4 sm:py-6 space-y-4", maxWidthClass)}>{children}</div>
      </div>

      {/* Sticky Bottom Action Area */}
      {footer && (
        <footer className="no-print shrink-0 border-t border-border bg-card safe-bottom">
          <div className={cn("mx-auto px-4 py-3", maxWidthClass)}>{footer}</div>
        </footer>
      )}
    </motion.div>
  );
}
