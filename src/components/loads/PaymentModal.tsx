import { useState, useEffect } from "react";
import { AlertCircle } from "lucide-react";
import { FullScreenPage } from "@/components/common/FullScreenPage";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SegmentedControl } from "@/components/ui/segmented-control";
import type { LoadDetail, Payment } from "@/hooks/use-load-accounts";
import type { PaymentKind, PaymentMode } from "@/lib/calculations";
import { formatINR2, formatINRWhole, formatPartyName, formatTruckNo } from "@/lib/formatters";
import {
  getLoadPurchasePendingIncGst,
  getLoadPurchaseTotalIncGst,
} from "@/lib/sardarji-commission";

interface PaymentModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  load: LoadDetail | null;
  defaultKind?: PaymentKind | undefined;
  editingPayment?: Payment | null | undefined;
  onRecordPayment: (data: {
    load_id: string;
    party_id: string;
    kind: PaymentKind;
    amount: number;
    payment_date: string;
    mode: PaymentMode;
    reference?: string | undefined;
  }) => Promise<void>;
  onUpdatePayment?:
    | ((params: {
        id: string;
        updates: {
          amount: number;
          payment_date: string;
          mode: PaymentMode;
          reference?: string | null | undefined;
        };
        billTotal: number;
        existingOtherPayments: number;
      }) => Promise<void>)
    | undefined;
}

export function PaymentModal({
  open,
  onOpenChange,
  load,
  defaultKind = "sale",
  editingPayment = null,
  onRecordPayment,
  onUpdatePayment,
}: PaymentModalProps) {
  const [kind, setKind] = useState<PaymentKind>(editingPayment?.kind ?? defaultKind);
  const [amount, setAmount] = useState(() => (editingPayment ? String(editingPayment.amount) : ""));
  const [date, setDate] = useState(
    () => editingPayment?.payment_date ?? new Date().toISOString().split("T")[0]!,
  );
  const [mode, setMode] = useState<PaymentMode>(() => editingPayment?.mode ?? "UPI");
  const [reference, setReference] = useState(() => editingPayment?.reference ?? "");
  const [loading, setLoading] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setKind(editingPayment?.kind ?? defaultKind);
      setAmount(editingPayment ? String(editingPayment.amount) : "");
      setReference(editingPayment?.reference ?? "");
      setMode(editingPayment?.mode ?? "UPI");
      setDate(editingPayment?.payment_date ?? new Date().toISOString().split("T")[0]!);
      setValidationError(null);
    }
  }, [open, defaultKind, editingPayment]);

  if (!load || !open) return null;

  let partyId = "";
  let partyName = "";
  let billTotal = 0;
  let existingPaid = 0;
  let remaining = 0;

  if (kind === "purchase") {
    partyId = load.supplier_id;
    partyName = formatPartyName(load.supplier_name) || "Supplier";
    billTotal = getLoadPurchaseTotalIncGst(load);
    existingPaid = load.purchase_paid;
    remaining = getLoadPurchasePendingIncGst(load);
  } else if (kind === "freight") {
    partyId = load.agency_id;
    partyName = formatPartyName(load.agency_name) || "Transport Agency";
    billTotal = load.freight_amount;
    existingPaid = load.freight_paid;
    remaining = load.freight_pending;
  } else if (kind === "sale") {
    partyId = load.buyer_id ?? "";
    partyName = formatPartyName(load.buyer_name) || "Buyer";
    billTotal = load.sale_total ?? 0;
    existingPaid = load.sale_paid;
    remaining = load.sale_pending ?? 0;
  }

  // When editing an existing payment, its own amount is excluded from existingOtherPayments
  const otherPaid = editingPayment
    ? Math.max(0, existingPaid - Number(editingPayment.amount))
    : existingPaid;
  const maxAllowed = editingPayment ? Math.max(0, billTotal - otherPaid) : remaining;

  const isReceipt = kind === "sale";
  const parsedAmount = parseFloat(amount);
  const balanceAfter =
    !isNaN(parsedAmount) && parsedAmount > 0 ? Math.max(0, maxAllowed - parsedAmount) : maxAllowed;

  const handleAmountChange = (val: string) => {
    setAmount(val);
    const num = parseFloat(val);
    if (!isNaN(num) && num > maxAllowed) {
      setValidationError(`Amount cannot be more than ${formatINR2(maxAllowed)}.`);
    } else {
      setValidationError(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = parseFloat(amount);
    if (isNaN(numAmount) || numAmount <= 0) {
      setValidationError("Please enter an amount greater than 0.");
      return;
    }
    if (numAmount > maxAllowed) {
      setValidationError(`Amount cannot be more than ${formatINR2(maxAllowed)}.`);
      return;
    }

    try {
      setLoading(true);
      if (editingPayment && onUpdatePayment) {
        await onUpdatePayment({
          id: editingPayment.id,
          updates: {
            amount: numAmount,
            payment_date: date,
            mode,
            reference: reference.trim() || null,
          },
          billTotal,
          existingOtherPayments: otherPaid,
        });
      } else {
        await onRecordPayment({
          load_id: load.id,
          party_id: partyId,
          kind,
          amount: numAmount,
          payment_date: date,
          mode,
          reference: reference.trim() || undefined,
        });
      }
      setAmount("");
      setReference("");
      onOpenChange(false);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Could not save payment.";
      setValidationError(msg);
    } finally {
      setLoading(false);
    }
  };

  const kindOptions = [
    ...(load.buyer_id ? [{ value: "sale" as const, label: "Buyer (Receive)" }] : []),
    { value: "purchase" as const, label: "Supplier (Pay)" },
    { value: "freight" as const, label: "Transport (Pay)" },
  ];

  return (
    <FullScreenPage
      open={open}
      onClose={() => onOpenChange(false)}
      title={
        editingPayment
          ? isReceipt
            ? "Edit Receipt"
            : "Edit Payment"
          : isReceipt
            ? "Receive Payment"
            : "Record Payment"
      }
      subtitle={formatTruckNo(load.truck_number)}
      maxWidthClass="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {!editingPayment && kindOptions.length > 1 && (
          <div className="space-y-2">
            <Label className="text-sm font-semibold">Payment For</Label>
            <SegmentedControl
              ariaLabel="Payment account"
              value={kind}
              onChange={(val) => {
                setKind(val);
                setAmount("");
                setValidationError(null);
              }}
              options={kindOptions}
            />
          </div>
        )}

        {/* Party & Pending Balance Summary */}
        <section className="rounded-xl border border-border bg-card p-5 space-y-2">
          <p className="text-sm font-semibold text-muted-foreground">{partyName}</p>
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-base text-muted-foreground">
              {isReceipt ? "Maximum to receive" : "Maximum to give"}
            </span>
            <span
              className={`text-[28px] font-bold tabular-nums whitespace-nowrap ${
                isReceipt ? "text-positive" : "text-destructive"
              }`}
            >
              {formatINRWhole(maxAllowed)}
            </span>
          </div>
          <p className="text-sm text-muted-foreground tabular-nums">
            Total bill {formatINR2(billTotal)} · Other paid {formatINR2(otherPaid)}
          </p>
        </section>

        {validationError && (
          <div
            role="alert"
            className="rounded-xl border border-destructive/30 bg-destructive-subtle p-4 flex items-start gap-2.5 text-base text-destructive"
          >
            <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
            <span>{validationError}</span>
          </div>
        )}

        <div className="rounded-xl border border-border bg-card p-5 space-y-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="pay-amount" className="text-sm font-semibold">
                Amount (₹)
              </Label>
              {maxAllowed > 0 && (
                <button
                  type="button"
                  onClick={() => handleAmountChange(String(maxAllowed))}
                  className="text-sm font-semibold text-primary underline cursor-pointer"
                >
                  Fill full {formatINRWhole(maxAllowed)}
                </button>
              )}
            </div>
            <Input
              id="pay-amount"
              type="number"
              inputMode="decimal"
              step="0.01"
              placeholder="0"
              value={amount}
              onChange={(e) => handleAmountChange(e.target.value)}
              required
              disabled={maxAllowed <= 0}
              className="text-xl font-bold"
            />
            {maxAllowed > 0 && !isNaN(parsedAmount) && parsedAmount > 0 && (
              <p className="text-sm text-muted-foreground tabular-nums">
                Balance left after this: {formatINR2(balanceAfter)}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="pay-date" className="text-sm font-semibold">
              Date
            </Label>
            <Input
              id="pay-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-sm font-semibold">Payment Mode</Label>
            <div className="grid grid-cols-2 gap-2">
              {(["UPI", "Cheque"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  className={`h-12 rounded-lg border text-base font-semibold transition-colors cursor-pointer ${
                    mode === m
                      ? "border-foreground bg-secondary text-foreground"
                      : "border-border bg-card text-muted-foreground hover:bg-secondary/50"
                  }`}
                >
                  {m === "UPI" ? "UPI / Bank" : "Cheque"}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="pay-ref" className="text-sm font-semibold">
              Note or Reference (Optional)
            </Label>
            <Input
              id="pay-ref"
              type="text"
              placeholder="Cheque no. or bank note"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
            />
          </div>
        </div>

        <Button
          type="submit"
          variant="primary"
          loading={loading}
          disabled={!partyId || maxAllowed <= 0 || !amount || Boolean(validationError)}
          className="w-full"
        >
          {loading
            ? "Saving..."
            : editingPayment
              ? "Update Payment"
              : isReceipt
                ? "Save Receipt"
                : "Save Payment"}
        </Button>
      </form>
    </FullScreenPage>
  );
}
