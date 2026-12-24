import { useState, useMemo } from "react";
import {
  Share2,
  Printer,
  FileDown,
  FileSpreadsheet,
  MessageSquare,
  ArrowDownLeft,
  ArrowUpRight,
  CreditCard,
  Trash2,
  Edit,
  ChevronRight,
  AlertCircle,
} from "lucide-react";
import { FullScreenPage } from "@/components/common/FullScreenPage";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { AddPartyDialog } from "@/components/parties/AddPartyDialog";
import type { LoadDetail, Party, Payment } from "@/hooks/use-load-accounts";
import type { PartyType } from "@/lib/calculations";
import { formatTons, formatDate } from "@/lib/calculations";
import {
  formatDateUI,
  formatINR2,
  formatINRWhole,
  formatPartyName,
  formatTruckNo,
  normalizeRupeeText,
} from "@/lib/formatters";
import { generatePartyLedgerPdf } from "@/utils/generatePartyLedgerPdf";

export interface LedgerEntry {
  id: string;
  date: string;
  voucherType: "Purchase Bill" | "Freight Bill" | "Sale Invoice" | "Payment (Out)" | "Receipt (In)";
  particulars: string;
  reference: string;
  debit: number;
  credit: number;
  runningBalance: number;
  balanceType: "Dr" | "Cr" | "Nil";
  load?: LoadDetail | undefined;
  paymentId?: string | undefined;
}

interface PartyStatementModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  party?: Party | undefined;
  partyName: string;
  partyType: "supplier" | "agency" | "buyer";
  partyPhone?: string | null | undefined;
  partyCreditDays?: number | null | undefined;
  loads: LoadDetail[];
  payments?: Payment[] | undefined;
  onSelectLoad?: ((load: LoadDetail) => void) | undefined;
  onRecordPayment?:
    ((load: LoadDetail, kind?: "purchase" | "freight" | "sale") => void) | undefined;
  onEditPayment?: ((load: LoadDetail, payment: Payment) => void) | undefined;
  onDeletePayment?: ((paymentId: string) => Promise<void>) | undefined;
  onUpdateParty?:
    | ((
        id: string,
        updates: {
          name: string;
          type: PartyType;
          phone?: string | null | undefined;
          credit_days?: number | null | undefined;
        },
      ) => Promise<void>)
    | undefined;
  onDeleteParty?: ((id: string) => Promise<void>) | undefined;
}

export function PartyStatementModal({
  open,
  onOpenChange,
  party,
  partyName,
  partyType,
  partyPhone,
  partyCreditDays,
  loads,
  payments = [],
  onSelectLoad,
  onRecordPayment,
  onEditPayment,
  onDeletePayment,
  onUpdateParty,
  onDeleteParty,
}: PartyStatementModalProps) {
  const [shareOpen, setShareOpen] = useState(false);
  const [voidPaymentId, setVoidPaymentId] = useState<string | null>(null);
  const [deletingPayment, setDeletingPayment] = useState(false);
  const [editPartyOpen, setEditPartyOpen] = useState(false);
  const [confirmDeletePartyOpen, setConfirmDeletePartyOpen] = useState(false);
  const [deletingParty, setDeletingParty] = useState(false);
  const [partyActionError, setPartyActionError] = useState<string | null>(null);

  const cleanPartyName = formatPartyName(partyName);

  const partyLoads = useMemo(() => {
    return loads.filter((l) => {
      if (partyType === "supplier") return l.supplier_name === partyName;
      if (partyType === "agency") return l.agency_name === partyName;
      if (partyType === "buyer") return l.buyer_name === partyName;
      return false;
    });
  }, [loads, partyName, partyType]);

  const partyLoadIds = useMemo(() => new Set(partyLoads.map((l) => l.id)), [partyLoads]);

  const partyPayments = useMemo(() => {
    return payments.filter((p) => {
      if (!partyLoadIds.has(p.load_id)) return false;
      if (partyType === "supplier" && p.kind === "purchase") return true;
      if (partyType === "agency" && p.kind === "freight") return true;
      if (partyType === "buyer" && p.kind === "sale") return true;
      return false;
    });
  }, [payments, partyLoadIds, partyType]);

  const { ledgerEntries, totalDebit, totalCredit, closingBalance, closingType } = useMemo(() => {
    const rawEntries: Array<{
      id: string;
      date: string;
      voucherType: LedgerEntry["voucherType"];
      particulars: string;
      reference: string;
      debit: number;
      credit: number;
      load?: LoadDetail | undefined;
      paymentId?: string | undefined;
    }> = [];

    partyLoads.forEach((l) => {
      const truckFormatted = formatTruckNo(l.truck_number);
      if (partyType === "supplier") {
        rawEntries.push({
          id: `load-bill-${l.id}`,
          date: l.load_date,
          voucherType: "Purchase Bill",
          particulars: normalizeRupeeText(
            `By Purchase A/c (${truckFormatted} · ${formatTons(l.tons_bought)} ${l.material} @ ${formatINR2(l.buy_rate)}/t + ${l.gst_rate}% GST ${formatINR2(l.purchase_gst)}${(l.purchase_tcs ?? 0) > 0 ? ` + ${l.tcs_rate ?? 0}% TCS ${formatINR2(l.purchase_tcs)}` : ""})`,
          ),
          reference: truckFormatted,
          debit: 0,
          credit: l.purchase_total,
          load: l,
        });
      } else if (partyType === "agency") {
        rawEntries.push({
          id: `load-bill-${l.id}`,
          date: l.load_date,
          voucherType: "Freight Bill",
          particulars: normalizeRupeeText(
            `By Freight A/c (${truckFormatted} · ${formatTons(l.tons_loaded)} @ ${formatINR2(l.freight_rate)}/t)`,
          ),
          reference: truckFormatted,
          debit: 0,
          credit: l.freight_amount,
          load: l,
        });
      } else if (partyType === "buyer") {
        const saleTotal = l.sale_total ?? 0;
        const saleDate = l.sale_date || l.load_date;
        rawEntries.push({
          id: `load-bill-${l.id}`,
          date: saleDate,
          voucherType: "Sale Invoice",
          particulars: normalizeRupeeText(
            `To Sales A/c (${truckFormatted} · ${formatTons(l.tons_received ?? l.tons_bought)} ${l.material} @ ${formatINR2(l.sale_rate ?? 0)}/t + ${l.gst_rate}% GST ${formatINR2(l.sale_gst ?? 0)})`,
          ),
          reference: truckFormatted,
          debit: saleTotal,
          credit: 0,
          load: l,
        });
      }
    });

    partyPayments.forEach((p) => {
      const matchLoad = partyLoads.find((l) => l.id === p.load_id);
      const truckRef = matchLoad ? formatTruckNo(matchLoad.truck_number) : p.mode;
      if (partyType === "supplier" || partyType === "agency") {
        rawEntries.push({
          id: `payment-${p.id}`,
          paymentId: p.id,
          date: p.payment_date,
          voucherType: "Payment (Out)",
          particulars: `To Bank A/c (Paid via ${p.mode}${p.reference ? ` · Ref: ${p.reference}` : ""})`,
          reference: truckRef,
          debit: Number(p.amount),
          credit: 0,
        });
      } else {
        rawEntries.push({
          id: `payment-${p.id}`,
          paymentId: p.id,
          date: p.payment_date,
          voucherType: "Receipt (In)",
          particulars: `By Bank A/c (Received via ${p.mode}${p.reference ? ` · Ref: ${p.reference}` : ""})`,
          reference: truckRef,
          debit: 0,
          credit: Number(p.amount),
        });
      }
    });

    rawEntries.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    let running = 0;
    let sumDebit = 0;
    let sumCredit = 0;

    const computedEntries: LedgerEntry[] = rawEntries.map((entry) => {
      sumDebit += entry.debit;
      sumCredit += entry.credit;

      if (partyType === "supplier" || partyType === "agency") {
        running += entry.credit - entry.debit;
        const balType: "Dr" | "Cr" | "Nil" = running > 0.01 ? "Cr" : running < -0.01 ? "Dr" : "Nil";
        return {
          ...entry,
          runningBalance: Math.abs(running),
          balanceType: balType,
        };
      }
      running += entry.debit - entry.credit;
      const balType: "Dr" | "Cr" | "Nil" = running > 0.01 ? "Dr" : running < -0.01 ? "Cr" : "Nil";
      return {
        ...entry,
        runningBalance: Math.abs(running),
        balanceType: balType,
      };
    });

    const finalBalance = Math.abs(running);
    let finalType: "Dr" | "Cr" | "Nil" = "Nil";
    if (partyType === "supplier" || partyType === "agency") {
      finalType = running > 0.01 ? "Cr" : running < -0.01 ? "Dr" : "Nil";
    } else {
      finalType = running > 0.01 ? "Dr" : running < -0.01 ? "Cr" : "Nil";
    }

    return {
      ledgerEntries: computedEntries,
      totalDebit: sumDebit,
      totalCredit: sumCredit,
      closingBalance: finalBalance,
      closingType: finalType,
    };
  }, [partyLoads, partyPayments, partyType]);

  // First unpaid load for primary Receive / Record Payment button
  const firstPendingLoad = useMemo(() => {
    return partyLoads.find((l) => {
      if (partyType === "supplier") return l.purchase_pending > 0;
      if (partyType === "agency") return l.freight_pending > 0;
      return (l.sale_pending ?? 0) > 0;
    });
  }, [partyLoads, partyType]);

  const paymentKind =
    partyType === "supplier" ? "purchase" : partyType === "agency" ? "freight" : "sale";

  const handleWhatsAppShare = () => {
    const isPayable = closingType === "Cr";
    const statusText =
      closingType === "Nil"
        ? "Settled (₹0.00)"
        : isPayable
          ? `${formatINR2(closingBalance)} Payable`
          : `${formatINR2(closingBalance)} Receivable`;

    const lines = [
      `*AARAV TRADERS - ACCOUNT LEDGER*`,
      `Party: *${cleanPartyName}*`,
      `Date: ${formatDate(new Date())}`,
      `Closing Balance: *${statusText}*`,
      ``,
      `Recent Entries:`,
    ];

    ledgerEntries.slice(-6).forEach((e) => {
      const amt = e.debit > 0 ? formatINR2(e.debit) : formatINR2(e.credit);
      const kindWord =
        e.voucherType.includes("Payment") || e.voucherType.includes("Receipt") ? "Payment" : "Bill";
      lines.push(`• ${formatDateUI(e.date)} | ${e.reference} | ${kindWord}: ${amt}`);
    });

    const message = lines.join("\n");
    const cleanPhone = partyPhone ? partyPhone.replace(/[^0-9]/g, "") : "";
    const url = cleanPhone
      ? `https://wa.me/91${cleanPhone}?text=${encodeURIComponent(message)}`
      : `https://wa.me/?text=${encodeURIComponent(message)}`;

    window.open(url, "_blank");
    setShareOpen(false);
  };

  const handleDownloadPdf = async () => {
    await generatePartyLedgerPdf({
      partyName: cleanPartyName,
      partyType,
      partyPhone,
      partyCreditDays,
      entries: ledgerEntries,
      totalDebit,
      totalCredit,
      closingBalance,
      closingType,
    });
    setShareOpen(false);
  };

  const handleExportExcel = () => {
    const headers = [
      "Date",
      "Type",
      "Truck / Reference",
      "Details",
      "Debit (Dr)",
      "Credit (Cr)",
      "Running Balance",
      "Balance Type",
    ];
    const rows = ledgerEntries.map((e) => [
      e.date,
      `"${e.voucherType}"`,
      `"${e.reference}"`,
      `"${e.particulars.replace(/"/g, '""')}"`,
      e.debit > 0 ? e.debit.toFixed(2) : "0.00",
      e.credit > 0 ? e.credit.toFixed(2) : "0.00",
      e.runningBalance.toFixed(2),
      e.balanceType,
    ]);

    const csvContent = "\uFEFF" + [headers.join(","), ...rows.map((r) => r.join(","))].join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const safeName = cleanPartyName.replace(/[^a-zA-Z0-9]/g, "_");
    link.setAttribute("href", url);
    link.setAttribute("download", `Aarav_Traders_Ledger_${safeName}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setShareOpen(false);
  };

  const handlePrint = () => {
    setShareOpen(false);
    window.print();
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

  const handleConfirmDeleteParty = async () => {
    if (!onDeleteParty || !party) return;
    try {
      setDeletingParty(true);
      setPartyActionError(null);
      await onDeleteParty(party.id);
      setConfirmDeletePartyOpen(false);
      onOpenChange(false);
    } catch (err) {
      setConfirmDeletePartyOpen(false);
      setPartyActionError(
        err instanceof Error ? err.message : "Could not delete party. Please try again.",
      );
    } finally {
      setDeletingParty(false);
    }
  };

  if (!open) return null;

  const isBuyer = partyType === "buyer";
  const hasBalance = closingBalance > 0.01;
  const balanceLabel = !hasBalance
    ? "Settled"
    : closingType === "Dr"
      ? "You will get"
      : "You have to give";

  return (
    <>
      <FullScreenPage
        open={open}
        onClose={() => onOpenChange(false)}
        title={cleanPartyName}
        subtitle={
          partyType === "buyer"
            ? "Buyer Ledger"
            : partyType === "supplier"
              ? "Supplier Ledger"
              : "Transporter Ledger"
        }
        rightSlot={
          <Button type="button" variant="outline" onClick={() => setShareOpen((v) => !v)}>
            <Share2 className="h-5 w-5" />
            <span>Share</span>
          </Button>
        }
        maxWidthClass="max-w-3xl"
      >
        {/* One Share Menu with WhatsApp, PDF, Excel, Print */}
        {shareOpen && (
          <div className="no-print rounded-xl border border-border bg-card p-4 space-y-2">
            <p className="text-sm font-semibold text-muted-foreground">Share or Download</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <Button type="button" variant="outline" onClick={handleWhatsAppShare}>
                <MessageSquare className="h-4 w-4" />
                <span>WhatsApp</span>
              </Button>
              <Button type="button" variant="outline" onClick={handleDownloadPdf}>
                <FileDown className="h-4 w-4" />
                <span>PDF</span>
              </Button>
              <Button type="button" variant="outline" onClick={handleExportExcel}>
                <FileSpreadsheet className="h-4 w-4" />
                <span>Excel</span>
              </Button>
              <Button type="button" variant="outline" onClick={handlePrint}>
                <Printer className="h-4 w-4" />
                <span>Print</span>
              </Button>
            </div>
          </div>
        )}

        {/* Top Balance Card */}
        <section className="rounded-xl border border-border bg-card p-5 space-y-4">
          <div className="flex items-baseline justify-between gap-3 flex-wrap">
            <div>
              <span className="text-sm font-semibold text-muted-foreground block">
                {balanceLabel}
              </span>
              {partyPhone && <span className="text-sm text-muted-foreground">{partyPhone}</span>}
            </div>
            <div
              className={`text-[28px] font-bold tabular-nums whitespace-nowrap ${
                !hasBalance
                  ? "text-muted-foreground"
                  : closingType === "Dr"
                    ? "text-positive"
                    : "text-destructive"
              }`}
            >
              {formatINRWhole(closingBalance)}
            </div>
          </div>

          {firstPendingLoad && onRecordPayment && (
            <Button
              type="button"
              variant="primary"
              onClick={() => {
                onOpenChange(false);
                onRecordPayment(firstPendingLoad, paymentKind);
              }}
              className="w-full no-print"
            >
              <CreditCard className="h-5 w-5" />
              <span>{isBuyer ? "Receive Payment" : "Record Payment"}</span>
            </Button>
          )}

          {party && (onUpdateParty || onDeleteParty) && (
            <div className="flex items-center gap-2 pt-1 no-print">
              {onUpdateParty && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setPartyActionError(null);
                    setEditPartyOpen(true);
                  }}
                  className="flex-1"
                >
                  <Edit className="h-4 w-4" />
                  <span>Edit Party</span>
                </Button>
              )}
              {onDeleteParty && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setPartyActionError(null);
                    setConfirmDeletePartyOpen(true);
                  }}
                  className="flex-1 text-destructive hover:text-destructive"
                >
                  <Trash2 className="h-4 w-4" />
                  <span>Delete Party</span>
                </Button>
              )}
            </div>
          )}

          {partyActionError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive-subtle px-3 py-2.5 text-sm font-medium text-destructive no-print"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{partyActionError}</span>
            </div>
          )}
        </section>

        {/* Simple Entries List: Date, Truck (clickable to full bill), Amount, Running Balance */}
        <section className="space-y-3">
          <h2 className="text-lg font-bold text-foreground">
            Account History ({ledgerEntries.length})
          </h2>

          {ledgerEntries.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-card p-8 text-center text-base text-muted-foreground">
              No bills or payments recorded yet for this party.
            </div>
          ) : (
            <div className="space-y-2.5">
              {ledgerEntries.map((e) => {
                const isPaymentEntry = Boolean(e.paymentId);
                const isReceipt = isPaymentEntry && isBuyer;
                const amount = e.debit > 0 ? e.debit : e.credit;
                const entryLabel = isPaymentEntry
                  ? isBuyer
                    ? "Payment Received"
                    : "Payment Given"
                  : "Bill";
                const paymentObj = e.paymentId
                  ? partyPayments.find((p) => p.id === e.paymentId)
                  : undefined;
                const matchedLoad =
                  e.load ??
                  (paymentObj ? partyLoads.find((l) => l.id === paymentObj.load_id) : undefined);

                return (
                  <div
                    key={e.id}
                    className={`rounded-xl border p-4 space-y-2 ${
                      isReceipt
                        ? "border-positive/25 bg-positive-subtle/40"
                        : isPaymentEntry
                          ? "border-destructive/20 bg-destructive-subtle/30"
                          : "border-border bg-card"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-sm font-semibold ${
                              isReceipt
                                ? "bg-positive-subtle text-positive"
                                : isPaymentEntry
                                  ? "bg-destructive-subtle text-destructive"
                                  : "bg-secondary text-foreground"
                            }`}
                          >
                            {isReceipt ? (
                              <ArrowDownLeft className="h-4 w-4" />
                            ) : (
                              <ArrowUpRight className="h-4 w-4" />
                            )}
                            <span>{entryLabel}</span>
                          </span>
                          <span className="text-sm font-medium text-muted-foreground whitespace-nowrap">
                            {formatDateUI(e.date)}
                          </span>
                        </div>
                        {matchedLoad && onSelectLoad ? (
                          <button
                            type="button"
                            onClick={() => {
                              onOpenChange(false);
                              onSelectLoad(matchedLoad);
                            }}
                            className="group inline-flex items-center gap-1.5 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
                          >
                            <span className="text-base font-bold text-primary group-hover:underline whitespace-nowrap">
                              {e.reference || formatTruckNo(matchedLoad.truck_number)}
                            </span>
                            <span className="inline-flex items-center text-xs font-semibold text-link">
                              Open Bill
                              <ChevronRight className="h-3.5 w-3.5" />
                            </span>
                          </button>
                        ) : (
                          <p className="text-base font-semibold text-foreground whitespace-nowrap">
                            {e.reference || "-"}
                          </p>
                        )}
                      </div>

                      <div className="text-right shrink-0 space-y-1">
                        <div
                          className={`text-base font-bold tabular-nums whitespace-nowrap ${
                            isReceipt
                              ? "text-positive"
                              : isPaymentEntry
                                ? "text-destructive"
                                : "text-foreground"
                          }`}
                        >
                          {isPaymentEntry ? `− ${formatINR2(amount)}` : formatINR2(amount)}
                        </div>
                        <div className="text-sm text-muted-foreground tabular-nums whitespace-nowrap">
                          Bal: {formatINR2(e.runningBalance)}
                        </div>
                      </div>
                    </div>

                    {isPaymentEntry && e.paymentId && (onEditPayment || onDeletePayment) && (
                      <div className="flex justify-end gap-4 pt-1 border-t border-border/50 no-print">
                        {onEditPayment && paymentObj && matchedLoad && (
                          <button
                            type="button"
                            onClick={() => {
                              onOpenChange(false);
                              onEditPayment(matchedLoad, paymentObj);
                            }}
                            className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline cursor-pointer"
                          >
                            <Edit className="h-4 w-4" /> Edit Payment
                          </button>
                        )}
                        {onDeletePayment && (
                          <button
                            type="button"
                            onClick={() => setVoidPaymentId(e.paymentId!)}
                            className="inline-flex items-center gap-1 text-sm font-semibold text-destructive hover:underline cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" /> Delete Payment
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </FullScreenPage>

      <ConfirmDialog
        open={Boolean(voidPaymentId)}
        onOpenChange={(isOpen) => {
          if (!isOpen) setVoidPaymentId(null);
        }}
        title="Delete this payment?"
        description="Are you sure you want to remove this payment entry? The party balance will update automatically."
        confirmLabel="Delete"
        cancelLabel="Cancel"
        variant="danger"
        loading={deletingPayment}
        onConfirm={handleConfirmDeletePayment}
      />

      {party && (
        <AddPartyDialog
          open={editPartyOpen}
          onOpenChange={setEditPartyOpen}
          initialParty={party}
          onPartyCreated={async () => {}}
          onPartyUpdated={onUpdateParty}
        />
      )}

      {party && (
        <ConfirmDialog
          open={confirmDeletePartyOpen}
          onOpenChange={setConfirmDeletePartyOpen}
          title={`Delete ${cleanPartyName}?`}
          description="Parties that already have truck bills cannot be deleted. Parties with no trucks will be safely removed."
          confirmLabel="Delete Party"
          cancelLabel="Cancel"
          variant="danger"
          loading={deletingParty}
          onConfirm={handleConfirmDeleteParty}
        />
      )}
    </>
  );
}
