import { useEffect, useState } from "react";

export interface CommissionRule {
  ratePerTon: number;
  effectiveFrom: string; // YYYY-MM-DD
}

const STORAGE_KEY = "aarav_sardarji_commission_rules_v1";
const CHANGE_EVENT = "aarav:commission-rules-changed";

export const DEFAULT_COMMISSION_RULES: CommissionRule[] = [
  { ratePerTon: 100, effectiveFrom: "2000-01-01" },
];

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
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

  // Keep latest rate per date, sorted oldest -> newest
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
    const raw = localStorage.getItem(STORAGE_KEY);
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
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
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
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      window.dispatchEvent(new Event(CHANGE_EVENT));
    } catch {
      // ignore storage errors
    }
  }
  return next;
}

/**
 * Returns the active Sardarji Commission rate (₹/ton) for a given date (YYYY-MM-DD).
 * Loads prior to a new rule's effectiveFrom date retain their earlier rate unchanged.
 */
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

/**
 * Computes Sardarji Commission for a load using the rate effective on that load's date.
 */
export function computeCommissionForDate(
  tonsSold: number | null | undefined,
  dateStr?: string | null,
  rules?: CommissionRule[],
): number {
  if (!tonsSold || tonsSold <= 0 || isNaN(tonsSold)) return 0;
  const rate = getSardarjiRateForDate(dateStr, rules);
  return round2(tonsSold * rate);
}

/**
 * React hook subscribing to Sardarji commission rate changes across components.
 */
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
