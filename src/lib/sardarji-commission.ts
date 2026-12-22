import { useEffect, useState } from "react";
import type { LoadDetail } from "@/hooks/use-load-accounts";

export interface CommissionRule {
  ratePerTon: number;
  effectiveFrom: string; // YYYY-MM-DD
}

export interface SardarjiPayment {
  id: string;
  amount: number;
  payment_date: string; // YYYY-MM-DD
  mode: "UPI" | "Cash" | "Cheque";
  reference?: string | undefined;
  created_at: string;
}

const RULES_STORAGE_KEY = "aarav_sardarji_commission_rules_v1";
export const SARDARJI_PAYMENTS_STORAGE_KEY = "aarav_sardarji_payments_v1";
const CHANGE_EVENT = "aarav:commission-rules-changed";
const PAYMENTS_EVENT = "aarav:sardarji-payments-changed";

export const DEFAULT_COMMISSION_RULES: CommissionRule[] = [
  { ratePerTon: 100, effectiveFrom: "2000-01-01" },
];

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function createId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `sp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function normalizeRules(rules: CommissionRule[]): CommissionRule[] {
  const valid = rules
    .filter(
      (r) =>
        typeof r.ratePerTon === "number" &&
        !isNaN(r.ratePerTon) &&
        r.ratePerTon >= 0 &&
        /^\d{4}-\d{2}-\d{2}$/.test(r.effectiveFrom),
    )
    .map((r) => ({ ratePerTon: round2(r.ratePerTon), effectiveFrom: r.effectiveFrom }));

  const byDate = new Map<string, CommissionRule>();
  valid.forEach((r) => byDate.set(r.effectiveFrom, r));

  if (byDate.size === 0) {
    return [...DEFAULT_COMMISSION_RULES];
  }

  return Array.from(byDate.values()).sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom));
}

export function getCommissionRules(): CommissionRule[] {
  if (typeof window === "undefined") return DEFAULT_COMMISSION_RULES;
  try {
    const raw = localStorage.getItem(RULES_STORAGE_KEY);
    if (!raw) return DEFAULT_COMMISSION_RULES;
    const parsed = JSON.parse(raw) as CommissionRule[];
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_COMMISSION_RULES;
    return normalizeRules(parsed);
  } catch {
    return DEFAULT_COMMISSION_RULES;
  }
}

export function addOrUpdateCommissionRule(
  ratePerTon: number,
  effectiveFrom: string,
): CommissionRule[] {
  const current = getCommissionRules();
  const next = normalizeRules([...current, { ratePerTon, effectiveFrom }]);
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(RULES_STORAGE_KEY, JSON.stringify(next));
      window.dispatchEvent(new Event(CHANGE_EVENT));
    } catch {
      // ignore storage errors
    }
  }
  return next;
}

export function removeCommissionRule(effectiveFrom: string): CommissionRule[] {
  const current = getCommissionRules();
  const filtered = current.filter((r) => r.effectiveFrom !== effectiveFrom);
  const next = filtered.length > 0 ? normalizeRules(filtered) : [...DEFAULT_COMMISSION_RULES];
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(RULES_STORAGE_KEY, JSON.stringify(next));
      window.dispatchEvent(new Event(CHANGE_EVENT));
    } catch {
      // ignore storage errors
    }
  }
  return next;
}

export function getSardarjiRateForDate(
  dateStr?: string | null,
  rules: CommissionRule[] = getCommissionRules(),
): number {
  const normalized = normalizeRules(rules);
  const targetDate = (dateStr ?? "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(targetDate)) {
    return normalized[normalized.length - 1]?.ratePerTon ?? 100;
  }

  let matchedRate = normalized[0]?.ratePerTon ?? 100;
  for (const rule of normalized) {
    if (rule.effectiveFrom <= targetDate) {
      matchedRate = rule.ratePerTon;
    } else {
      break;
    }
  }
  return matchedRate;
}

export function computeCommissionForDate(
  tonsSold: number | null | undefined,
  dateStr?: string | null,
  rules?: CommissionRule[],
): number {
  if (!tonsSold || tonsSold <= 0 || isNaN(tonsSold)) return 0;
  const rate = getSardarjiRateForDate(dateStr, rules);
  return round2(tonsSold * rate);
}

export function useCommissionRules(): CommissionRule[] {
  const [rules, setRules] = useState<CommissionRule[]>(() => getCommissionRules());

  useEffect(() => {
    const sync = () => setRules(getCommissionRules());
    window.addEventListener(CHANGE_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(CHANGE_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  return rules;
}

// ==========================================
// SARDARJI PAYMENTS CRUD
// ==========================================

export function getSardarjiPayments(): SardarjiPayment[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(SARDARJI_PAYMENTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SardarjiPayment[];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((p) => p && typeof p.amount === "number" && p.amount > 0)
      .sort((a, b) => b.payment_date.localeCompare(a.payment_date));
  } catch {
    return [];
  }
}

function saveSardarjiPayments(list: SardarjiPayment[]): SardarjiPayment[] {
  const sorted = [...list].sort((a, b) => b.payment_date.localeCompare(a.payment_date));
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(SARDARJI_PAYMENTS_STORAGE_KEY, JSON.stringify(sorted));
      window.dispatchEvent(new Event(PAYMENTS_EVENT));
    } catch {
      // ignore storage errors
    }
  }
  return sorted;
}

export function addSardarjiPayment(input: {
  amount: number;
  payment_date: string;
  mode: "UPI" | "Cash" | "Cheque";
  reference?: string | undefined;
}): SardarjiPayment[] {
  const list = getSardarjiPayments();
  const entry: SardarjiPayment = {
    id: createId(),
    amount: round2(input.amount),
    payment_date: input.payment_date,
    mode: input.mode,
    reference: input.reference?.trim() || undefined,
    created_at: new Date().toISOString(),
  };
  return saveSardarjiPayments([entry, ...list]);
}

export function updateSardarjiPayment(
  id: string,
  updates: {
    amount: number;
    payment_date: string;
    mode: "UPI" | "Cash" | "Cheque";
    reference?: string | undefined;
  },
): SardarjiPayment[] {
  const list = getSardarjiPayments();
  const next = list.map((p) =>
    p.id === id
      ? {
          ...p,
          amount: round2(updates.amount),
          payment_date: updates.payment_date,
          mode: updates.mode,
          reference: updates.reference?.trim() || undefined,
        }
      : p,
  );
  return saveSardarjiPayments(next);
}

export function deleteSardarjiPayment(id: string): SardarjiPayment[] {
  const list = getSardarjiPayments();
  return saveSardarjiPayments(list.filter((p) => p.id !== id));
}

export function useSardarjiPayments(): SardarjiPayment[] {
  const [payments, setPayments] = useState<SardarjiPayment[]>(() => getSardarjiPayments());

  useEffect(() => {
    const sync = () => setPayments(getSardarjiPayments());
    window.addEventListener(PAYMENTS_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(PAYMENTS_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  return payments;
}

// ==========================================
// INC-GST HELPER FOR LOAD CARDS & SUMMARY
// ==========================================

export function getLoadPurchaseTotalIncGst(load: LoadDetail): number {
  if (load.material === "coal" && (load.purchase_tcs === undefined || load.purchase_tcs === 0)) {
    return round2(((load.purchase_amount ?? 0) + (load.purchase_gst ?? 0)) * 1.02);
  }
  return round2(load.purchase_total ?? 0);
}

export function getLoadPurchasePendingIncGst(load: LoadDetail): number {
  if (load.material === "coal" && (load.purchase_tcs === undefined || load.purchase_tcs === 0)) {
    return Math.max(0, round2(getLoadPurchaseTotalIncGst(load) - (load.purchase_paid ?? 0)));
  }
  return Math.max(0, round2(load.purchase_pending ?? 0));
}

/**
 * Computes Gross Profit and Net Profit using ALL-IN (inc GST & TCS) figures:
 *   Gross (Before Sardarji) = Sale (inc GST) - Purchase (inc GST & TCS) - Transport
 *   Net Profit = Gross - Sardarji Commission
 */
export function computeLoadIncGstProfit(
  load: LoadDetail,
  rules?: CommissionRule[],
): {
  saleIncGst: number;
  purchaseIncGst: number;
  transport: number;
  grossBeforeSardarji: number;
  commission: number;
  netProfit: number;
} | null {
  if (!load.sale_date || load.sale_total === null || load.sale_total === undefined) {
    return null;
  }
  const saleIncGst = round2(load.sale_total);
  const purchaseIncGst = getLoadPurchaseTotalIncGst(load);
  const transport = round2(load.freight_amount ?? 0);
  const grossBeforeSardarji = round2(saleIncGst - purchaseIncGst - transport);
  const tons = load.tons_received ?? load.tons_bought ?? 0;
  const commission = computeCommissionForDate(tons, load.sale_date || load.load_date, rules);
  const netProfit = round2(grossBeforeSardarji - commission);

  return {
    saleIncGst,
    purchaseIncGst,
    transport,
    grossBeforeSardarji,
    commission,
    netProfit,
  };
}
