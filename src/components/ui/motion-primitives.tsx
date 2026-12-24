import { useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, animate, motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

interface PageTransitionProps {
  children: ReactNode;
  className?: string;
}

/**
 * Subtle 200ms fade + 6px rise for switching main views cleanly.
 */
export function PageTransition({ children, className }: PageTransitionProps) {
  const prefersReduced = useReducedMotion();
  return (
    <motion.div
      initial={prefersReduced ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

interface CountUpNumberProps {
  value: number;
  format: (n: number) => string;
  className?: string;
}

/**
 * Counts up from 0 on initial mount only; updates immediately when filters change.
 */
export function CountUpNumber({ value, format, className }: CountUpNumberProps) {
  const prefersReduced = useReducedMotion();
  const hasAnimatedRef = useRef(false);
  const [displayValue, setDisplayValue] = useState<number>(prefersReduced ? value : 0);

  useEffect(() => {
    if (prefersReduced || hasAnimatedRef.current) {
      hasAnimatedRef.current = true;
      setDisplayValue(value);
      return;
    }

    hasAnimatedRef.current = true;
    const controls = animate(0, value, {
      duration: 0.45,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (latest) => setDisplayValue(latest),
      onComplete: () => setDisplayValue(value),
    });

    return () => {
      controls.stop();
    };
  }, [value, prefersReduced]);

  return <span className={className}>{format(displayValue)}</span>;
}

interface AccordionPanelProps {
  open: boolean;
  children: ReactNode;
  className?: string;
}

/**
 * Smooth height + opacity expand/collapse for truck sections and panels.
 */
export function AccordionPanel({ open, children, className }: AccordionPanelProps) {
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return open ? <div className={className}>{children}</div> : null;
  }

  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          className={cn("overflow-hidden", className)}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

interface StepSlideProps {
  stepKey: string | number;
  direction?: number;
  children: ReactNode;
  className?: string;
}

/**
 * Fast horizontal step slide for Add / Edit Load wizards.
 */
export function StepSlide({ stepKey, direction = 1, children, className }: StepSlideProps) {
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={stepKey}
        initial={{ opacity: 0, x: direction >= 0 ? 18 : -18 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: direction >= 0 ? -18 : 18 }}
        transition={{ duration: 0.18, ease: "easeOut" }}
        className={className}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}
