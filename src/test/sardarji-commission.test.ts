import { describe, expect, it, beforeEach } from "vitest";
import {
  addSardarjiPayment,
  computeCommissionForDate,
  deleteSardarjiPayment,
  getLoadPurchasePendingIncGst,
  getLoadPurchaseTotalIncGst,
  getSardarjiPayments,
  getSardarjiRateForDate,
  updateSardarjiPayment,
  type CommissionRule,
} from "@/lib/sardarji-commission";
import type { LoadDetail } from "@/hooks/use-load-accounts";

describe("Sardarji Commission Effective-Date Schedule & Payments CRUD", () => {
  const rules: CommissionRule[] = [
    { ratePerTon: 100, effectiveFrom: "2000-01-01" },
    { ratePerTon: 120, effectiveFrom: "2027-01-01" },
    { ratePerTon: 150, effectiveFrom: "2027-06-01" },
  ];

  beforeEach(() => {
    localStorage.clear();
  });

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

  it("supports full CRUD for Sardarji commission payments", () => {
    const afterAdd = addSardarjiPayment({
      amount: 5000,
      payment_date: "2026-12-20",
      mode: "UPI",
      reference: "UTR123",
    });
    expect(afterAdd).toHaveLength(1);
    const createdId = afterAdd[0]!.id;
    expect(afterAdd[0]!.amount).toBe(5000);

    const afterUpdate = updateSardarjiPayment(createdId, {
      amount: 7500,
      payment_date: "2026-12-21",
      mode: "Cash",
      reference: "Cash given",
    });
    expect(afterUpdate[0]!.amount).toBe(7500);
    expect(afterUpdate[0]!.mode).toBe("Cash");

    const afterDelete = deleteSardarjiPayment(createdId);
    expect(afterDelete).toHaveLength(0);
    expect(getSardarjiPayments()).toHaveLength(0);
  });

  it("uses stored SQL purchase_total and purchase_pending without hardcoded 1.02 TCS override", () => {
    const mockCoalLoadWithoutTcs = {
      material: "coal",
      purchase_amount: 100000,
      purchase_gst: 18000,
      purchase_tcs: 0,
      purchase_total: 118000,
      purchase_paid: 50000,
      purchase_pending: 68000,
    } as LoadDetail;

    expect(getLoadPurchaseTotalIncGst(mockCoalLoadWithoutTcs)).toBe(118000);
    expect(getLoadPurchasePendingIncGst(mockCoalLoadWithoutTcs)).toBe(68000);
  });
});
