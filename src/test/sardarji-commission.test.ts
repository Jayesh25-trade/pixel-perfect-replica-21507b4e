import { describe, expect, it } from "vitest";
import {
  computeCommissionForDate,
  getSardarjiRateForDate,
  type CommissionRule,
} from "@/lib/sardarji-commission";

describe("Sardarji Commission Effective-Date Schedule", () => {
  const rules: CommissionRule[] = [
    { ratePerTon: 100, effectiveFrom: "2000-01-01" },
    { ratePerTon: 120, effectiveFrom: "2027-01-01" },
    { ratePerTon: 150, effectiveFrom: "2027-06-01" },
  ];

  it("keeps historical loads at their original rate before the effective date", () => {
    expect(getSardarjiRateForDate("2026-11-22", rules)).toBe(100);
    expect(getSardarjiRateForDate("2026-12-31", rules)).toBe(100);
    expect(computeCommissionForDate(20, "2026-12-31", rules)).toBe(2000);
  });

  it("applies the new rate starting strictly on and after the effective date", () => {
    expect(getSardarjiRateForDate("2027-01-01", rules)).toBe(120);
    expect(getSardarjiRateForDate("2027-03-15", rules)).toBe(120);
    expect(computeCommissionForDate(20, "2027-01-01", rules)).toBe(2400);

    expect(getSardarjiRateForDate("2027-06-01", rules)).toBe(150);
    expect(computeCommissionForDate(30.5, "2027-07-10", rules)).toBe(4575);
  });
});
