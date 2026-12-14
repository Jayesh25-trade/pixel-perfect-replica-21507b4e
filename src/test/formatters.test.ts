import { describe, expect, it } from "vitest";
import {
  formatDateUI,
  formatINR2,
  formatINRCompact,
  formatINRWhole,
  formatMonthUI,
  formatTons2,
  normalizeRupeeText,
  sanitizePartyName,
} from "@/lib/formatters";

describe("UI Display Formatters", () => {
  it("formats Indian currency cleanly in whole, 2-decimal, and compact forms", () => {
    expect(formatINRWhole(2774335.68)).toBe("₹27,74,336");
    expect(formatINRWhole(-5000)).toBe("-₹5,000");
    expect(formatINRWhole(null)).toBe("₹0");

    expect(formatINR2(2774335.68)).toBe("₹27,74,335.68");
    expect(formatINR2(1500)).toBe("₹1,500.00");
    expect(formatINR2(-250.5)).toBe("-₹250.50");

    expect(formatINRCompact(2774335.68)).toBe("₹27.74 L");
    expect(formatINRCompact(12500000)).toBe("₹1.25 Cr");
    expect(formatINRCompact(45000)).toBe("₹45,000");
  });

  it("formats tons always to 2 decimal places", () => {
    expect(formatTons2(32.32)).toBe("32.32 t");
    expect(formatTons2(30)).toBe("30.00 t");
    expect(formatTons2(null)).toBe("0.00 t");
  });

  it("formats dates as '5 Dec 2026' and months as 'Dec 2026'", () => {
    expect(formatDateUI("2026-12-05")).toBe("5 Dec 2026");
    expect(formatDateUI("2026-01-12")).toBe("12 Jan 2026");
    expect(formatDateUI(null)).toBe("-");

    expect(formatMonthUI("2026-12")).toBe("Dec 2026");
    expect(formatMonthUI("2026-11-22")).toBe("Nov 2026");
  });

  it("sanitizes duplicate commas in party names and duplicate rupee symbols", () => {
    expect(sanitizePartyName("Prabhudeva textile,, Bhivandi")).toBe("Prabhudeva textile, Bhivandi");
    expect(sanitizePartyName("  radha krishna traders , ,  ")).toBe("radha krishna traders");
    expect(normalizeRupeeText("GST ₹₹51,580.74")).toBe("GST ₹51,580.74");
  });
});
