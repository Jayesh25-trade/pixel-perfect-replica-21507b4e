import { useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  History,
  IndianRupee,
  Package,
  ReceiptText,
  Scale,
  Truck,
  ShoppingBag,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatCard } from "@/components/ui/stat-card";
import { StatusChip } from "@/components/ui/status-chip";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { CountUpNumber, PageTransition } from "@/components/ui/motion-primitives";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { QueryErrorState } from "@/components/common/QueryErrorState";
import { SardarjiPaymentsPage } from "@/components/loads/SardarjiPaymentsPage";
import { ExtraPaymentsPage } from "@/components/loads/ExtraPaymentsPage";
import { PaymentHistoryPage } from "@/components/loads/PaymentHistoryPage";
import type {
  LoadDetail,
  Payment,
  SardarjiPaymentMode,
  SardarjiPaymentRecord,
  UnsoldStock,
} from "@/hooks/use-load-accounts";
import {
  computeCommissionForDate,
  computeLoadIncGstProfit,
  getLoadPurchasePendingIncGst,
  getLoadPurchaseTotalIncGst,
  useCommissionRules,
} from "@/lib/sardarji-commission";
import { useExtraPayments } from "@/lib/extra-payments";
import {
  formatDateUI,
  formatINRWhole,
  formatMonthUI,
  formatPartyName,
  formatTons2,
  formatTruckNo,
} from "@/lib/formatters";

interface HomeViewProps {
  loads: LoadDetail[];
  payments?: Payment[] | undefined;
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
  payments = [],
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
  const [extraPayOpen, setExtraPayOpen] = useState(false);
  const [paymentHistoryOpen, setPaymentHistoryOpen] = useState(false);

  const commissionRules = useCommissionRules();
  const extraPayments = useExtraPayments();

  const thisMonthKey = useMemo(() => getMonthKeyOffset(0), []);
  const lastMonthKey = useMemo(() => getMonthKeyOffset(-1), []);
  const periodLabel =
    period === "all"
      ? "All-Time"
      : period === "this_month"
        ? formatMonthUI(thisMonthKey)
        : formatMonthUI(lastMonthKey);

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

    const activeLoadIds = new Set<string>();

    loads.forEach((l) => {
      activeLoadIds.add(l.id);

      // Overall pending balances across all active loads (All-Time Khata Standing)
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

      // Period Purchase & Transport bills (based on load_date)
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

    // Cash paid to active suppliers & transporters filtered consistently by payment_date
    const periodSupTransPaidByPaymentDate =
      payments.length > 0
        ? payments
            .filter(
              (p) =>
                activeLoadIds.has(p.load_id) &&
                (p.kind === "purchase" || p.kind === "freight") &&
                matchMonth(p.payment_date),
            )
            .reduce((sum, p) => sum + Number(p.amount), 0)
        : totalPurchasePaid + totalTransportPaid;

    const periodSardarjiPaid = sardarjiPayments
      .filter((p) => matchMonth(p.payment_date))
      .reduce((sum, p) => sum + p.amount, 0);

    const periodExtraPaid = extraPayments
      .filter((p) => matchMonth(p.payment_date))
      .reduce((sum, p) => sum + p.amount, 0);

    const totalInvestment =
      Math.round((periodSupTransPaidByPaymentDate + periodSardarjiPaid + periodExtraPaid) * 100) /
      100;

    const periodPendingOutflow =
      Math.round((totalPurchasePending + totalTransportPending) * 100) / 100;

    const profitBeforeSardarji =
      Math.round((totalSalesIncGst - soldPurchaseIncGst - soldTransport) * 100) / 100;
    const profitAfterSardarji = Math.round((profitBeforeSardarji - periodCommission) * 100) / 100;
    const profitAfterExtra = Math.round((profitAfterSardarji - periodExtraPaid) * 100) / 100;
    const commissionRemaining = Math.max(
      0,
      Math.round((periodCommission - periodSardarjiPaid) * 100) / 100,
    );

    return {
      totalInvestment,
      periodPendingOutflow,
      periodExtraPaid,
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
      profitAfterExtra,
      paymentDueByUs,
      supplierDue,
      transporterDue,
      youWillGet,
      overdueReceivable,
    };
  }, [
    loads,
    payments,
    period,
    thisMonthKey,
    lastMonthKey,
    commissionRules,
    sardarjiPayments,
    extraPayments,
  ]);

  const recentLoads = useMemo(() => loads.slice(0, 5), [loads]);

  const recentColumns: Array<DataTableColumn<LoadDetail>> = useMemo(
    () => [
      {
        key: "truck",
        header: "Truck",
        render: (l) => (
          <span className="font-semibold text-foreground whitespace-nowrap">
            {formatTruckNo(l.truck_number)}
          </span>
        ),
      },
      {
        key: "date",
        header: "Date",
        render: (l) => (
          <span className="text-muted-foreground whitespace-nowrap">
            {formatDateUI(l.sale_date || l.load_date)}
          </span>
        ),
      },
      {
        key: "route",
        header: "Supplier → Buyer",
        render: (l) => (
          <span className="text-foreground">
            {l.buyer_name
              ? `${formatPartyName(l.supplier_name)} → ${formatPartyName(l.buyer_name)}`
              : formatPartyName(l.supplier_name)}
          </span>
        ),
      },
      {
        key: "weight",
        header: "Weight",
        align: "right",
        render: (l) => (
          <span className="font-medium tabular-nums whitespace-nowrap">
            {formatTons2(l.tons_received ?? l.tons_bought ?? 0)}
          </span>
        ),
      },
      {
        key: "status",
        header: "Status",
        render: (l) =>
          l.is_overdue ? (
            <StatusChip tone="amber" icon={<Clock className="h-3.5 w-3.5" />}>
              Overdue
            </StatusChip>
          ) : !l.sale_date ? (
            <StatusChip tone="amber" icon={<Clock className="h-3.5 w-3.5" />}>
              In Stock
            </StatusChip>
          ) : (
            <StatusChip tone="positive" icon={<CheckCircle2 className="h-3.5 w-3.5" />}>
              Sold
            </StatusChip>
          ),
      },
      {
        key: "profit",
        header: "Profit (Inc GST)",
        align: "right",
        render: (l) => {
          const calc = computeLoadIncGstProfit(l, commissionRules);
          if (!calc) {
            return <span className="text-warning font-semibold whitespace-nowrap">Pending</span>;
          }
          const isPositive = calc.netProfit >= 0;
          return (
            <span
              className={`font-bold tabular-nums whitespace-nowrap ${
                isPositive ? "text-positive" : "text-destructive"
              }`}
            >
              {isPositive ? `+${formatINRWhole(calc.netProfit)}` : formatINRWhole(calc.netProfit)}
            </span>
          );
        },
      },
    ],
    [commissionRules],
  );

  if (isLoading) {
    return (
      <div className="space-y-4 px-4 py-6 pb-40 lg:pb-12 max-w-6xl mx-auto w-full">
        <Skeleton className="h-12 w-72 rounded-xl" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Skeleton className="h-36 rounded-xl" />
          <Skeleton className="h-36 rounded-xl" />
          <Skeleton className="h-36 rounded-xl" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <Skeleton className="h-28 rounded-xl" />
          <Skeleton className="h-28 rounded-xl" />
          <Skeleton className="h-28 rounded-xl" />
          <Skeleton className="h-28 rounded-xl" />
          <Skeleton className="h-28 rounded-xl" />
        </div>
        <Skeleton className="h-64 rounded-xl" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="px-4 py-8 pb-40 lg:pb-12 max-w-6xl mx-auto">
        <QueryErrorState error={error} onRetry={onRetry} />
      </div>
    );
  }

  if (loads.length === 0) {
    return (
      <div className="px-4 py-12 pb-40 lg:pb-12 max-w-xl mx-auto">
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

  const isProfitPositive = metrics.profitAfterSardarji >= 0;

  return (
    <>
      <PageTransition className="space-y-6 px-4 py-6 pb-40 lg:pb-12 max-w-6xl mx-auto w-full">
        {/* Page Title & Month Selector */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">Account Summary</h1>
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

        {/* TIER 1 (HERO): Profit · You Will Get · Payment Due */}
        <section
          aria-label="Key Financial Summary"
          className="grid grid-cols-1 lg:grid-cols-3 gap-4"
        >
          <StatCard
            emphasis="hero"
            label="Profit (Inc GST)"
            badge={
              <span className="rounded-md bg-secondary px-2 py-0.5 text-[13px] font-semibold text-foreground">
                {periodLabel}
              </span>
            }
            tone={isProfitPositive ? "receive" : "pay"}
            icon={
              isProfitPositive ? (
                <TrendingUp className="h-5 w-5" />
              ) : (
                <TrendingDown className="h-5 w-5" />
              )
            }
            value={
              <CountUpNumber
                value={metrics.profitAfterSardarji}
                format={(n) => {
                  const formatted = formatINRWhole(n);
                  return Math.round(n) > 0 ? `+${formatted}` : formatted;
                }}
              />
            }
            subtext={
              <span className="tabular-nums">
                Before Sardarji: {formatINRWhole(metrics.profitBeforeSardarji)}
                {metrics.periodExtraPaid > 0
                  ? ` · After Extra: ${formatINRWhole(metrics.profitAfterExtra)}`
                  : ""}
              </span>
            }
          />

          <StatCard
            emphasis="hero"
            label="You Will Get"
            badge={
              <span className="rounded-md bg-secondary px-2 py-0.5 text-[13px] font-semibold text-foreground">
                All-Time Balance
              </span>
            }
            tone="receive"
            icon={<ArrowDownLeft className="h-5 w-5" />}
            value={<CountUpNumber value={metrics.youWillGet} format={formatINRWhole} />}
            subtext={
              metrics.overdueReceivable > 0 ? (
                <span className="inline-flex items-center gap-1.5 text-warning font-semibold">
                  <Clock className="h-4 w-4 shrink-0" />
                  <span>{formatINRWhole(metrics.overdueReceivable)} overdue</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-positive" />
                  <span>Receivable from buyers</span>
                </span>
              )
            }
            onClick={onViewParties ? () => onViewParties("buyer") : undefined}
          />

          <StatCard
            emphasis="hero"
            label="Payment Due by Us"
            badge={
              <span className="rounded-md bg-secondary px-2 py-0.5 text-[13px] font-semibold text-foreground">
                All-Time Balance
              </span>
            }
            tone={metrics.paymentDueByUs > 0 ? "pay" : "default"}
            icon={
              metrics.paymentDueByUs > 0 ? (
                <ArrowUpRight className="h-5 w-5" />
              ) : (
                <CheckCircle2 className="h-5 w-5" />
              )
            }
            value={<CountUpNumber value={metrics.paymentDueByUs} format={formatINRWhole} />}
            subtext={`Supplier ${formatINRWhole(metrics.supplierDue)} · Transport ${formatINRWhole(metrics.transporterDue)}`}
            onClick={onViewParties ? () => onViewParties("payable") : undefined}
          />
        </section>

        {/* TIER 2 (SECONDARY): Investment · Sales · Purchase · Transport · Sardarji Commission */}
        <section aria-label="Trading Breakdown" className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Trading & Cash Breakdown ({periodLabel})
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <StatCard
              emphasis="secondary"
              label="Total Investment"
              icon={<Wallet className="h-4 w-4" />}
              value={<CountUpNumber value={metrics.totalInvestment} format={formatINRWhole} />}
              subtext={
                metrics.periodExtraPaid > 0
                  ? `${periodLabel} cash paid · Incl. ${formatINRWhole(metrics.periodExtraPaid)} extra`
                  : period === "all" && metrics.periodPendingOutflow > 0
                    ? `Cash paid · Excl. ${formatINRWhole(metrics.periodPendingOutflow)} due`
                    : `${periodLabel} cash paid out`
              }
            />

            <StatCard
              emphasis="secondary"
              label="Total Sales"
              icon={<IndianRupee className="h-4 w-4" />}
              value={<CountUpNumber value={metrics.totalSalesIncGst} format={formatINRWhole} />}
              subtext={`${periodLabel} · ${formatTons2(metrics.periodTonsSold)}`}
            />

            <StatCard
              emphasis="secondary"
              label="Total Purchase"
              icon={<ShoppingBag className="h-4 w-4" />}
              value={<CountUpNumber value={metrics.totalPurchaseIncGst} format={formatINRWhole} />}
              subtext={
                metrics.totalPurchasePending > 0
                  ? `Paid ${formatINRWhole(metrics.totalPurchasePaid)} · Due ${formatINRWhole(metrics.totalPurchasePending)}`
                  : `Paid ${formatINRWhole(metrics.totalPurchasePaid)}`
              }
            />

            <StatCard
              emphasis="secondary"
              label="Total Transport"
              icon={<Truck className="h-4 w-4" />}
              value={<CountUpNumber value={metrics.totalTransport} format={formatINRWhole} />}
              subtext={
                metrics.totalTransportPending > 0
                  ? `Paid ${formatINRWhole(metrics.totalTransportPaid)} · Due ${formatINRWhole(metrics.totalTransportPending)}`
                  : `Paid ${formatINRWhole(metrics.totalTransportPaid)}`
              }
            />

            {/* Sardarji Commission (Remaining prominent, Total & Paid below) */}
            <div className="rounded-xl border border-warning/35 bg-card p-4 flex flex-col justify-between gap-2.5 shadow-card">
              <div className="flex items-start justify-between gap-2">
                <span className="text-[13px] font-semibold text-muted-foreground">
                  Sardarji Commission
                </span>
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-warning-subtle text-warning">
                  <Scale className="h-4 w-4" />
                </span>
              </div>

              <div className="space-y-1">
                <div
                  className={`text-[22px] sm:text-[24px] font-bold tabular-nums leading-tight whitespace-nowrap ${
                    metrics.commissionRemaining > 0 ? "text-warning" : "text-positive"
                  }`}
                >
                  <CountUpNumber value={metrics.commissionRemaining} format={formatINRWhole} />
                </div>
                <p className="text-[13px] text-muted-foreground tabular-nums">
                  Total {formatINRWhole(metrics.periodCommission)} · Paid{" "}
                  {formatINRWhole(metrics.periodSardarjiPaid)}
                </p>
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setSardarjiPayOpen(true)}
                className="w-full"
              >
                Pay Sardarji
              </Button>
            </div>
          </div>
        </section>

        {/* Quick Actions: Payment History (Time-wise) & Extra / Other Payment */}
        <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => setPaymentHistoryOpen(true)}
            className="w-full justify-between"
          >
            <span className="inline-flex items-center gap-2">
              <History className="h-5 w-5 text-primary" />
              <span>Payment History (Time-wise)</span>
            </span>
            <span className="rounded-full bg-secondary px-2.5 py-0.5 text-[13px] font-semibold text-foreground tabular-nums">
              {payments.length + sardarjiPayments.length + extraPayments.length}
            </span>
          </Button>

          <Button
            type="button"
            variant="outline"
            onClick={() => setExtraPayOpen(true)}
            className="w-full justify-between"
          >
            <span className="inline-flex items-center gap-2">
              <ReceiptText className="h-5 w-5 text-primary" />
              <span>Extra / Other Payment</span>
            </span>
            {metrics.periodExtraPaid > 0 ? (
              <span className="text-sm font-bold text-destructive tabular-nums">
                {formatINRWhole(metrics.periodExtraPaid)}
              </span>
            ) : (
              <span className="text-[13px] font-medium text-muted-foreground">With narration</span>
            )}
          </Button>
        </section>

        {/* TIER 3: Last 5 Trucks — Desktop Table / Mobile Card List */}
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-foreground">Last 5 Trucks</h2>
            <Button type="button" variant="link" onClick={onViewAllLoads} className="min-h-11 px-2">
              View all trucks
            </Button>
          </div>

          {/* Desktop Banking Table (md+) */}
          <div className="hidden md:block">
            <DataTable
              data={recentLoads}
              columns={recentColumns}
              getRowKey={(l) => l.id}
              onRowClick={onSelectLoad}
            />
          </div>

          {/* Mobile Card List (<md) */}
          <div className="md:hidden space-y-2.5">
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
                  className="w-full rounded-xl border border-border bg-card p-4 text-left shadow-card transition-colors hover:bg-secondary/40 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer flex items-center justify-between gap-3 min-h-[48px]"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-base font-bold text-foreground whitespace-nowrap">
                        {formatTruckNo(l.truck_number)}
                      </span>
                      <span className="text-[13px] font-medium text-muted-foreground whitespace-nowrap">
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
                      <span className="inline-flex items-center gap-1 rounded-full bg-warning-subtle px-2.5 py-0.5 text-[13px] font-semibold text-warning whitespace-nowrap">
                        <Clock className="h-3.5 w-3.5" />
                        <span>In Stock</span>
                      </span>
                    )}
                    <div className="text-[13px] font-medium text-muted-foreground tabular-nums whitespace-nowrap">
                      {formatTons2(tons)}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </PageTransition>

      <SardarjiPaymentsPage
        open={sardarjiPayOpen}
        onOpenChange={setSardarjiPayOpen}
        loads={loads}
        sardarjiPayments={sardarjiPayments}
        onAddPayment={onAddSardarjiPayment}
        onUpdatePayment={onUpdateSardarjiPayment}
        onDeletePayment={onDeleteSardarjiPayment}
      />

      <ExtraPaymentsPage open={extraPayOpen} onOpenChange={setExtraPayOpen} />

      <PaymentHistoryPage
        open={paymentHistoryOpen}
        onOpenChange={setPaymentHistoryOpen}
        loads={loads}
        payments={payments}
        sardarjiPayments={sardarjiPayments}
        extraPayments={extraPayments}
        onSelectLoad={onSelectLoad}
        onOpenExtraPayments={() => setExtraPayOpen(true)}
      />
    </>
  );
}
