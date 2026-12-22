import { useState, useEffect } from "react";
import { AlertCircle } from "lucide-react";
import { FullScreenPage } from "@/components/common/FullScreenPage";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SegmentedControl } from "@/components/ui/segmented-control";
import type { LoadDetail } from "@/hooks/use-load-accounts";
import type { PaymentKind, PaymentMode } from "@/lib/calculations";
import { formatINR2, formatINRWhole, formatPartyName, formatTruckNo } from "@/lib/formatters";

interface PaymentModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  load: LoadDetail | null;
  defaultKind?: PaymentKind | undefined;
  onRecordPayment: (data: {
    load_id: string;
    party_id: string;
    kind: PaymentKind;
    amount: number;
    payment_date: string;
    mode: PaymentMode;
    reference?: string | undefined;
  }) => Promise<void>;
}

export function PaymentModal({
  open,
  onOpenChange,
  load,
  defaultKind = "sale",
  onRecordPayment,
}: PaymentModalProps) {
  const [kind, setKind] = useState<PaymentKind>(defaultKind);
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().split("T")[0]!);
  const [mode, setMode] = useState<PaymentMode>("UPI");
  const [reference, setReference] = useState("");
  const [loading, setLoading] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setKind(defaultKind);
      setAmount("");
      setReference("");
      setValidationError(null);
      setDate(new Date().toISOString().split("T")[0]!);
    }
  }, [open, defaultKind]);

  if (!load || !open) return null;

  let partyId = "";
  let partyName = "";
  let billTotal = 0;
  let existingPaid = 0;
  let remaining = 0;

  if (kind === "purchase") {
    partyId = load.supplier_id;
    partyName = formatPartyName(load.supplier_name) || "Supplier";
    billTotal = load.purchase_total;
    existingPaid = load.purchase_paid;
    remaining = load.purchase_pending;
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

  const isReceipt = kind === "sale";
  const parsedAmount = parseFloat(amount);
  const balanceAfter =
    !isNaN(parsedAmount) && parsedAmount > 0 ? Math.max(0, remaining - parsedAmount) : remaining;

  const handleAmountChange = (val: string) => {
    setAmount(val);
    const num = parseFloat(val);
    if (!isNaN(num) && num > remaining) {
      setValidationError(`Amount cannot be more than ${formatINR2(remaining)}.`);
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
    if (numAmount > remaining) {
      setValidationError(`Amount cannot be more than ${formatINR2(remaining)}.`);
      return;
    }

    try {
      setLoading(true);
      await onRecordPayment({
        load_id: load.id,
        party_id: partyId,
        kind,
        amount: numAmount,
        payment_date: date,
        mode,
        reference: reference.trim() || undefined,
      });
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
      title={isReceipt ? "Receive Payment" : "Record Payment"}
      subtitle={formatTruckNo(load.truck_number)}
      maxWidthClass="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {kindOptions.length > 1 && (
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
              {isReceipt ? "Pending to receive" : "Pending to give"}
            </span>
            <span
              className={`text-[28px] font-bold tabular-nums whitespace-nowrap ${
                isReceipt ? "text-positive" : "text-destructive"
              }`}
            >
              {formatINRWhole(remaining)}
            </span>
          </div>
          <p className="text-sm text-muted-foreground tabular-nums">
            Total bill {formatINR2(billTotal)} · Paid {formatINR2(existingPaid)}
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
              {remaining > 0 && (
                <button
                  type="button"
                  onClick={() => handleAmountChange(String(remaining))}
                  className="text-sm font-semibold text-primary underline cursor-pointer"
                >
                  Fill full {formatINRWhole(remaining)}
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
              disabled={remaining <= 0}
              className="text-xl font-bold"
            />
            {remaining > 0 && !isNaN(parsedAmount) && parsedAmount > 0 && (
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
          disabled={!partyId || remaining <= 0 || !amount || Boolean(validationError)}
          className="w-full"
        >
          {loading ? "Saving..." : isReceipt ? "Save Receipt" : "Save Payment"}
        </Button>
      </form>
    </FullScreenPage>
  );
}
