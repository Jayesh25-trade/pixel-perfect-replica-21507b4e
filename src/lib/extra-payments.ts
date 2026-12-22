import { useEffect, useState } from "react";
import type { SardarjiPaymentMode } from "@/hooks/use-load-accounts";

export interface ExtraPayment {
  id: string;
  title: string;
  amount: number;
  payment_date: string; // YYYY-MM-DD
  mode: SardarjiPaymentMode;
  narration: string;
  created_at: string;
}

export const EXTRA_EXPENSE_CATEGORIES = [
  "Office / Staff",
  "Weighbridge (Kanta)",
  "Labour / Loading",
  "Repair / Maintenance",
  "Travel / Fuel",
  "Other Expense",
] as const;

export const EXTRA_PAYMENTS_STORAGE_KEY = "aarav_extra_payments_v1";
const EXTRA_PAYMENTS_EVENT = "aarav:extra-payments-changed";

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function createId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `ep_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function getExtraPayments(): ExtraPayment[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(EXTRA_PAYMENTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ExtraPayment[];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((p) => p && typeof p.amount === "number" && p.amount > 0)
      .sort((a, b) => {
        const dateCmp = b.payment_date.localeCompare(a.payment_date);
        if (dateCmp !== 0) return dateCmp;
        return (b.created_at || "").localeCompare(a.created_at || "");
      });
  } catch {
    return [];
  }
}

function saveExtraPayments(list: ExtraPayment[]): ExtraPayment[] {
  const sorted = [...list].sort((a, b) => {
    const dateCmp = b.payment_date.localeCompare(a.payment_date);
    if (dateCmp !== 0) return dateCmp;
    return (b.created_at || "").localeCompare(a.created_at || "");
  });
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(EXTRA_PAYMENTS_STORAGE_KEY, JSON.stringify(sorted));
      window.dispatchEvent(new Event(EXTRA_PAYMENTS_EVENT));
    } catch {
      // ignore storage errors
    }
  }
  return sorted;
}

export function addExtraPayment(input: {
  title: string;
  amount: number;
  payment_date: string;
  mode: SardarjiPaymentMode;
  narration: string;
}): ExtraPayment[] {
  const list = getExtraPayments();
  const entry: ExtraPayment = {
    id: createId(),
    title: input.title.trim() || "Other Expense",
    amount: round2(input.amount),
    payment_date: input.payment_date,
    mode: input.mode,
    narration: input.narration.trim(),
    created_at: new Date().toISOString(),
  };
  return saveExtraPayments([entry, ...list]);
}

export function updateExtraPayment(
  id: string,
  updates: {
    title: string;
    amount: number;
    payment_date: string;
    mode: SardarjiPaymentMode;
    narration: string;
  },
): ExtraPayment[] {
  const list = getExtraPayments();
  const next = list.map((p) =>
    p.id === id
      ? {
          ...p,
          title: updates.title.trim() || "Other Expense",
          amount: round2(updates.amount),
          payment_date: updates.payment_date,
          mode: updates.mode,
          narration: updates.narration.trim(),
        }
      : p,
  );
  return saveExtraPayments(next);
}

export function deleteExtraPayment(id: string): ExtraPayment[] {
  const list = getExtraPayments();
  return saveExtraPayments(list.filter((p) => p.id !== id));
}

export function useExtraPayments(): ExtraPayment[] {
  const [list, setList] = useState<ExtraPayment[]>(() => getExtraPayments());

  useEffect(() => {
    const sync = () => setList(getExtraPayments());
    window.addEventListener(EXTRA_PAYMENTS_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(EXTRA_PAYMENTS_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  return list;
}
