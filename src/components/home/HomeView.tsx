import { useMemo, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, IndianRupee, Package, Plus, Scale } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatCard } from "@/components/ui/stat-card";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { QueryErrorState } from "@/components/common/QueryErrorState";
import type { LoadDetail, UnsoldStock } from "@/hooks/use-load-accounts";
import {
  computeCommissionForDate,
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
  isLoading,
  error,
  onRetry,
  onNewLoadClick,
  onSelectLoad,
  onViewAllLoads,
  onViewParties,
}: HomeViewProps) {
  const [period, setPeriod] = useState<HomePeriod>("all");
  const commissionRules = useCommissionRules();
  const currentRate = getSardarjiRateForDate(
    new Date().toISOString().slice(0, 10),
    commissionRules,
  );

  const thisMonthKey = useMemo(() => getMonthKeyOffset(0), []);
  const lastMonthKey = useMemo(() => getMonthKeyOffset(-1), []);

  const metrics = useMemo(() => {
    let youWillGet = 0;
    let overdueReceivable = 0;
    let youHaveToGive = 0;
    let periodSales = 0;
    let periodTonsSold = 0;
    let periodGrossProfit = 0;
    let periodNetProfit = 0;
    let periodSardarjiCommission = 0;

    loads.forEach((l) => {
      if (l.sale_pending && l.sale_pending > 0) {
        youWillGet += l.sale_pending;
        if (l.is_overdue) {
          overdueReceivable += l.sale_pending;
        }
      }

      if (l.purchase_pending > 0) {
        youHaveToGive += l.purchase_pending;
      }
      if (l.freight_pending > 0) {
        youHaveToGive += l.freight_pending;
      }

      const matchesPeriod =
        period === "all"
          ? Boolean(l.sale_date)
          : period === "this_month"
            ? Boolean(l.sale_date && l.sale_date.startsWith(thisMonthKey))
            : Boolean(l.sale_date && l.sale_date.startsWith(lastMonthKey));

      if (matchesPeriod) {
        periodSales += l.sale_amount ?? 0;
        const tons = l.tons_received ?? l.tons_bought ?? 0;
        const comm = computeCommissionForDate(tons, l.sale_date || l.load_date, commissionRules);
        periodTonsSold += tons;
        periodSardarjiCommission += comm;
        if (l.profit !== null) {
          periodGrossProfit += l.profit;
          periodNetProfit += l.profit - comm;
        }
      }
    });

    return {
      youWillGet,
      overdueReceivable,
      youHaveToGive,
      periodSales,
      periodTonsSold,
      periodGrossProfit,
      periodNetProfit,
      periodSardarjiCommission,
    };
  }, [loads, period, thisMonthKey, lastMonthKey, commissionRules]);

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
          description="Add your first coal or briquette load to track sales, profit and party balances."
          actionLabel="Add New Load"
          onAction={onNewLoadClick}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6 px-4 py-5 pb-28 lg:pb-12 max-w-6xl mx-auto w-full">
      {/* Page Title & Month Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <h1 className="text-xl font-bold text-foreground">Account Summary</h1>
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

      {/* Summary Cards: You will get, You have to give, Profit, Sardarji Commission */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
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
              "From buyers"
            )
          }
          onClick={onViewParties ? () => onViewParties("buyer") : undefined}
        />

        <StatCard
          label="You have to give"
          value={formatINRWhole(metrics.youHaveToGive)}
          tone="pay"
          icon={<ArrowUpRight className="h-5 w-5" />}
          subtext="To suppliers & transport"
          onClick={onViewParties ? () => onViewParties("payable") : undefined}
        />

        <StatCard
          label="Profit"
          value={
            <span className={metrics.periodNetProfit < 0 ? "text-destructive" : "text-foreground"}>
              {metrics.periodNetProfit > 0
                ? `+${formatINRWhole(metrics.periodNetProfit)}`
                : formatINRWhole(metrics.periodNetProfit)}
            </span>
          }
          icon={<IndianRupee className="h-5 w-5" />}
          subtext={
            <span className="tabular-nums whitespace-nowrap">
              Before Sardarji: {formatINRWhole(metrics.periodGrossProfit)}
            </span>
          }
        />

        <StatCard
          label="Sardarji Commission"
          value={formatINRWhole(metrics.periodSardarjiCommission)}
          tone="warning"
          icon={<Scale className="h-5 w-5" />}
          subtext={`₹${currentRate}/t · ${formatTons2(metrics.periodTonsSold)}`}
        />
      </div>

      {/* One Small Line Below: Total Sales and Total Tons */}
      <p className="text-sm font-medium text-muted-foreground">
        Total Sales:{" "}
        <strong className="text-foreground tabular-nums whitespace-nowrap">
          {formatINRWhole(metrics.periodSales)}
        </strong>{" "}
        · Total Weight:{" "}
        <strong className="text-foreground tabular-nums whitespace-nowrap">
          {formatTons2(metrics.periodTonsSold)}
        </strong>
      </p>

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
            const isSold = Boolean(l.sale_date);
            const tons = l.tons_received ?? l.tons_bought ?? 0;
            const comm = computeCommissionForDate(
              tons,
              l.sale_date || l.load_date,
              commissionRules,
            );
            const netProfit = isSold && l.profit !== null ? l.profit - comm : null;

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
                  {netProfit !== null ? (
                    <div
                      className={`text-base font-bold tabular-nums whitespace-nowrap ${
                        netProfit >= 0 ? "text-positive" : "text-destructive"
                      }`}
                    >
                      {netProfit >= 0 ? `+${formatINRWhole(netProfit)}` : formatINRWhole(netProfit)}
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
  );
}
