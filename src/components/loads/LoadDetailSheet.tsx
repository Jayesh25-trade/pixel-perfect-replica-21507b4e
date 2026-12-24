import { useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  CreditCard,
  Download,
  Edit,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Trash2,
} from "lucide-react";
import { FullScreenPage } from "@/components/common/FullScreenPage";
import { Button } from "@/components/ui/button";
import { StatusChip } from "@/components/ui/status-chip";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import type { LoadDetail, Payment } from "@/hooks/use-load-accounts";
import type { PaymentKind } from "@/lib/calculations";
import {
  computeLoadIncGstProfit,
  getLoadPurchasePendingIncGst,
  getLoadPurchaseTotalIncGst,
  getSardarjiRateForDate,
  useCommissionRules,
} from "@/lib/sardarji-commission";
import {
  formatDateUI,
  formatINR2,
  formatINRWhole,
  formatPartyName,
  formatTons2,
  formatTruckNo,
} from "@/lib/formatters";
import { type EnrichedChallan, findMatchingChallan } from "@/hooks/use-formomatic-challans";
import { generateAaravChallanPdf } from "@/utils/generateChallanPdf";

interface LoadDetailSheetProps {
  load: LoadDetail | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  payments?: Payment[];
  onRecordPaymentClick: (load: LoadDetail, kind?: PaymentKind) => void;
  onEditPaymentClick?: (load: LoadDetail, payment: Payment) => void;
  onEditLoadClick: (load: LoadDetail) => void;
  onSoftDelete: (id: string) => Promise<void>;
  onDeletePayment?: (paymentId: string) => Promise<void>;
  challans?: EnrichedChallan[] | undefined;
}

export function LoadDetailSheet({
  load,
  open,
  onOpenChange,
  payments = [],
  onRecordPaymentClick,
  onEditPaymentClick,
  onEditLoadClick,
  onSoftDelete,
  onDeletePayment,
  challans = [],
}: LoadDetailSheetProps) {
  const [purchaseOpen, setPurchaseOpen] = useState(false);
  const [freightOpen, setFreightOpen] = useState(false);
  const [saleOpen, setSaleOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [voidPaymentId, setVoidPaymentId] = useState<string | null>(null);
  const [deletingPayment, setDeletingPayment] = useState(false);
  const commissionRules = useCommissionRules();

  if (!load || !open) return null;

  const matchedChallan = findMatchingChallan(load, challans);
  const loadPayments = payments.filter((p) => p.load_id === load.id);
  const purchasePayments = loadPayments.filter((p) => p.kind === "purchase");
  const freightPayments = loadPayments.filter((p) => p.kind === "freight");
  const salePayments = loadPayments.filter((p) => p.kind === "sale");

  const purchaseTotal = getLoadPurchaseTotalIncGst(load);

  const purchaseTcsValue = load.purchase_tcs ?? 0;

  const purchasePending = getLoadPurchasePendingIncGst(load);

  const loadCommDate = load.sale_date || load.load_date;
  const sardarjiRate = getSardarjiRateForDate(loadCommDate, commissionRules);
  const profitInfo = computeLoadIncGstProfit(load, commissionRules);
  const sardarjiComm = profitInfo?.commission ?? 0;
  const grossBeforeSardarji = profitInfo?.grossBeforeSardarji ?? null;
  const netProfit = profitInfo?.netProfit ?? null;

  const loadedTons = load.tons_bought ?? 0;
  const receivedTons = load.tons_received ?? 0;
  const diffTons = load.sale_date && load.tons_received !== null ? loadedTons - receivedTons : 0;
  const diffKg = Math.round(Math.abs(diffTons) * 1000);
  const hasWeightDiff = Boolean(
    load.sale_date && load.tons_received !== null && Math.abs(diffTons) > 0.005,
  );

  const isSettled =
    Boolean(load.sale_date) &&
    (load.sale_pending ?? 0) <= 0.01 &&
    purchasePending <= 0.01 &&
    load.freight_pending <= 0.01;

  // Choose primary payment target (Receive Payment from buyer first if pending, otherwise payable)
  const primaryPaymentKind: PaymentKind =
    load.sale_date && (load.sale_pending ?? 0) > 0
      ? "sale"
      : purchasePending > 0
        ? "purchase"
        : load.freight_pending > 0
          ? "freight"
          : "sale";

  const canRecordAnyPayment =
    (Boolean(load.buyer_id) && (load.sale_pending ?? 0) > 0) ||
    purchasePending > 0 ||
    load.freight_pending > 0;

  const handleConfirmDeleteLoad = async () => {
    try {
      setDeleting(true);
      await onSoftDelete(load.id);
      setConfirmDeleteOpen(false);
      onOpenChange(false);
    } finally {
      setDeleting(false);
    }
  };

  const handleConfirmDeletePayment = async () => {
    if (!onDeletePayment || !voidPaymentId) return;
    try {
      setDeletingPayment(true);
      await onDeletePayment(voidPaymentId);
      setVoidPaymentId(null);
    } finally {
      setDeletingPayment(false);
    }
  };

  const handleDownloadChallan = () => {
    if (matchedChallan) {
      generateAaravChallanPdf(matchedChallan);
      return;
    }
    // Fallback challan PDF built directly from load record if no Formomatic challan row exists
    generateAaravChallanPdf({
      id: load.id,
      pc_no: `AT/${load.truck_number.slice(-4)}`,
      date: load.sale_date ?? load.load_date,
      party_name: formatPartyName(load.buyer_name) || formatPartyName(load.supplier_name),
      truck_no: formatTruckNo(load.truck_number),
      material_type: load.material,
      quantity: String((load.tons_received ?? load.tons_bought ?? 0).toFixed(2)),
      freight_rate: load.freight_rate ? String(load.freight_rate) : "",
      lr_no: "",
      lr_of: formatPartyName(load.agency_name),
      created_at: load.load_date,
    });
  };

  return (
    <>
      <FullScreenPage
        open={open}
        onClose={() => onOpenChange(false)}
        title={formatTruckNo(load.truck_number)}
        subtitle={`${load.material === "coal" ? "Coal" : "Briquette"} · ${formatDateUI(load.load_date)}`}
        maxWidthClass="max-w-3xl"
      >
        {/* Top Status & Profit Card */}
        <section className="rounded-xl border border-border bg-card p-5 space-y-4">
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div className="space-y-1.5">
              <span className="text-sm font-semibold text-muted-foreground block">Status</span>
              {load.is_overdue ? (
                <StatusChip tone="amber" icon={<Clock className="h-4 w-4" />}>
                  Payment Overdue
                </StatusChip>
              ) : !load.sale_date ? (
                <StatusChip tone="amber" icon={<Clock className="h-4 w-4" />}>
                  Pending Sale
                </StatusChip>
              ) : isSettled ? (
                <StatusChip tone="positive" icon={<CheckCircle2 className="h-4 w-4" />}>
                  Settled
                </StatusChip>
              ) : (
                <StatusChip tone="neutral" icon={<CheckCircle2 className="h-4 w-4" />}>
                  Sold & Delivered
                </StatusChip>
              )}
            </div>

            <div className="text-right space-y-0.5">
              <span className="text-sm font-semibold text-muted-foreground block">
                Profit (Inc GST)
              </span>
              {netProfit !== null ? (
                <>
                  <div
                    className={`text-[28px] font-bold tabular-nums leading-tight whitespace-nowrap ${
                      netProfit >= 0 ? "text-positive" : "text-destructive"
                    }`}
                  >
                    {netProfit >= 0 ? `+${formatINRWhole(netProfit)}` : formatINRWhole(netProfit)}
                  </div>
                  {grossBeforeSardarji !== null && (
                    <div className="text-xs font-medium text-muted-foreground tabular-nums">
                      Before Sardarji: {formatINRWhole(grossBeforeSardarji)}
                    </div>
                  )}
                </>
              ) : (
                <div className="text-[28px] font-bold text-muted-foreground leading-tight whitespace-nowrap">
                  Pending
                </div>
              )}
            </div>
          </div>

          {/* Primary Actions Row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-border">
            <Button
              type="button"
              variant="primary"
              disabled={!canRecordAnyPayment}
              onClick={() => {
                onOpenChange(false);
                onRecordPaymentClick(load, primaryPaymentKind);
              }}
              className="w-full"
            >
              <CreditCard className="h-5 w-5" />
              <span>Receive Payment</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              onClick={() => {
                onOpenChange(false);
                onEditLoadClick(load);
              }}
              className="w-full"
            >
              <Edit className="h-5 w-5" />
              <span>Edit</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              onClick={handleDownloadChallan}
              className="w-full"
            >
              <Download className="h-5 w-5" />
              <span>Challan PDF</span>
            </Button>
          </div>
        </section>

        {/* Show Weight Difference ONLY when it is not zero */}
        {hasWeightDiff && (
          <section className="rounded-xl border border-warning/30 bg-warning-subtle p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="h-5 w-5 text-warning shrink-0" />
              <div>
                <p className="text-base font-bold text-warning">Weight Difference</p>
                <p className="text-sm text-foreground">
                  Loaded {formatTons2(loadedTons)} · Received {formatTons2(receivedTons)}
                </p>
              </div>
            </div>
            <div className="text-right font-bold text-base text-warning tabular-nums whitespace-nowrap">
              {diffTons > 0 ? `-${diffKg} kg` : `+${diffKg} kg`}
            </div>
          </section>
        )}

        {/* Section 1: Purchase (Closed by default) */}
        <section className="rounded-xl border border-border bg-card overflow-hidden">
          <button
            type="button"
            onClick={() => setPurchaseOpen((v) => !v)}
            aria-expanded={purchaseOpen}
            className="w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-secondary/40 transition-colors cursor-pointer"
          >
            <div className="min-w-0 space-y-0.5">
              <h2 className="text-base font-bold text-foreground">Purchase</h2>
              <p className="text-sm text-muted-foreground truncate">
                {formatPartyName(load.supplier_name)}
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <div className="text-right">
                <div className="text-base font-bold text-foreground tabular-nums whitespace-nowrap">
                  Total {formatINRWhole(purchaseTotal)}
                </div>
                <div
                  className={`text-sm font-semibold tabular-nums whitespace-nowrap ${
                    purchasePending > 0 ? "text-destructive" : "text-muted-foreground"
                  }`}
                >
                  {purchasePending > 0
                    ? `Pending ${formatINRWhole(purchasePending)}`
                    : "Paid in full"}
                </div>
              </div>
              {purchaseOpen ? (
                <ChevronUp className="h-5 w-5 text-muted-foreground" />
              ) : (
                <ChevronDown className="h-5 w-5 text-muted-foreground" />
              )}
            </div>
          </button>

          {purchaseOpen && (
            <div className="border-t border-border p-4 space-y-3 bg-background/40">
              <div className="space-y-2 text-base">
                <div className="flex justify-between gap-3">
                  <span className="text-muted-foreground">Weight Bought</span>
                  <span className="font-semibold tabular-nums whitespace-nowrap">
                    {formatTons2(load.tons_bought)}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-muted-foreground">Rate</span>
                  <span className="font-semibold tabular-nums whitespace-nowrap">
                    {formatINR2(load.buy_rate)}/t
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-muted-foreground">Base Amount</span>
                  <span className="font-semibold tabular-nums whitespace-nowrap">
                    {formatINR2(load.purchase_amount)}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-muted-foreground">GST ({load.gst_rate}%)</span>
                  <span className="font-semibold tabular-nums whitespace-nowrap">
                    {formatINR2(load.purchase_gst)}
                  </span>
                </div>
                {purchaseTcsValue > 0 && (
                  <div className="flex justify-between gap-3">
                    <span className="text-muted-foreground">TCS ({load.tcs_rate ?? 2}%)</span>
                    <span className="font-semibold tabular-nums whitespace-nowrap">
                      {formatINR2(purchaseTcsValue)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between gap-3 pt-2 border-t border-border font-bold">
                  <span>Total Bill</span>
                  <span className="tabular-nums whitespace-nowrap">
                    {formatINR2(purchaseTotal)}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-muted-foreground">Paid</span>
                  <span className="font-semibold tabular-nums whitespace-nowrap">
                    {formatINR2(load.purchase_paid)}
                  </span>
                </div>
                <div className="flex justify-between gap-3 font-bold">
                  <span className={purchasePending > 0 ? "text-destructive" : "text-foreground"}>
                    Pending to Give
                  </span>
                  <span
                    className={`tabular-nums whitespace-nowrap ${
                      purchasePending > 0 ? "text-destructive" : "text-foreground"
                    }`}
                  >
                    {formatINR2(purchasePending)}
                  </span>
                </div>
              </div>

              {purchasePending > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    onOpenChange(false);
                    onRecordPaymentClick(load, "purchase");
                  }}
                  className="w-full"
                >
                  Pay Supplier ({formatINRWhole(purchasePending)})
                </Button>
              )}

              {purchasePayments.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-border">
                  <p className="text-sm font-semibold text-muted-foreground">Payments Given</p>
                  {purchasePayments.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 py-2.5 text-sm"
                    >
                      <div>
                        <span className="font-semibold text-foreground">
                          {formatDateUI(p.payment_date)}
                        </span>
                        <span className="text-muted-foreground ml-2">
                          {p.mode}
                          {p.reference ? ` · ${p.reference}` : ""}
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        <span className="font-bold text-destructive tabular-nums whitespace-nowrap mr-1">
                          {formatINR2(p.amount)}
                        </span>
                        {onEditPaymentClick && (
                          <button
                            type="button"
                            onClick={() => {
                              onOpenChange(false);
                              onEditPaymentClick(load, p);
                            }}
                            aria-label="Edit payment"
                            className="inline-flex h-10 w-10 items-center justify-center rounded-md text-muted-foreground hover:text-foreground cursor-pointer"
                          >
                            <Edit className="h-4 w-4" />
                          </button>
                        )}
                        {onDeletePayment && (
                          <button
                            type="button"
                            onClick={() => setVoidPaymentId(p.id)}
                            aria-label="Delete payment"
                            className="inline-flex h-10 w-10 items-center justify-center rounded-md text-muted-foreground hover:text-destructive cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>

        {/* Section 2: Freight (Closed by default) */}
        <section className="rounded-xl border border-border bg-card overflow-hidden">
          <button
            type="button"
            onClick={() => setFreightOpen((v) => !v)}
            aria-expanded={freightOpen}
            className="w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-secondary/40 transition-colors cursor-pointer"
          >
            <div className="min-w-0 space-y-0.5">
              <h2 className="text-base font-bold text-foreground">Freight</h2>
              <p className="text-sm text-muted-foreground truncate">
                {formatPartyName(load.agency_name)}
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <div className="text-right">
                <div className="text-base font-bold text-foreground tabular-nums whitespace-nowrap">
                  Total {formatINRWhole(load.freight_amount)}
                </div>
                <div
                  className={`text-sm font-semibold tabular-nums whitespace-nowrap ${
                    load.freight_pending > 0 ? "text-destructive" : "text-muted-foreground"
                  }`}
                >
                  {load.freight_pending > 0
                    ? `Pending ${formatINRWhole(load.freight_pending)}`
                    : "Paid in full"}
                </div>
              </div>
              {freightOpen ? (
                <ChevronUp className="h-5 w-5 text-muted-foreground" />
              ) : (
                <ChevronDown className="h-5 w-5 text-muted-foreground" />
              )}
            </div>
          </button>

          {freightOpen && (
            <div className="border-t border-border p-4 space-y-3 bg-background/40">
              <div className="space-y-2 text-base">
                <div className="flex justify-between gap-3">
                  <span className="text-muted-foreground">Weight Loaded</span>
                  <span className="font-semibold tabular-nums whitespace-nowrap">
                    {formatTons2(load.tons_loaded)}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-muted-foreground">Freight Rate</span>
                  <span className="font-semibold tabular-nums whitespace-nowrap">
                    {formatINR2(load.freight_rate)}/t
                  </span>
                </div>
                <div className="flex justify-between gap-3 pt-2 border-t border-border font-bold">
                  <span>Total Freight</span>
                  <span className="tabular-nums whitespace-nowrap">
                    {formatINR2(load.freight_amount)}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-muted-foreground">Paid</span>
                  <span className="font-semibold tabular-nums whitespace-nowrap">
                    {formatINR2(load.freight_paid)}
                  </span>
                </div>
                <div className="flex justify-between gap-3 font-bold">
                  <span
                    className={load.freight_pending > 0 ? "text-destructive" : "text-foreground"}
                  >
                    Pending to Give
                  </span>
                  <span
                    className={`tabular-nums whitespace-nowrap ${
                      load.freight_pending > 0 ? "text-destructive" : "text-foreground"
                    }`}
                  >
                    {formatINR2(load.freight_pending)}
                  </span>
                </div>
              </div>

              {load.freight_pending > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    onOpenChange(false);
                    onRecordPaymentClick(load, "freight");
                  }}
                  className="w-full"
                >
                  Pay Transport ({formatINRWhole(load.freight_pending)})
                </Button>
              )}

              {freightPayments.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-border">
                  <p className="text-sm font-semibold text-muted-foreground">Payments Given</p>
                  {freightPayments.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 py-2.5 text-sm"
                    >
                      <div>
                        <span className="font-semibold text-foreground">
                          {formatDateUI(p.payment_date)}
                        </span>
                        <span className="text-muted-foreground ml-2">
                          {p.mode}
                          {p.reference ? ` · ${p.reference}` : ""}
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        <span className="font-bold text-destructive tabular-nums whitespace-nowrap mr-1">
                          {formatINR2(p.amount)}
                        </span>
                        {onEditPaymentClick && (
                          <button
                            type="button"
                            onClick={() => {
                              onOpenChange(false);
                              onEditPaymentClick(load, p);
                            }}
                            aria-label="Edit payment"
                            className="inline-flex h-10 w-10 items-center justify-center rounded-md text-muted-foreground hover:text-foreground cursor-pointer"
                          >
                            <Edit className="h-4 w-4" />
                          </button>
                        )}
                        {onDeletePayment && (
                          <button
                            type="button"
                            onClick={() => setVoidPaymentId(p.id)}
                            aria-label="Delete payment"
                            className="inline-flex h-10 w-10 items-center justify-center rounded-md text-muted-foreground hover:text-destructive cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>

        {/* Section 3: Sale (Closed by default) */}
        <section className="rounded-xl border border-border bg-card overflow-hidden">
          <button
            type="button"
            onClick={() => setSaleOpen((v) => !v)}
            aria-expanded={saleOpen}
            className="w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-secondary/40 transition-colors cursor-pointer"
          >
            <div className="min-w-0 space-y-0.5">
              <h2 className="text-base font-bold text-foreground">Sale</h2>
              <p className="text-sm text-muted-foreground truncate">
                {load.buyer_name ? formatPartyName(load.buyer_name) : "Not sold yet"}
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              {load.sale_date ? (
                <div className="text-right">
                  <div className="text-base font-bold text-foreground tabular-nums whitespace-nowrap">
                    Total {formatINRWhole(load.sale_total)}
                  </div>
                  <div
                    className={`text-sm font-semibold tabular-nums whitespace-nowrap ${
                      (load.sale_pending ?? 0) > 0 ? "text-positive" : "text-muted-foreground"
                    }`}
                  >
                    {(load.sale_pending ?? 0) > 0
                      ? `Pending ${formatINRWhole(load.sale_pending)}`
                      : "Received in full"}
                  </div>
                </div>
              ) : (
                <span className="text-sm font-semibold text-warning whitespace-nowrap">
                  Pending Sale
                </span>
              )}
              {saleOpen ? (
                <ChevronUp className="h-5 w-5 text-muted-foreground" />
              ) : (
                <ChevronDown className="h-5 w-5 text-muted-foreground" />
              )}
            </div>
          </button>

          {saleOpen && (
            <div className="border-t border-border p-4 space-y-3 bg-background/40">
              {load.sale_date ? (
                <>
                  <div className="space-y-2 text-base">
                    <div className="flex justify-between gap-3">
                      <span className="text-muted-foreground">Sale Date</span>
                      <span className="font-semibold whitespace-nowrap">
                        {formatDateUI(load.sale_date)}
                      </span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span className="text-muted-foreground">Weight Received</span>
                      <span className="font-semibold tabular-nums whitespace-nowrap">
                        {formatTons2(load.tons_received)}
                      </span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span className="text-muted-foreground">Sale Rate</span>
                      <span className="font-semibold tabular-nums whitespace-nowrap">
                        {formatINR2(load.sale_rate)}/t
                      </span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span className="text-muted-foreground">Sale Amount</span>
                      <span className="font-semibold tabular-nums whitespace-nowrap">
                        {formatINR2(load.sale_amount)}
                      </span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span className="text-muted-foreground">GST ({load.gst_rate}%)</span>
                      <span className="font-semibold tabular-nums whitespace-nowrap">
                        {formatINR2(load.sale_gst)}
                      </span>
                    </div>
                    <div className="flex justify-between gap-3 pt-2 border-t border-border font-bold">
                      <span>Total Bill</span>
                      <span className="tabular-nums whitespace-nowrap">
                        {formatINR2(load.sale_total)}
                      </span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span className="text-muted-foreground">
                        Sardarji Commission (₹{sardarjiRate}/t)
                      </span>
                      <span className="font-semibold tabular-nums whitespace-nowrap text-warning">
                        {formatINR2(sardarjiComm)}
                      </span>
                    </div>
                    {netProfit !== null && (
                      <div className="flex justify-between gap-3 pt-2 border-t border-border font-bold">
                        <span>Net Profit (Inc GST)</span>
                        <span
                          className={`tabular-nums whitespace-nowrap ${
                            netProfit >= 0 ? "text-positive" : "text-destructive"
                          }`}
                        >
                          {netProfit >= 0 ? `+${formatINR2(netProfit)}` : formatINR2(netProfit)}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between gap-3">
                      <span className="text-muted-foreground">Received</span>
                      <span className="font-semibold text-positive tabular-nums whitespace-nowrap">
                        {formatINR2(load.sale_paid)}
                      </span>
                    </div>
                    <div className="flex justify-between gap-3 font-bold">
                      <span
                        className={
                          (load.sale_pending ?? 0) > 0 ? "text-positive" : "text-foreground"
                        }
                      >
                        Pending to Receive
                      </span>
                      <span
                        className={`tabular-nums whitespace-nowrap ${
                          (load.sale_pending ?? 0) > 0 ? "text-positive" : "text-foreground"
                        }`}
                      >
                        {formatINR2(load.sale_pending)}
                      </span>
                    </div>
                  </div>

                  {salePayments.length > 0 && (
                    <div className="space-y-2 pt-2 border-t border-border">
                      <p className="text-sm font-semibold text-muted-foreground">
                        Payments Received
                      </p>
                      {salePayments.map((p) => (
                        <div
                          key={p.id}
                          className="flex items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 py-2.5 text-sm"
                        >
                          <div>
                            <span className="font-semibold text-foreground">
                              {formatDateUI(p.payment_date)}
                            </span>
                            <span className="text-muted-foreground ml-2">
                              {p.mode}
                              {p.reference ? ` · ${p.reference}` : ""}
                            </span>
                          </div>
                          <div className="flex items-center gap-1">
                            <span className="font-bold text-positive tabular-nums whitespace-nowrap mr-1">
                              +{formatINR2(p.amount)}
                            </span>
                            {onEditPaymentClick && (
                              <button
                                type="button"
                                onClick={() => {
                                  onOpenChange(false);
                                  onEditPaymentClick(load, p);
                                }}
                                aria-label="Edit payment"
                                className="inline-flex h-10 w-10 items-center justify-center rounded-md text-muted-foreground hover:text-foreground cursor-pointer"
                              >
                                <Edit className="h-4 w-4" />
                              </button>
                            )}
                            {onDeletePayment && (
                              <button
                                type="button"
                                onClick={() => setVoidPaymentId(p.id)}
                                aria-label="Delete payment"
                                className="inline-flex h-10 w-10 items-center justify-center rounded-md text-muted-foreground hover:text-destructive cursor-pointer"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <div className="space-y-3 text-center py-2">
                  <p className="text-base text-muted-foreground">
                    This truck is currently in stock and has not been sold yet.
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      onOpenChange(false);
                      onEditLoadClick(load);
                    }}
                  >
                    Add Sale Details
                  </Button>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Delete Link */}
        <div className="pt-2 text-center">
          <Button
            type="button"
            variant="link"
            onClick={() => setConfirmDeleteOpen(true)}
            className="text-destructive"
          >
            Delete this truck
          </Button>
        </div>
      </FullScreenPage>

      <ConfirmDialog
        open={confirmDeleteOpen}
        onOpenChange={setConfirmDeleteOpen}
        title={
          loadPayments.length > 0
            ? `Warning: Truck has ${loadPayments.length} payment${loadPayments.length === 1 ? "" : "s"}`
            : "Delete this truck?"
        }
        description={
          loadPayments.length > 0 ? (
            <span className="block space-y-2">
              <span className="block font-semibold text-destructive">
                Truck {formatTruckNo(load.truck_number)} already has {loadPayments.length} recorded{" "}
                {loadPayments.length === 1 ? "payment" : "payments"} totaling{" "}
                {formatINR2(loadPayments.reduce((sum, p) => sum + Number(p.amount), 0))}. Deleting
                this truck will leave them unlinked unless you delete those payments first:
              </span>
              <span className="block max-h-40 overflow-y-auto rounded-lg border border-border bg-secondary/40 p-2.5 space-y-1 text-sm text-foreground">
                {loadPayments.map((p) => (
                  <span key={p.id} className="block tabular-nums">
                    • {formatDateUI(p.payment_date)} ·{" "}
                    {p.kind === "sale"
                      ? "Buyer Receipt"
                      : p.kind === "freight"
                        ? "Transport"
                        : "Supplier"}{" "}
                    ({p.mode}) — {formatINR2(p.amount)}
                  </span>
                ))}
              </span>
            </span>
          ) : (
            `This will remove truck ${formatTruckNo(load.truck_number)} and its bills from your accounts.`
          )
        }
        confirmLabel={loadPayments.length > 0 ? "Delete Truck Anyway" : "Delete Truck"}
        cancelLabel="Cancel"
        variant="danger"
        loading={deleting}
        onConfirm={handleConfirmDeleteLoad}
      />

      <ConfirmDialog
        open={Boolean(voidPaymentId)}
        onOpenChange={(isOpen) => {
          if (!isOpen) setVoidPaymentId(null);
        }}
        title="Delete this payment?"
        description="Are you sure you want to remove this payment entry? The balance will be updated."
        confirmLabel="Delete"
        cancelLabel="Cancel"
        variant="danger"
        loading={deletingPayment}
        onConfirm={handleConfirmDeletePayment}
      />
    </>
  );
}
