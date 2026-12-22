import { describe, expect, it } from "vitest";
import {
  formatDateUI,
  formatINR2,
  formatINRWhole,
  formatMonthUI,
  formatPartyName,
  formatTimeUI,
  formatTons2,
  formatTruckNo,
  normalizeRupeeText,
  sanitizePartyName,
} from "@/lib/formatters";

describe("UI Display Formatters", () => {
  it("formats Indian currency cleanly up to large crore amounts", () => {
    expect(formatINRWhole(1321217)).toBe("₹13,21,217");
    expect(formatINRWhole(99999999)).toBe("₹9,99,99,999");
    expect(formatINRWhole(-5000)).toBe("-₹5,000");
    expect(formatINRWhole(null)).toBe("₹0");

    expect(formatINR2(1321217.68)).toBe("₹13,21,217.68");
    expect(formatINR2(99999999.99)).toBe("₹9,99,99,999.99");
    expect(formatINR2(1500)).toBe("₹1,500.00");
    expect(formatINR2(-250.5)).toBe("-₹250.50");
  });

  it("formats tons with non-breaking space and 2 decimals", () => {
    expect(formatTons2(39.06)).toBe("39.06\u00A0t");
    expect(formatTons2(30)).toBe("30.00\u00A0t");
    expect(formatTons2(null)).toBe("0.00\u00A0t");
  });

  it("normalizes truck numbers into spaced single-line format", () => {
    expect(formatTruckNo("MH05GA4949")).toBe("MH 05 GA 4949");
    expect(formatTruckNo("MH 43 Y 3913")).toBe("MH 43 Y 3913");
    expect(formatTruckNo("mh45ar2469")).toBe("MH 45 AR 2469");
    expect(formatTruckNo("MH-05-DK-5959")).toBe("MH 05 DK 5959");
  });

  it("formats dates as '5 Dec 2026' and months as 'Dec 2026'", () => {
    expect(formatDateUI("2026-12-05")).toBe("5 Dec 2026");
    expect(formatDateUI("2026-01-12")).toBe("12 Jan 2026");
    expect(formatDateUI(null)).toBe("-");

    expect(formatMonthUI("2026-12")).toBe("Dec 2026");
    expect(formatMonthUI("2026-11-22")).toBe("Nov 2026");

    expect(formatTimeUI("2026-12-22")).toBe("");
    expect(formatTimeUI(null)).toBe("");
    expect(formatTimeUI("2026-12-22T12:30:00Z")).toMatch(/^\d{1,2}:\d{2} (AM|PM)$/);
  });

  it("sanitizes commas, formats party names in Title Case, and collapses duplicate rupee symbols", () => {
    expect(sanitizePartyName("Prabhudeva textile,, Bhivandi")).toBe("Prabhudeva Textile, Bhivandi");
    expect(formatPartyName("  radha krishna traders , ,  ")).toBe("Radha Krishna Traders");
    expect(formatPartyName("deepraj")).toBe("Deepraj");
    expect(normalizeRupeeText("GST ₹₹51,580.74")).toBe("GST ₹51,580.74");
  });
});
