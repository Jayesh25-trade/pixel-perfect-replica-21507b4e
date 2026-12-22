import { useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  IndianRupee,
  Package,
  Plus,
  Scale,
  Truck,
  ShoppingBag,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatCard } from "@/components/ui/stat-card";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { QueryErrorState } from "@/components/common/QueryErrorState";
import { SardarjiPaymentsPage } from "@/components/loads/SardarjiPaymentsPage";
import type {
  LoadDetail,
  SardarjiPaymentMode,
  SardarjiPaymentRecord,
  UnsoldStock,
} from "@/hooks/use-load-accounts";
import {
  computeCommissionForDate,
  computeLoadIncGstProfit,
  getLoadPurchasePendingIncGst,
  getLoadPurchaseTotalIncGst,
  getSardarjiRateForDate,
  useCommissionRules,
} from "@/lib/sardarji-commission";
import {
  formatDateUI,
  formatINRWhole,
  formatPartyName,
  formatTons2,
  formatTruckNo,
} from "@/lib/formatters";

interface HomeViewProps {
  loads: LoadDetail[];
  unsoldStock?: UnsoldStock | null | undefined;
  sardarjiPayments?: SardarjiPaymentRecord[] | undefined;
  onAddSardarjiPayment?:
    | ((data: {
        amount: number;
        payment_date: string;
        mode: SardarjiPaymentMode;
        reference?: string | null | undefined;
      }) => Promise<unknown>)
    | undefined;
  onUpdateSardarjiPayment?:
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
  onDeleteSardarjiPayment?: ((id: string) => Promise<unknown>) | undefined;
  isLoading: boolean;
  error?: unknown;
  onRetry?: () => void;
  onNewLoadClick: () => void;
  onSelectLoad: (load: LoadDetail) => void;
  onViewAllLoads: () => void;
  onViewParties?: (filter?: "buyer" | "payable") => void;
}

type HomePeriod = "this_month" | "last_month" | "all";

function getMonthKeyOffset(offsetMonths: number): string {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth() + offsetMonths, 1);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

export function HomeView({
  loads,
  sardarjiPayments = [],
  onAddSardarjiPayment,
  onUpdateSardarjiPayment,
  onDeleteSardarjiPayment,
  isLoading,
  error,
  onRetry,
  onNewLoadClick,
  onSelectLoad,
  onViewAllLoads,
  onViewParties,
}: HomeViewProps) {
  const [period, setPeriod] = useState<HomePeriod>("all");
  const [sardarjiPayOpen, setSardarjiPayOpen] = useState(false);

  const commissionRules = useCommissionRules();
  const currentRate = getSardarjiRateForDate(
    new Date().toISOString().slice(0, 10),
    commissionRules,
  );

  const thisMonthKey = useMemo(() => getMonthKeyOffset(0), []);
  const lastMonthKey = useMemo(() => getMonthKeyOffset(-1), []);

  const metrics = useMemo(() => {
    let totalPurchaseIncGst = 0;
    let totalPurchasePaid = 0;
    let totalPurchasePending = 0;
    let totalTransport = 0;
    let totalTransportPaid = 0;
    let totalTransportPending = 0;
    let totalSalesIncGst = 0;
    let periodTonsSold = 0;
    let soldPurchaseIncGst = 0;
    let soldTransport = 0;
    let periodCommission = 0;

    let paymentDueByUs = 0;
    let supplierDue = 0;
    let transporterDue = 0;
    let youWillGet = 0;
    let overdueReceivable = 0;

    const matchMonth = (dateStr?: string | null) => {
      if (period === "all") return Boolean(dateStr);
      if (period === "this_month") return Boolean(dateStr && dateStr.startsWith(thisMonthKey));
      return Boolean(dateStr && dateStr.startsWith(lastMonthKey));
    };

    loads.forEach((l) => {
      // Overall pending balances across all loads
      const loadPurchaseTotal = getLoadPurchaseTotalIncGst(l);
      const loadPurchasePaid = l.purchase_paid ?? 0;
      const supPending = getLoadPurchasePendingIncGst(l);
      const loadTransportTotal = l.freight_amount ?? 0;
      const loadTransportPaid = l.freight_paid ?? 0;
      const loadTransportPending = l.freight_pending ?? 0;

      if (supPending > 0) {
        supplierDue += supPending;
        paymentDueByUs += supPending;
      }
      if (loadTransportPending > 0) {
        transporterDue += loadTransportPending;
        paymentDueByUs += loadTransportPending;
      }
      if (l.sale_pending && l.sale_pending > 0) {
        youWillGet += l.sale_pending;
        if (l.is_overdue) {
          overdueReceivable += l.sale_pending;
        }
      }

      // Period Purchase & Transport (based on load_date)
      // Total Investment only counts actual cash paid (never unpaid supplier/transport dues)
      if (matchMonth(l.load_date)) {
        totalPurchaseIncGst += loadPurchaseTotal;
        totalPurchasePaid += loadPurchasePaid;
        totalPurchasePending += supPending;
        totalTransport += loadTransportTotal;
        totalTransportPaid += loadTransportPaid;
        totalTransportPending += loadTransportPending;
      }

      // Period Sales, Commission & Profit (based on sale_date)
      if (l.sale_date && matchMonth(l.sale_date)) {
        const incGstProfit = computeLoadIncGstProfit(l, commissionRules);
        const tons = l.tons_received ?? l.tons_bought ?? 0;
        periodTonsSold += tons;

        if (incGstProfit) {
          totalSalesIncGst += incGstProfit.saleIncGst;
          soldPurchaseIncGst += incGstProfit.purchaseIncGst;
          soldTransport += incGstProfit.transport;
          periodCommission += incGstProfit.commission;
        } else {
          totalSalesIncGst += l.sale_total ?? 0;
          periodCommission += computeCommissionForDate(
            tons,
            l.sale_date || l.load_date,
            commissionRules,
          );
        }
      }
    });

    const periodSardarjiPaid = sardarjiPayments
      .filter((p) => matchMonth(p.payment_date))
      .reduce((sum, p) => sum + p.amount, 0);

    const totalInvestment =
      Math.round((totalPurchasePaid + totalTransportPaid + periodSardarjiPaid) * 100) / 100;

    const periodPendingOutflow =
      Math.round((totalPurchasePending + totalTransportPending) * 100) / 100;

    const profitBeforeSardarji =
      Math.round((totalSalesIncGst - soldPurchaseIncGst - soldTransport) * 100) / 100;
    const profitAfterSardarji = Math.round((profitBeforeSardarji - periodCommission) * 100) / 100;
    const commissionRemaining = Math.max(
      0,
      Math.round((periodCommission - periodSardarjiPaid) * 100) / 100,
    );

    return {
      totalInvestment,
      periodPendingOutflow,
      totalTransport,
      totalTransportPaid,
      totalTransportPending,
      totalPurchaseIncGst,
      totalPurchasePaid,
      totalPurchasePending,
      totalSalesIncGst,
      periodTonsSold,
      periodCommission,
      periodSardarjiPaid,
      commissionRemaining,
      profitBeforeSardarji,
      profitAfterSardarji,
      paymentDueByUs,
      supplierDue,
      transporterDue,
      youWillGet,
      overdueReceivable,
    };
  }, [loads, period, thisMonthKey, lastMonthKey, commissionRules, sardarjiPayments]);

  const recentLoads = useMemo(() => loads.slice(0, 5), [loads]);

  if (isLoading) {
    return (
      <div className="space-y-4 px-4 py-5 pb-28 lg:pb-12 max-w-6xl mx-auto">
        <Skeleton className="h-12 w-72 rounded-lg" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Skeleton className="h-32 rounded-xl" />
          <Skeleton className="h-32 rounded-xl" />
          <Skeleton className="h-32 rounded-xl" />
          <Skeleton className="h-32 rounded-xl" />
          <Skeleton className="h-32 rounded-xl" />
          <Skeleton className="h-32 rounded-xl" />
          <Skeleton className="h-32 rounded-xl" />
          <Skeleton className="h-32 rounded-xl" />
        </div>
        <Skeleton className="h-64 rounded-xl" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="px-4 py-8 pb-28 lg:pb-12 max-w-6xl mx-auto">
        <QueryErrorState error={error} onRetry={onRetry} />
      </div>
    );
  }

  if (loads.length === 0) {
    return (
      <div className="px-4 py-12 pb-28 lg:pb-12 max-w-xl mx-auto">
        <EmptyState
          icon={<Package className="h-6 w-6" />}
          title="No trucks recorded yet"
          description="Add your first coal or briquette load to track sales, investment and profit."
          actionLabel="Add New Load"
          onAction={onNewLoadClick}
        />
      </div>
    );
  }

  return (
    <>
      <div className="space-y-6 px-4 py-5 pb-28 lg:pb-12 max-w-6xl mx-auto w-full">
        {/* Page Title & Month Selector */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-foreground">Account Summary</h1>
            <p className="text-sm text-muted-foreground">All amounts shown inclusive of GST</p>
          </div>
          <SegmentedControl
            ariaLabel="Select period"
            value={period}
            onChange={setPeriod}
            options={[
              { value: "this_month", label: "This Month" },
              { value: "last_month", label: "Last Month" },
              { value: "all", label: "All" },
            ]}
          />
        </div>

        {/* Requested Order:
            1. Total Investment | 2. Total Transport | 3. Total Purchase | 4. Total Sales
            5. Sardarji Commission (+ Pay Sardarji) | 6. Profit | 7. Payment Due by Us | 8. You will get */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label="1. Total Investment"
            value={formatINRWhole(metrics.totalInvestment)}
            icon={<Wallet className="h-5 w-5" />}
            subtext={
              metrics.periodPendingOutflow > 0
                ? `Cash paid · Excl. ${formatINRWhole(metrics.periodPendingOutflow)} due`
                : "Sup + Transp + Comm. paid"
            }
          />

          <StatCard
            label="2. Total Transport"
            value={formatINRWhole(metrics.totalTransport)}
            icon={<Truck className="h-5 w-5" />}
            subtext={
              metrics.totalTransportPending > 0
                ? `Paid ${formatINRWhole(metrics.totalTransportPaid)} · Due ${formatINRWhole(metrics.totalTransportPending)}`
                : `Paid ${formatINRWhole(metrics.totalTransportPaid)} · Settled`
            }
          />

          <StatCard
            label="3. Total Purchase"
            value={formatINRWhole(metrics.totalPurchaseIncGst)}
            icon={<ShoppingBag className="h-5 w-5" />}
            subtext={
              metrics.totalPurchasePending > 0
                ? `Paid ${formatINRWhole(metrics.totalPurchasePaid)} · Due ${formatINRWhole(metrics.totalPurchasePending)}`
                : `Paid ${formatINRWhole(metrics.totalPurchasePaid)} · Settled`
            }
          />

          <StatCard
            label="4. Total Sales"
            value={formatINRWhole(metrics.totalSalesIncGst)}
            tone="receive"
            icon={<IndianRupee className="h-5 w-5" />}
            subtext={`Inc GST · ${formatTons2(metrics.periodTonsSold)}`}
          />

          {/* 5. Sardarji Commission (Orange/Amber) with Pay Sardarji button */}
          <div className="rounded-xl border border-warning/35 bg-card p-5 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-muted-foreground">
                5. Sardarji Commission
              </span>
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-warning-subtle text-warning">
                <Scale className="h-5 w-5" />
              </span>
            </div>

            <div className="space-y-1">
              <div className="text-[28px] font-bold text-warning tabular-nums leading-tight whitespace-nowrap">
                {formatINRWhole(metrics.periodCommission)}
              </div>
              <p className="text-sm text-muted-foreground tabular-nums">
                ₹{currentRate}/t · Paid {formatINRWhole(metrics.periodSardarjiPaid)} · Left{" "}
                {formatINRWhole(metrics.commissionRemaining)}
              </p>
            </div>

            <Button
              type="button"
              variant="outline"
              onClick={() => setSardarjiPayOpen(true)}
              className="w-full"
            >
              Pay Sardarji
            </Button>
          </div>

          <StatCard
            label="6. Profit"
            value={
              <span
                className={metrics.profitAfterSardarji < 0 ? "text-destructive" : "text-positive"}
              >
                {metrics.profitAfterSardarji > 0
                  ? `+${formatINRWhole(metrics.profitAfterSardarji)}`
                  : formatINRWhole(metrics.profitAfterSardarji)}
              </span>
            }
            icon={<IndianRupee className="h-5 w-5" />}
            subtext={
              <span className="tabular-nums whitespace-nowrap">
                Before Sardarji: {formatINRWhole(metrics.profitBeforeSardarji)}
              </span>
            }
          />

          <StatCard
            label="7. Payment Due by Us"
            value={formatINRWhole(metrics.paymentDueByUs)}
            tone="pay"
            icon={<ArrowUpRight className="h-5 w-5" />}
            subtext={`Supplier ${formatINRWhole(metrics.supplierDue)} · Transport ${formatINRWhole(metrics.transporterDue)}`}
            onClick={onViewParties ? () => onViewParties("payable") : undefined}
          />

          <StatCard
            label="You will get"
            value={formatINRWhole(metrics.youWillGet)}
            tone="receive"
            icon={<ArrowDownLeft className="h-5 w-5" />}
            subtext={
              metrics.overdueReceivable > 0 ? (
                <span className="text-warning font-semibold whitespace-nowrap">
                  {formatINRWhole(metrics.overdueReceivable)} overdue
                </span>
              ) : (
                "Pending from buyers"
              )
            }
            onClick={onViewParties ? () => onViewParties("buyer") : undefined}
          />
        </div>

        {/* Last 5 Trucks */}
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-foreground">Last 5 Trucks</h2>
            <Button type="button" variant="link" onClick={onViewAllLoads} className="h-12 px-2">
              View all trucks
            </Button>
          </div>

          <div className="space-y-2.5">
            {recentLoads.map((l) => {
              const incGstProfit = computeLoadIncGstProfit(l, commissionRules);
              const tons = l.tons_received ?? l.tons_bought ?? 0;

              const routeText = l.buyer_name
                ? `${formatPartyName(l.supplier_name)} → ${formatPartyName(l.buyer_name)}`
                : formatPartyName(l.supplier_name);

              return (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => onSelectLoad(l)}
                  className="w-full rounded-xl border border-border bg-card p-4 text-left transition-colors hover:bg-secondary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <span className="text-base font-bold text-foreground whitespace-nowrap">
                        {formatTruckNo(l.truck_number)}
                      </span>
                      <span className="text-sm text-muted-foreground whitespace-nowrap">
                        {formatDateUI(l.sale_date || l.load_date)}
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground truncate">{routeText}</p>
                  </div>

                  <div className="text-right shrink-0 space-y-1">
                    {incGstProfit !== null ? (
                      <div
                        className={`text-base font-bold tabular-nums whitespace-nowrap ${
                          incGstProfit.netProfit >= 0 ? "text-positive" : "text-destructive"
                        }`}
                      >
                        {incGstProfit.netProfit >= 0
                          ? `+${formatINRWhole(incGstProfit.netProfit)}`
                          : formatINRWhole(incGstProfit.netProfit)}
                      </div>
                    ) : (
                      <span className="inline-block rounded-full bg-warning-subtle px-2.5 py-0.5 text-sm font-semibold text-warning whitespace-nowrap">
                        Pending Sale
                      </span>
                    )}
                    <div className="text-sm font-medium text-muted-foreground tabular-nums whitespace-nowrap">
                      {formatTons2(tons)}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Mobile Quick Add Action (Single Primary Button) */}
          <div className="lg:hidden pt-2">
            <Button type="button" variant="primary" onClick={onNewLoadClick} className="w-full">
              <Plus className="h-5 w-5" />
              <span>Add New Load</span>
            </Button>
          </div>
        </section>
      </div>

      <SardarjiPaymentsPage
        open={sardarjiPayOpen}
        onOpenChange={setSardarjiPayOpen}
        loads={loads}
        sardarjiPayments={sardarjiPayments}
        onAddPayment={onAddSardarjiPayment}
        onUpdatePayment={onUpdateSardarjiPayment}
        onDeletePayment={onDeleteSardarjiPayment}
      />
    </>
  );
}
