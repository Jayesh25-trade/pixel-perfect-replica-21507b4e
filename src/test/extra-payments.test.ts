import { beforeEach, describe, expect, it } from "vitest";
import {
  EXTRA_PAYMENTS_STORAGE_KEY,
  addExtraPayment,
  deleteExtraPayment,
  getExtraPayments,
  updateExtraPayment,
} from "@/lib/extra-payments";

describe("Extra & Other Business Payments CRUD", () => {
  beforeEach(() => {
    localStorage.removeItem(EXTRA_PAYMENTS_STORAGE_KEY);
  });

  it("supports create, update, and delete with narration", () => {
    const afterAdd = addExtraPayment({
      title: "Weighbridge (Kanta)",
      amount: 450,
      payment_date: "2026-12-22",
      mode: "Cash",
      narration: "Dharam kanta weight slip and staff tea",
    });

    expect(afterAdd).toHaveLength(1);
    const id = afterAdd[0]!.id;
    expect(afterAdd[0]!.narration).toBe("Dharam kanta weight slip and staff tea");

    const afterUpdate = updateExtraPayment(id, {
      title: "Labour / Loading",
      amount: 600,
      payment_date: "2026-12-22",
      mode: "UPI",
      narration: "Updated loading helper charges",
    });
    expect(afterUpdate[0]!.amount).toBe(600);
    expect(afterUpdate[0]!.title).toBe("Labour / Loading");

    deleteExtraPayment(id);
    expect(getExtraPayments()).toHaveLength(0);
  });
});
