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
 * Formats currency in whole rupees with Indian grouping for cards & lists:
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
 * Formats currency with exactly 2 decimal places and Indian grouping for detail/ledger/PDF:
 * e.g. 1321217.68 -> "₹13,21,217.68", 1500 -> "₹1,500.00".
 */
export function formatINR2(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || isNaN(amount)) return "₹0.00";
  const isNegative = amount < 0;
  const fixed = Math.abs(amount).toFixed(2);
  const [intPart = "0", decPart = "00"] = fixed.split(".");
  return `${isNegative ? "-" : ""}₹${formatIndianInteger(intPart)}.${decPart}`;
}

/**
 * Formats tonnage with fixed 2 decimals and non-breaking space before unit:
 * e.g. 39.06 -> "39.06\u00A0t" so weight and unit stay together cleanly.
 */
export function formatTons2(tons: number | null | undefined): string {
  if (tons === null || tons === undefined || isNaN(tons)) return "0.00\u00A0t";
  return `${tons.toFixed(2)}\u00A0t`;
}

/**
 * Normalizes truck numbers into a consistent single-line format:
 * e.g. "MH05GA4949" -> "MH 05 GA 4949", "MH 43 Y 3913" -> "MH 43 Y 3913".
 */
export function formatTruckNo(truck: string | null | undefined): string {
  if (!truck) return "";
  const compact = truck.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const match = /^([A-Z]{2})([0-9]{1,2})([A-Z]{1,3})([0-9]{1,4})$/.exec(compact);
  if (match) {
    return `${match[1]} ${match[2]} ${match[3]} ${match[4]}`;
  }
  return truck.trim().toUpperCase().replace(/\s+/g, " ");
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
 * Cleans duplicate commas and formats party names in Title Case for display only:
 * e.g. "radha krishna traders" -> "Radha Krishna Traders",
 * "Prabhudeva textile,, Bhivandi" -> "Prabhudeva Textile, Bhivandi".
 */
export function sanitizePartyName(name: string | null | undefined): string {
  if (!name) return "";
  const cleaned = name
    .replace(/\s*,+\s*,+/g, ", ")
    .replace(/\s*,\s*/g, ", ")
    .replace(/^[,\s]+|[,\s]+$/g, "")
    .replace(/\s{2,}/g, " ");

  return cleaned.replace(/\b([a-zA-Z])([a-zA-Z]*)\b/g, (_m, first: string, rest: string) => {
    return `${first.toUpperCase()}${rest.toLowerCase()}`;
  });
}

export const formatPartyName = sanitizePartyName;

/**
 * Collapses accidental duplicated rupee symbols like "₹₹51,580.74" -> "₹51,580.74".
 */
export function normalizeRupeeText(text: string): string {
  return text.replace(/₹{2,}/g, "₹");
}

/**
 * Formats an ISO timestamp's time-of-day as "6:15 PM".
 * Returns empty string if input has no explicit time portion or is invalid.
 */
export function formatTimeUI(dateTimeInput: string | null | undefined): string {
  if (!dateTimeInput) return "";
  const trimmed = dateTimeInput.trim();
  // Pure YYYY-MM-DD dates carry no time-of-day
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return "";
  const d = new Date(trimmed);
  if (isNaN(d.getTime())) return "";
  let hours = d.getHours();
  const minutes = String(d.getMinutes()).padStart(2, "0");
  const suffix = hours >= 12 ? "PM" : "AM";
  hours = hours % 12 || 12;
  return `${hours}:${minutes} ${suffix}`;
}
