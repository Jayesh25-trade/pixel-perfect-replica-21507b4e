import { useState, useMemo } from "react";
import { AlertCircle, Edit, ReceiptText, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { FullScreenPage } from "@/components/common/FullScreenPage";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import type { SardarjiPaymentMode } from "@/hooks/use-load-accounts";
import {
  EXTRA_EXPENSE_CATEGORIES,
  addExtraPayment,
  deleteExtraPayment,
  updateExtraPayment,
  useExtraPayments,
  type ExtraPayment,
} from "@/lib/extra-payments";
import { formatDateUI, formatINR2, formatINRWhole, formatTimeUI } from "@/lib/formatters";

interface ExtraPaymentsPageProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ExtraPaymentsPage({ open, onOpenChange }: ExtraPaymentsPageProps) {
  const extraPayments = useExtraPayments();
  const todayIso = new Date().toISOString().split("T")[0]!;

  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState<string>(EXTRA_EXPENSE_CATEGORIES[0]);
  const [amount, setAmount] = useState("");
  const [paymentDate, setPaymentDate] = useState(todayIso);
  const [mode, setMode] = useState<SardarjiPaymentMode>("Cash");
  const [narration, setNarration] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  const totalExtra = useMemo(
    () => Math.round(extraPayments.reduce((sum, p) => sum + p.amount, 0) * 100) / 100,
    [extraPayments],
  );

  const resetForm = () => {
    setEditingId(null);
    setTitle(EXTRA_EXPENSE_CATEGORIES[0]);
    setAmount("");
    setPaymentDate(todayIso);
    setMode("Cash");
    setNarration("");
    setErrorMsg(null);
  };

  const handleStartEdit = (p: ExtraPayment) => {
    setEditingId(p.id);
    setTitle(p.title);
    setAmount(String(p.amount));
    setPaymentDate(p.payment_date);
    setMode(p.mode);
    setNarration(p.narration);
    setErrorMsg(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const amt = parseFloat(amount);
    if (!title.trim()) {
      setErrorMsg("Please select or enter an expense title.");
      return;
    }
    if (isNaN(amt) || amt <= 0) {
      setErrorMsg("Please enter an amount greater than 0.");
      return;
    }
    if (!paymentDate) {
      setErrorMsg("Please select a payment date.");
      return;
    }
    if (!narration.trim()) {
      setErrorMsg("Please write a short narration explaining this expense.");
      return;
    }

    if (editingId) {
      updateExtraPayment(editingId, {
        title: title.trim(),
        amount: amt,
        payment_date: paymentDate,
        mode,
        narration: narration.trim(),
      });
      toast.success("Extra payment updated.");
    } else {
      addExtraPayment({
        title: title.trim(),
        amount: amt,
        payment_date: paymentDate,
        mode,
        narration: narration.trim(),
      });
      toast.success("Extra payment saved and included in Total Investment.");
    }
    resetForm();
  };

  const handleConfirmDelete = () => {
    if (!deleteTargetId) return;
    deleteExtraPayment(deleteTargetId);
    if (editingId === deleteTargetId) resetForm();
    setDeleteTargetId(null);
    toast.success("Extra payment removed.");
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
        title="Extra & Other Payments"
        subtitle="Other business expenses with narration"
        maxWidthClass="max-w-2xl"
      >
        {/* Summary Strip */}
        <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="rounded-xl border border-border bg-card p-4 space-y-1">
            <span className="text-sm font-semibold text-muted-foreground block">
              Total Other Expenses
            </span>
            <p className="text-2xl font-bold text-destructive tabular-nums whitespace-nowrap">
              {formatINRWhole(totalExtra)}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-card p-4 space-y-1">
            <span className="text-sm font-semibold text-muted-foreground block">
              Recorded Entries
            </span>
            <p className="text-2xl font-bold text-foreground tabular-nums whitespace-nowrap">
              {extraPayments.length}
            </p>
          </div>
        </section>

        {/* Add / Edit Extra Expense Form */}
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-border bg-card p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
              <ReceiptText className="h-5 w-5 text-primary" />
              <span>{editingId ? "Edit Extra Payment" : "Add Extra / Other Payment"}</span>
            </h2>
            {editingId && (
              <Button type="button" variant="link" onClick={resetForm}>
                Cancel Edit
              </Button>
            )}
          </div>

          <p className="text-sm text-muted-foreground">
            Use this for expenses outside truck bills (e.g. office, kanta slip, labour, repair,
            travel). Saved payments appear in <strong>Total Investment</strong> and{" "}
            <strong>Payment History</strong>.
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

          {/* Quick Categories */}
          <div className="space-y-2">
            <Label className="text-sm font-semibold">Expense Type</Label>
            <div className="flex flex-wrap gap-2">
              {EXTRA_EXPENSE_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setTitle(cat)}
                  className={`min-h-10 rounded-full border px-3.5 text-sm font-semibold cursor-pointer ${
                    title === cat
                      ? "border-foreground bg-foreground text-card"
                      : "border-border bg-card text-muted-foreground hover:bg-secondary/50"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            <Input
              id="extra-pay-title"
              type="text"
              placeholder="Or type custom expense title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="extra-pay-amt" className="text-sm font-semibold">
                Amount (₹)
              </Label>
              <Input
                id="extra-pay-amt"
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

            <div className="space-y-1.5">
              <Label htmlFor="extra-pay-date" className="text-sm font-semibold">
                Payment Date
              </Label>
              <Input
                id="extra-pay-date"
                type="date"
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                required
              />
            </div>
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

          <div className="space-y-1.5">
            <Label htmlFor="extra-pay-narration" className="text-sm font-semibold">
              Narration / Details
            </Label>
            <Textarea
              id="extra-pay-narration"
              rows={2}
              placeholder="e.g. Dharam kanta weighbridge charges and staff tea"
              value={narration}
              onChange={(e) => setNarration(e.target.value)}
              required
            />
          </div>

          <Button type="submit" variant="primary" className="w-full">
            {editingId ? "Update Extra Payment" : "Save Extra Payment"}
          </Button>
        </form>

        {/* Recorded Extra Payments History */}
        <section className="space-y-3">
          <h2 className="text-lg font-bold text-foreground">
            Other Payments History ({extraPayments.length})
          </h2>

          {extraPayments.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-card p-8 text-center text-base text-muted-foreground">
              No extra payments recorded yet.
            </div>
          ) : (
            <div className="space-y-2.5">
              {extraPayments.map((p) => {
                const timeStr = formatTimeUI(p.created_at);
                return (
                  <div
                    key={p.id}
                    className="rounded-xl border border-border bg-card p-4 flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-base font-bold text-foreground">{p.title}</span>
                        <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold text-foreground">
                          {p.mode}
                        </span>
                      </div>
                      <p className="text-sm text-foreground">{p.narration}</p>
                      <p className="text-xs font-medium text-muted-foreground">
                        {formatDateUI(p.payment_date)}
                        {timeStr ? ` · ${timeStr}` : ""}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-base font-bold text-destructive tabular-nums whitespace-nowrap">
                        −{formatINR2(p.amount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleStartEdit(p)}
                        aria-label="Edit extra payment"
                        className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-border text-foreground hover:bg-secondary cursor-pointer"
                      >
                        <Edit className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTargetId(p.id)}
                        aria-label="Delete extra payment"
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
        title="Delete this extra payment?"
        description="This will remove the expense from your Other Payments & Payment History."
        confirmLabel="Delete"
        cancelLabel="Cancel"
        variant="danger"
        onConfirm={handleConfirmDelete}
      />
    </>
  );
}
