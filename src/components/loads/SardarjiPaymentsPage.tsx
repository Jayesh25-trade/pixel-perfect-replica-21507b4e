import { useState, useMemo } from "react";
import { AlertCircle, Edit, Trash2, Scale } from "lucide-react";
import { FullScreenPage } from "@/components/common/FullScreenPage";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import type {
  LoadDetail,
  SardarjiPaymentMode,
  SardarjiPaymentRecord,
} from "@/hooks/use-load-accounts";
import {
  computeCommissionForDate,
  getSardarjiRateForDate,
  useCommissionRules,
} from "@/lib/sardarji-commission";
import {
  formatDateUI,
  formatINR2,
  formatINRWhole,
  formatTimeUI,
  formatTons2,
} from "@/lib/formatters";

interface SardarjiPaymentsPageProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  loads: LoadDetail[];
  sardarjiPayments: SardarjiPaymentRecord[];
  onAddPayment?:
    | ((data: {
        amount: number;
        payment_date: string;
        mode: SardarjiPaymentMode;
        reference?: string | null | undefined;
      }) => Promise<unknown>)
    | undefined;
  onUpdatePayment?:
    | ((params: {
        id: string;
        updates: {
          amount: number;
          payment_date: string;
          mode: SardarjiPaymentMode;
          reference?: string | null | undefined;
        };
      }) => Promise<unknown>)
    | undefined;
  onDeletePayment?: ((id: string) => Promise<unknown>) | undefined;
}

export function SardarjiPaymentsPage({
  open,
  onOpenChange,
  loads,
  sardarjiPayments,
  onAddPayment,
  onUpdatePayment,
  onDeletePayment,
}: SardarjiPaymentsPageProps) {
  const commissionRules = useCommissionRules();

  const todayIso = new Date().toISOString().split("T")[0]!;
  const currentRate = getSardarjiRateForDate(todayIso, commissionRules);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [amount, setAmount] = useState("");
  const [paymentDate, setPaymentDate] = useState(todayIso);
  const [mode, setMode] = useState<SardarjiPaymentMode>("UPI");
  const [reference, setReference] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const { totalCommission, totalTonsSold, totalPaid, pendingAmount } = useMemo(() => {
    let earned = 0;
    let tonsSold = 0;
    loads.forEach((l) => {
      if (l.sale_date) {
        const tons = l.tons_received ?? l.tons_bought ?? 0;
        tonsSold += tons;
        earned += computeCommissionForDate(tons, l.sale_date || l.load_date, commissionRules);
      }
    });
    const paid = sardarjiPayments.reduce((sum, p) => sum + p.amount, 0);
    return {
      totalCommission: Math.round(earned * 100) / 100,
      totalTonsSold: tonsSold,
      totalPaid: Math.round(paid * 100) / 100,
      pendingAmount: Math.max(0, Math.round((earned - paid) * 100) / 100),
    };
  }, [loads, commissionRules, sardarjiPayments]);

  const resetForm = () => {
    setEditingId(null);
    setAmount("");
    setPaymentDate(todayIso);
    setMode("UPI");
    setReference("");
    setErrorMsg(null);
  };

  const handleStartEdit = (p: SardarjiPaymentRecord) => {
    setEditingId(p.id);
    setAmount(String(p.amount));
    setPaymentDate(p.payment_date);
    setMode(p.mode);
    setReference(p.reference ?? "");
    setErrorMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const amt = parseFloat(amount);
    if (isNaN(amt) || amt <= 0) {
      setErrorMsg("Please enter an amount greater than 0.");
      return;
    }
    if (!paymentDate) {
      setErrorMsg("Please select payment date.");
      return;
    }

    try {
      setSaving(true);
      if (editingId && onUpdatePayment) {
        await onUpdatePayment({
          id: editingId,
          updates: {
            amount: amt,
            payment_date: paymentDate,
            mode,
            reference: reference.trim() || null,
          },
        });
      } else if (!editingId && onAddPayment) {
        await onAddPayment({
          amount: amt,
          payment_date: paymentDate,
          mode,
          reference: reference.trim() || null,
        });
      }
      resetForm();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not save payment. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTargetId || !onDeletePayment) return;
    try {
      setDeleting(true);
      await onDeletePayment(deleteTargetId);
      if (editingId === deleteTargetId) resetForm();
      setDeleteTargetId(null);
    } finally {
      setDeleting(false);
    }
  };

  if (!open) return null;

  return (
    <>
      <FullScreenPage
        open={open}
        onClose={() => {
          resetForm();
          onOpenChange(false);
        }}
        title="Sardarji Commission"
        subtitle={`Current rate ₹${currentRate}/t · ${formatTons2(totalTonsSold)} sold`}
        maxWidthClass="max-w-2xl"
      >
        {/* Summary Strip: Remaining Big First, then Total & Paid */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-xl border border-warning/35 bg-card p-4 space-y-1">
            <span className="text-sm font-semibold text-muted-foreground block">
              Remaining to Pay
            </span>
            <p
              className={`text-2xl font-bold tabular-nums whitespace-nowrap ${
                pendingAmount > 0 ? "text-warning" : "text-positive"
              }`}
            >
              {formatINRWhole(pendingAmount)}
            </p>
          </div>

          <div className="rounded-xl border border-border bg-card p-4 space-y-1">
            <span className="text-sm font-semibold text-muted-foreground block">
              Total Commission
            </span>
            <p className="text-2xl font-bold text-foreground tabular-nums whitespace-nowrap">
              {formatINRWhole(totalCommission)}
            </p>
          </div>

          <div className="rounded-xl border border-border bg-card p-4 space-y-1">
            <span className="text-sm font-semibold text-muted-foreground block">
              Paid (In Investment)
            </span>
            <p className="text-2xl font-bold text-foreground tabular-nums whitespace-nowrap">
              {formatINRWhole(totalPaid)}
            </p>
          </div>
        </section>

        {/* Add / Edit Payment Form */}
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-border bg-card p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
              <Scale className="h-5 w-5 text-warning" />
              <span>{editingId ? "Edit Sardarji Payment" : "Pay Sardarji Commission"}</span>
            </h2>
            {editingId && (
              <Button type="button" variant="link" onClick={resetForm}>
                Cancel Edit
              </Button>
            )}
          </div>

          <p className="text-sm text-muted-foreground">
            Money paid to Sardarji is added to your <strong>Total Investment</strong> on the Home
            page.
          </p>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-lg border border-destructive/30 bg-destructive-subtle p-3.5 flex items-start gap-2 text-sm text-destructive"
            >
              <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="sardarji-pay-amt" className="text-sm font-semibold">
                Amount (₹)
              </Label>
              {pendingAmount > 0 && !editingId && (
                <button
                  type="button"
                  onClick={() => setAmount(String(pendingAmount))}
                  className="text-sm font-semibold text-primary underline cursor-pointer"
                >
                  Fill pending {formatINRWhole(pendingAmount)}
                </button>
              )}
            </div>
            <Input
              id="sardarji-pay-amt"
              type="number"
              inputMode="decimal"
              step="0.01"
              placeholder="0"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
              className="text-xl font-bold"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="sardarji-pay-date" className="text-sm font-semibold">
                Payment Date
              </Label>
              <Input
                id="sardarji-pay-date"
                type="date"
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-sm font-semibold">Payment Mode</Label>
              <div className="grid grid-cols-4 gap-2">
                {(["Bank", "UPI", "Cash", "Cheque"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMode(m)}
                    className={`h-12 rounded-lg border text-sm font-semibold cursor-pointer ${
                      mode === m
                        ? "border-foreground bg-secondary text-foreground"
                        : "border-border bg-card text-muted-foreground"
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="sardarji-pay-ref" className="text-sm font-semibold">
              Note / Reference (Optional)
            </Label>
            <Input
              id="sardarji-pay-ref"
              type="text"
              placeholder="e.g. Paid via UPI or Cash"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
            />
          </div>

          <Button type="submit" variant="primary" loading={saving} className="w-full">
            {editingId ? "Update Payment" : "Save Payment to Sardarji"}
          </Button>
        </form>

        {/* Payment History (CRUD Read/Update/Delete) */}
        <section className="space-y-3">
          <h2 className="text-lg font-bold text-foreground">
            Payment History ({sardarjiPayments.length})
          </h2>

          {sardarjiPayments.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-card p-8 text-center text-base text-muted-foreground">
              No payments paid to Sardarji yet.
            </div>
          ) : (
            <div className="space-y-2.5">
              {sardarjiPayments.map((p) => {
                const timeStr = formatTimeUI(p.created_at);
                return (
                  <div
                    key={p.id}
                    className="rounded-xl border border-border bg-card p-4 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-base font-bold text-foreground">
                        {formatDateUI(p.payment_date)}
                        {timeStr ? (
                          <span className="text-sm font-medium text-muted-foreground ml-1.5">
                            · {timeStr}
                          </span>
                        ) : null}
                      </p>
                      <p className="text-sm text-muted-foreground truncate">
                        {p.mode}
                        {p.reference ? ` · ${p.reference}` : ""}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-base font-bold text-foreground tabular-nums whitespace-nowrap">
                        {formatINR2(p.amount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleStartEdit(p)}
                        aria-label="Edit payment"
                        className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-border text-foreground hover:bg-secondary cursor-pointer"
                      >
                        <Edit className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTargetId(p.id)}
                        aria-label="Delete payment"
                        className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-border text-destructive hover:bg-destructive-subtle cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </FullScreenPage>

      <ConfirmDialog
        open={Boolean(deleteTargetId)}
        onOpenChange={(isOpen) => {
          if (!isOpen) setDeleteTargetId(null);
        }}
        title="Delete Sardarji payment?"
        description="This will remove the payment record and update Total Investment."
        confirmLabel="Delete"
        cancelLabel="Cancel"
        variant="danger"
        loading={deleting}
        onConfirm={handleConfirmDelete}
      />
    </>
  );
}
