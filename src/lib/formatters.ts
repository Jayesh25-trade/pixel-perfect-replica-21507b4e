/**
 * Display-only formatting helpers for Aarav Traders UI.
 * Business calculations live untouched in src/lib/calculations.ts.
 */

const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

function formatIndianInteger(absIntStr: string): string {
  let lastThree = absIntStr.slice(-3);
  const otherNumbers = absIntStr.slice(0, -3);
  if (otherNumbers !== "") {
    lastThree = "," + lastThree;
  }
  return otherNumbers.replace(/\B(?=(\d{2})+(?!\d))/g, ",") + lastThree;
}

/**
 * Formats currency in whole rupees with Indian grouping for KPI cards:
 * e.g. 2774335.68 -> "₹27,74,336", -5000 -> "-₹5,000".
 */
export function formatINRWhole(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || isNaN(amount)) return "₹0";
  const rounded = Math.round(amount);
  const isNegative = rounded < 0;
  const intStr = String(Math.abs(rounded));
  return `${isNegative ? "-" : ""}₹${formatIndianInteger(intStr)}`;
}

/**
 * Formats currency with exactly 2 decimal places and Indian grouping for detail/ledger tables:
 * e.g. 2774335.68 -> "₹27,74,335.68", 1500 -> "₹1,500.00".
 */
export function formatINR2(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || isNaN(amount)) return "₹0.00";
  const isNegative = amount < 0;
  const fixed = Math.abs(amount).toFixed(2);
  const [intPart = "0", decPart = "00"] = fixed.split(".");
  return `${isNegative ? "-" : ""}₹${formatIndianInteger(intPart)}.${decPart}`;
}

/**
 * Compact Indian currency formatting for tight mobile KPI slots:
 * >= 1 Crore -> "₹1.25 Cr", >= 1 Lakh -> "₹27.74 L", otherwise whole rupees.
 */
export function formatINRCompact(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || isNaN(amount)) return "₹0";
  const abs = Math.abs(amount);
  const sign = amount < 0 ? "-" : "";
  if (abs >= 1_00_00_000) {
    return `${sign}₹${(abs / 1_00_00_000).toFixed(2)} Cr`;
  }
  if (abs >= 1_00_000) {
    return `${sign}₹${(abs / 1_00_000).toFixed(2)} L`;
  }
  return formatINRWhole(amount);
}

/**
 * Formats tonnage with fixed 2 decimal places in UI display:
 * e.g. 32.32 -> "32.32 t", 30 -> "30.00 t".
 */
export function formatTons2(tons: number | null | undefined): string {
  if (tons === null || tons === undefined || isNaN(tons)) return "0.00 t";
  return `${tons.toFixed(2)} t`;
}

/**
 * Formats dates consistently as "5 Dec 2026" (day without leading zero).
 * Parses ISO date prefixes safely without timezone day-shift.
 */
export function formatDateUI(dateInput: string | Date | null | undefined): string {
  if (!dateInput) return "-";
  if (typeof dateInput === "string") {
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateInput.trim());
    if (match) {
      const year = Number(match[1]);
      const monthIdx = Number(match[2]) - 1;
      const day = Number(match[3]);
      const monthName = SHORT_MONTHS[monthIdx];
      if (monthName && day >= 1 && day <= 31) {
        return `${day} ${monthName} ${year}`;
      }
    }
  }
  const d = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (isNaN(d.getTime())) return "-";
  return `${d.getDate()} ${SHORT_MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/**
 * Formats month keys like "2026-12" or "2026-12-01" as "Dec 2026".
 */
export function formatMonthUI(monthInput: string | null | undefined): string {
  if (!monthInput) return "-";
  const match = /^(\d{4})-(\d{2})/.exec(monthInput.trim());
  if (!match) return monthInput;
  const year = match[1];
  const monthIdx = Number(match[2]) - 1;
  const monthName = SHORT_MONTHS[monthIdx];
  return monthName ? `${monthName} ${year}` : monthInput;
}

/**
 * Sanitizes messy stored party names for clean UI display only:
 * e.g. "Prabhudeva textile,, Bhivandi" -> "Prabhudeva textile, Bhivandi".
 */
export function sanitizePartyName(name: string | null | undefined): string {
  if (!name) return "";
  return name
    .replace(/\s*,+\s*,+/g, ", ")
    .replace(/\s*,\s*/g, ", ")
    .replace(/^[,\s]+|[,\s]+$/g, "")
    .replace(/\s{2,}/g, " ");
}

/**
 * Collapses accidental duplicated rupee symbols like "₹₹51,580.74" -> "₹51,580.74".
 */
export function normalizeRupeeText(text: string): string {
  return text.replace(/₹{2,}/g, "₹");
}
