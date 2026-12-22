import { useState, useMemo } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronRight,
  ReceiptText,
  Scale,
  Search,
  X,
} from "lucide-react";
import { FullScreenPage } from "@/components/common/FullScreenPage";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { LoadDetail, Payment, SardarjiPaymentRecord } from "@/hooks/use-load-accounts";
import type { ExtraPayment } from "@/lib/extra-payments";
import {
  formatDateUI,
  formatINR2,
  formatINRWhole,
  formatPartyName,
  formatTimeUI,
  formatTruckNo,
} from "@/lib/formatters";

interface PaymentHistoryPageProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  loads: LoadDetail[];
  payments: Payment[];
  sardarjiPayments: SardarjiPaymentRecord[];
  extraPayments: ExtraPayment[];
  onSelectLoad?: ((load: LoadDetail) => void) | undefined;
  onOpenExtraPayments?: (() => void) | undefined;
}

type HistoryFilter = "all" | "received" | "paid" | "sardarji" | "extra";

interface TimelinePaymentItem {
  id: string;
  direction: "in" | "out";
  category: "buyer" | "supplier" | "freight" | "sardarji" | "extra";
  badgeLabel: string;
  title: string;
  subtitle: string;
  narration?: string | undefined;
  payment_date: string;
  created_at: string;
  mode: string;
  amount: number;
  load?: LoadDetail | undefined;
}

export function PaymentHistoryPage({
  open,
  onOpenChange,
  loads,
  payments,
  sardarjiPayments,
  extraPayments,
  onSelectLoad,
  onOpenExtraPayments,
}: PaymentHistoryPageProps) {
  const [filter, setFilter] = useState<HistoryFilter>("all");
  const [search, setSearch] = useState("");

  const loadMap = useMemo(() => {
    const map = new Map<string, LoadDetail>();
    loads.forEach((l) => map.set(l.id, l));
    return map;
  }, [loads]);

  const timelineItems = useMemo(() => {
    const items: TimelinePaymentItem[] = [];

    payments.forEach((p) => {
      const load = loadMap.get(p.load_id);
      const truckText = load ? formatTruckNo(load.truck_number) : "Truck";

      if (p.kind === "sale") {
        const buyerName = load?.buyer_name ? formatPartyName(load.buyer_name) : "Buyer";
        items.push({
          id: `pay-${p.id}`,
          direction: "in",
          category: "buyer",
          badgeLabel: "Received (Buyer)",
          title: buyerName,
          subtitle: truckText,
          narration: p.reference ?? undefined,
          payment_date: p.payment_date,
          created_at: p.created_at,
          mode: p.mode,
          amount: p.amount,
          load,
        });
      } else if (p.kind === "purchase") {
        const supplierName = load?.supplier_name ? formatPartyName(load.supplier_name) : "Supplier";
        items.push({
          id: `pay-${p.id}`,
          direction: "out",
          category: "supplier",
          badgeLabel: "Paid (Supplier)",
          title: supplierName,
          subtitle: truckText,
          narration: p.reference ?? undefined,
          payment_date: p.payment_date,
          created_at: p.created_at,
          mode: p.mode,
          amount: p.amount,
          load,
        });
      } else {
        const agencyName = load?.agency_name ? formatPartyName(load.agency_name) : "Transporter";
        items.push({
          id: `pay-${p.id}`,
          direction: "out",
          category: "freight",
          badgeLabel: "Paid (Transport)",
          title: agencyName,
          subtitle: truckText,
          narration: p.reference ?? undefined,
          payment_date: p.payment_date,
          created_at: p.created_at,
          mode: p.mode,
          amount: p.amount,
          load,
        });
      }
    });

    sardarjiPayments.forEach((sp) => {
      items.push({
        id: `sp-${sp.id}`,
        direction: "out",
        category: "sardarji",
        badgeLabel: "Sardarji Commission",
        title: "Sardarji Commission",
        subtitle: "Commission Payout",
        narration: sp.reference || sp.note || undefined,
        payment_date: sp.payment_date,
        created_at: sp.created_at,
        mode: sp.mode,
        amount: sp.amount,
      });
    });

    extraPayments.forEach((ep) => {
      items.push({
        id: `ep-${ep.id}`,
        direction: "out",
        category: "extra",
        badgeLabel: "Extra Expense",
        title: ep.title,
        subtitle: "Other Business Expense",
        narration: ep.narration,
        payment_date: ep.payment_date,
        created_at: ep.created_at,
        mode: ep.mode,
        amount: ep.amount,
      });
    });

    // Strict reverse-chronological sort: payment_date DESC, then created_at timestamp DESC
    items.sort((a, b) => {
      const dCmp = b.payment_date.localeCompare(a.payment_date);
      if (dCmp !== 0) return dCmp;
      return (b.created_at || "").localeCompare(a.created_at || "");
    });

    return items;
  }, [payments, sardarjiPayments, extraPayments, loadMap]);

  const { totalReceived, totalPaid } = useMemo(() => {
    let received = 0;
    let paid = 0;
    timelineItems.forEach((item) => {
      if (item.direction === "in") received += item.amount;
      else paid += item.amount;
    });
    return {
      totalReceived: Math.round(received * 100) / 100,
      totalPaid: Math.round(paid * 100) / 100,
    };
  }, [timelineItems]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return timelineItems.filter((item) => {
      if (filter === "received" && item.direction !== "in") return false;
      if (filter === "paid" && item.direction !== "out") return false;
      if (filter === "sardarji" && item.category !== "sardarji") return false;
      if (filter === "extra" && item.category !== "extra") return false;
      if (!q) return true;
      const hay =
        `${item.title} ${item.subtitle} ${item.badgeLabel} ${item.narration ?? ""} ${item.mode}`.toLowerCase();
      return hay.includes(q);
    });
  }, [timelineItems, filter, search]);

  if (!open) return null;

  return (
    <FullScreenPage
      open={open}
      onClose={() => onOpenChange(false)}
      title="Payment History"
      subtitle="All payments & receipts sorted by date and time"
      rightSlot={
        onOpenExtraPayments ? (
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              onOpenChange(false);
              onOpenExtraPayments();
            }}
          >
            <ReceiptText className="h-4 w-4" />
            <span>Extra Payment</span>
          </Button>
        ) : undefined
      }
      maxWidthClass="max-w-3xl"
    >
      {/* Summary Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="rounded-xl border border-border bg-card p-4 space-y-1">
          <span className="text-sm font-semibold text-muted-foreground block">
            Total Received (Buyers)
          </span>
          <p className="text-2xl font-bold text-positive tabular-nums whitespace-nowrap">
            +{formatINRWhole(totalReceived)}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-card p-4 space-y-1">
          <span className="text-sm font-semibold text-muted-foreground block">
            Total Paid Out (All)
          </span>
          <p className="text-2xl font-bold text-destructive tabular-nums whitespace-nowrap">
            −{formatINRWhole(totalPaid)}
          </p>
        </div>
      </section>

      {/* Filter Tabs + Search */}
      <section className="space-y-3">
        <div className="flex gap-2 overflow-x-auto pb-1">
          {(
            [
              { id: "all", label: `All (${timelineItems.length})` },
              { id: "received", label: "Received" },
              { id: "paid", label: "Paid Out" },
              { id: "sardarji", label: "Sardarji" },
              { id: "extra", label: "Extra Expenses" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`min-h-11 rounded-full border px-4 text-sm font-semibold whitespace-nowrap cursor-pointer ${
                filter === tab.id
                  ? "border-foreground bg-foreground text-card"
                  : "border-border bg-card text-muted-foreground hover:bg-secondary/50"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="h-5 w-5 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search party, truck number, or narration..."
            className="pl-11 pr-10"
            aria-label="Search payment history"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </section>

      {/* Time-wise Feed */}
      <section className="space-y-2.5">
        {filteredItems.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-card p-8 text-center text-base text-muted-foreground">
            No matching payments found.
          </div>
        ) : (
          filteredItems.map((item) => {
            const timeStr = formatTimeUI(item.created_at);
            const isIn = item.direction === "in";
            const isSardarji = item.category === "sardarji";
            const isExtra = item.category === "extra";

            return (
              <div
                key={item.id}
                className="rounded-xl border border-border bg-card p-4 flex items-start justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        isIn
                          ? "bg-positive-subtle text-positive"
                          : isSardarji
                            ? "bg-warning-subtle text-warning"
                            : "bg-destructive-subtle text-destructive"
                      }`}
                    >
                      {isIn ? (
                        <ArrowDownLeft className="h-3.5 w-3.5" />
                      ) : isSardarji ? (
                        <Scale className="h-3.5 w-3.5" />
                      ) : isExtra ? (
                        <ReceiptText className="h-3.5 w-3.5" />
                      ) : (
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      )}
                      <span>{item.badgeLabel}</span>
                    </span>
                    <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold text-foreground">
                      {item.mode}
                    </span>
                  </div>

                  <p className="text-base font-bold text-foreground truncate">{item.title}</p>

                  {item.load && onSelectLoad ? (
                    <button
                      type="button"
                      onClick={() => {
                        onOpenChange(false);
                        onSelectLoad(item.load!);
                      }}
                      className="inline-flex items-center gap-1 text-sm font-semibold text-link hover:underline cursor-pointer"
                    >
                      <span>{item.subtitle}</span>
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  ) : (
                    <p className="text-sm text-muted-foreground">{item.subtitle}</p>
                  )}

                  {item.narration && (
                    <p className="text-sm text-foreground bg-secondary/50 rounded-md px-2.5 py-1">
                      {item.narration}
                    </p>
                  )}

                  <p className="text-xs font-medium text-muted-foreground">
                    {formatDateUI(item.payment_date)}
                    {timeStr ? ` · ${timeStr}` : ""}
                  </p>
                </div>

                <div
                  className={`text-base font-bold tabular-nums whitespace-nowrap shrink-0 ${
                    isIn ? "text-positive" : "text-destructive"
                  }`}
                >
                  {isIn ? `+${formatINR2(item.amount)}` : `−${formatINR2(item.amount)}`}
                </div>
              </div>
            );
          })
        )}
      </section>
    </FullScreenPage>
  );
}
