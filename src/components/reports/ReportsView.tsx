import { useMemo, useState } from "react";
import { FileDown, FileSpreadsheet, Package, AlertTriangle } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { QueryErrorState } from "@/components/common/QueryErrorState";
import type { MonthlyReport, UnsoldStock, LoadDetail } from "@/hooks/use-load-accounts";
import {
  computeCommissionForDate,
  getSardarjiRateForDate,
  useCommissionRules,
} from "@/lib/sardarji-commission";
import { formatINRWhole, formatMonthUI, formatTons2 } from "@/lib/formatters";
import { exportLoadsToExcel, exportLoadsToPdf } from "@/utils/exportCaReports";

interface ReportsViewProps {
  monthlyReports: MonthlyReport[];
  unsoldStock: UnsoldStock | null | undefined;
  isLoading: boolean;
  error?: unknown;
  onRetry?: () => void;
  loads?: LoadDetail[] | undefined;
}

export function ReportsView({
  monthlyReports,
  unsoldStock,
  isLoading,
  error,
  onRetry,
  loads = [],
}: ReportsViewProps) {
  const [selectedYear, setSelectedYear] = useState<string>("all");
  const [exportingKey, setExportingKey] = useState<string | null>(null);
  const commissionRules = useCommissionRules();
  const currentRate = getSardarjiRateForDate(
    new Date().toISOString().slice(0, 10),
    commissionRules,
  );

  const availableYears = useMemo(() => {
    const years = new Set<string>();
    monthlyReports.forEach((r) => {
      const year = r.sale_month.split("-")[0];
      if (year) years.add(year);
    });
    loads.forEach((l) => {
      const y = (l.sale_date || l.load_date)?.slice(0, 4);
      if (y) years.add(y);
    });
    return Array.from(years).sort((a, b) => b.localeCompare(a));
  }, [monthlyReports, loads]);

  const filteredReports = useMemo(() => {
    if (selectedYear === "all") return monthlyReports;
    return monthlyReports.filter((r) => r.sale_month.startsWith(selectedYear));
  }, [monthlyReports, selectedYear]);

  const filteredLoads = useMemo(() => {
    if (selectedYear === "all") return loads;
    return loads.filter(
      (l) => l.load_date?.startsWith(selectedYear) || l.sale_date?.startsWith(selectedYear),
    );
  }, [loads, selectedYear]);

  // Per-month commission calculated from individual load dates so rate changes never rewrite past loads
  const monthCommissionMap = useMemo(() => {
    const map = new Map<string, number>();
    loads.forEach((l) => {
      if (!l.sale_date) return;
      const monthKey = l.sale_date.slice(0, 7);
      const tons = l.tons_received ?? l.tons_bought ?? 0;
      const comm = computeCommissionForDate(tons, l.sale_date, commissionRules);
      map.set(monthKey, (map.get(monthKey) ?? 0) + comm);
    });
    return map;
  }, [loads, commissionRules]);

  const totals = useMemo(() => {
    let loadsCount = 0;
    let tonsSold = 0;
    let shortageTons = 0;
    let saleAmount = 0;
    let gstCollected = 0;
    let grossProfit = 0;
    let sardarjiCommission = 0;

    filteredReports.forEach((r) => {
      loadsCount += r.loads_count;
      tonsSold += r.tons_sold;
      shortageTons += r.shortage_tons;
      saleAmount += r.sale_amount;
      gstCollected += r.gst_collected;
      grossProfit += r.profit;
      sardarjiCommission +=
        monthCommissionMap.get(r.sale_month) ??
        computeCommissionForDate(r.tons_sold, `${r.sale_month}-01`, commissionRules);
    });

    // Calculate GST across ALL bills (both sold bills and unsold purchase bills)
    let allSalesGst = 0;
    let allPurchaseGst = 0;
    if (filteredLoads.length > 0) {
      filteredLoads.forEach((l) => {
        allSalesGst += l.sale_gst ?? 0;
        allPurchaseGst += l.purchase_gst ?? 0;
      });
    } else {
      filteredReports.forEach((r) => {
        allSalesGst += r.gst_collected;
        allPurchaseGst += r.gst_paid;
      });
    }

    const netGst = Math.round((allSalesGst - allPurchaseGst) * 100) / 100;
    const netProfit = Math.round((grossProfit - sardarjiCommission) * 100) / 100;
    const salesWithGst = Math.round((saleAmount + gstCollected) * 100) / 100;

    return {
      loadsCount,
      tonsSold,
      shortageTons,
      saleAmount,
      salesWithGst,
      allSalesGst,
      allPurchaseGst,
      netGst,
      grossProfit,
      sardarjiCommission,
      netProfit,
    };
  }, [filteredReports, filteredLoads, monthCommissionMap, commissionRules]);

  const chartData = useMemo(() => {
    return [...filteredReports].reverse().map((r) => {
      const commission =
        monthCommissionMap.get(r.sale_month) ??
        computeCommissionForDate(r.tons_sold, `${r.sale_month}-01`, commissionRules);
      const netProfit = Math.round((r.profit - commission) * 100) / 100;
      return {
        month: formatMonthUI(r.sale_month),
        profit: netProfit,
      };
    });
  }, [filteredReports, monthCommissionMap, commissionRules]);

  const handleExportFullExcel = () => {
    exportLoadsToExcel(
      filteredLoads,
      selectedYear === "all" ? "Complete CA Register" : `Year ${selectedYear} Register`,
    );
  };

  const handleExportFullPdf = async () => {
    try {
      setExportingKey("full-pdf");
      await exportLoadsToPdf(
        filteredLoads,
        selectedYear === "all" ? "Complete CA Register" : `Year ${selectedYear} Register`,
      );
    } finally {
      setExportingKey(null);
    }
  };

  const handleExportMonthExcel = (month: string) => {
    const targetLoads = loads.filter(
      (l) => l.load_date?.startsWith(month) || l.sale_date?.startsWith(month),
    );
    exportLoadsToExcel(targetLoads, `Month ${formatMonthUI(month)}`);
  };

  const handleExportMonthPdf = async (month: string) => {
    try {
      setExportingKey(`pdf-${month}`);
      const targetLoads = loads.filter(
        (l) => l.load_date?.startsWith(month) || l.sale_date?.startsWith(month),
      );
      await exportLoadsToPdf(targetLoads, `Month ${formatMonthUI(month)}`);
    } finally {
      setExportingKey(null);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-4 px-4 py-5 pb-28 lg:pb-12 max-w-6xl mx-auto">
        <Skeleton className="h-28 rounded-xl" />
        <Skeleton className="h-44 rounded-xl" />
        <Skeleton className="h-44 rounded-xl" />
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

  return (
    <div className="space-y-6 px-4 py-5 pb-28 lg:pb-12 max-w-6xl mx-auto w-full">
      {/* Page Title */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <h1 className="text-xl font-bold text-foreground">Reports</h1>

        {availableYears.length > 1 && (
          <div className="flex gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSelectedYear("all")}
              className={`min-h-11 rounded-full border px-4 text-sm font-semibold whitespace-nowrap cursor-pointer ${
                selectedYear === "all"
                  ? "border-foreground bg-foreground text-card"
                  : "border-border bg-card text-muted-foreground"
              }`}
            >
              All Years
            </button>
            {availableYears.map((y) => (
              <button
                key={y}
                type="button"
                onClick={() => setSelectedYear(y)}
                className={`min-h-11 rounded-full border px-4 text-sm font-semibold whitespace-nowrap cursor-pointer ${
                  selectedYear === y
                    ? "border-foreground bg-foreground text-card"
                    : "border-border bg-card text-muted-foreground"
                }`}
              >
                {y}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Report 1: Overall Sales (with GST), Sardarji Total, Profit, All-Bills GST */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-border bg-card p-5 space-y-1.5">
          <span className="text-sm font-semibold text-muted-foreground block">
            Sales (with GST)
          </span>
          <p className="text-[28px] font-bold text-foreground tabular-nums whitespace-nowrap">
            {formatINRWhole(totals.salesWithGst)}
          </p>
          <p className="text-sm text-muted-foreground tabular-nums">
            {formatTons2(totals.tonsSold)} sold · {totals.loadsCount} trucks
          </p>
        </div>

        <div className="rounded-xl border border-warning/35 bg-card p-5 space-y-1.5">
          <span className="text-sm font-semibold text-muted-foreground block">Sardarji Total</span>
          <p className="text-[28px] font-bold text-warning tabular-nums whitespace-nowrap">
            {formatINRWhole(totals.sardarjiCommission)}
          </p>
          <p className="text-sm text-muted-foreground tabular-nums">
            ₹{currentRate}/t rate · {formatTons2(totals.tonsSold)}
          </p>
        </div>

        <div className="rounded-xl border border-border bg-card p-5 space-y-1.5">
          <span className="text-sm font-semibold text-muted-foreground block">Final Profit</span>
          <p
            className={`text-[28px] font-bold tabular-nums whitespace-nowrap ${
              totals.netProfit >= 0 ? "text-positive" : "text-destructive"
            }`}
          >
            {totals.netProfit >= 0
              ? `+${formatINRWhole(totals.netProfit)}`
              : formatINRWhole(totals.netProfit)}
          </p>
          <p className="text-sm text-muted-foreground tabular-nums">
            Before Sardarji: {formatINRWhole(totals.grossProfit)}
          </p>
        </div>

        <div className="rounded-xl border border-border bg-card p-5 space-y-1.5">
          <span className="text-sm font-semibold text-muted-foreground block">
            GST Summary (All Bills)
          </span>
          <p className="text-[28px] font-bold text-foreground tabular-nums whitespace-nowrap">
            {formatINRWhole(totals.netGst)}
          </p>
          <div className="text-sm text-muted-foreground tabular-nums space-y-0.5">
            <p className="whitespace-nowrap">
              GST on Sales:{" "}
              <strong className="text-foreground">{formatINRWhole(totals.allSalesGst)}</strong>
            </p>
            <p className="whitespace-nowrap">
              GST on Purchases:{" "}
              <strong className="text-foreground">{formatINRWhole(totals.allPurchaseGst)}</strong>
            </p>
          </div>
        </div>
      </section>

      {/* Report 2: Complete Register Download (1 primary button on screen) */}
      <section className="rounded-xl border border-border bg-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-lg font-bold text-foreground">Complete Business Register</h2>
          <p className="text-sm text-muted-foreground">
            All trucks, bills, GST and profit in one CA report
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2.5 shrink-0">
          <Button
            type="button"
            variant="outline"
            onClick={handleExportFullExcel}
            className="w-full sm:w-auto"
          >
            <FileSpreadsheet className="h-5 w-5" />
            <span>Download Excel</span>
          </Button>
          <Button
            type="button"
            variant="primary"
            loading={exportingKey === "full-pdf"}
            onClick={handleExportFullPdf}
            className="w-full sm:w-auto"
          >
            <FileDown className="h-5 w-5" />
            <span>Download PDF</span>
          </Button>
        </div>
      </section>

      {/* Report 3: Stock in Hand & Weight Difference */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-xl border border-border bg-card p-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Package className="h-6 w-6 text-foreground shrink-0" />
            <div>
              <h2 className="text-base font-bold text-foreground">Unsold Stock in Hand</h2>
              <p className="text-sm text-muted-foreground">
                {unsoldStock?.unsold_loads ?? 0} trucks pending sale
              </p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-lg font-bold text-foreground tabular-nums whitespace-nowrap">
              {formatTons2(unsoldStock?.unsold_tons ?? 0)}
            </p>
            <p className="text-sm text-muted-foreground tabular-nums whitespace-nowrap">
              {formatINRWhole(unsoldStock?.total_unsold_cost_basis ?? 0)}
            </p>
          </div>
        </div>

        {totals.shortageTons > 0.005 && (
          <div className="rounded-xl border border-warning/30 bg-warning-subtle p-5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <AlertTriangle className="h-6 w-6 text-warning shrink-0" />
              <div>
                <h2 className="text-base font-bold text-warning">Total Weight Difference</h2>
                <p className="text-sm text-foreground">Difference between loading and unloading</p>
              </div>
            </div>
            <div className="text-right font-bold text-lg text-warning tabular-nums whitespace-nowrap">
              {formatTons2(totals.shortageTons)}
            </div>
          </div>
        )}
      </section>

      {/* Report 4: Monthly Profit Graph */}
      {chartData.length > 0 && (
        <section className="rounded-xl border border-border bg-card p-5 space-y-3">
          <h2 className="text-lg font-bold text-foreground">Monthly Profit Chart</h2>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 8, left: 4, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.18} />
                <XAxis dataKey="month" tick={{ fontSize: 13 }} />
                <YAxis
                  tick={{ fontSize: 13 }}
                  tickFormatter={(v) => {
                    const num = Number(v) || 0;
                    if (Math.abs(num) >= 100000) return `₹${(num / 100000).toFixed(1)}L`;
                    return formatINRWhole(num);
                  }}
                />
                <Tooltip
                  formatter={(val: unknown) => [formatINRWhole(Number(val) || 0), "Profit"]}
                  contentStyle={{
                    backgroundColor: "var(--color-card)",
                    borderColor: "var(--color-border)",
                    borderRadius: "8px",
                    fontSize: "14px",
                  }}
                />
                <Bar
                  dataKey="profit"
                  fill="var(--color-chart-1)"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={48}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      {/* Report 5: Simple List of Monthly Reports */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-foreground">Month-by-Month Reports</h2>

        {filteredReports.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-card p-8 text-center text-base text-muted-foreground">
            No monthly sales recorded yet.
          </div>
        ) : (
          <div className="space-y-3">
            {filteredReports.map((r) => {
              const comm =
                monthCommissionMap.get(r.sale_month) ??
                computeCommissionForDate(r.tons_sold, `${r.sale_month}-01`, commissionRules);
              const netProfit = Math.round((r.profit - comm) * 100) / 100;
              const monthSalesWithGst = Math.round((r.sale_amount + r.gst_collected) * 100) / 100;

              return (
                <div
                  key={r.sale_month}
                  className="rounded-xl border border-border bg-card p-4 sm:p-5 space-y-4"
                >
                  <div className="flex items-start justify-between gap-3 flex-wrap">
                    <div>
                      <h3 className="text-lg font-bold text-foreground">
                        {formatMonthUI(r.sale_month)} Report
                      </h3>
                      <p className="text-sm text-muted-foreground tabular-nums">
                        {r.loads_count} trucks · {formatTons2(r.tons_sold)} sold
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="text-sm font-medium text-muted-foreground block">
                        Profit
                      </span>
                      <span
                        className={`text-xl font-bold tabular-nums whitespace-nowrap ${
                          netProfit >= 0 ? "text-positive" : "text-destructive"
                        }`}
                      >
                        {netProfit >= 0
                          ? `+${formatINRWhole(netProfit)}`
                          : formatINRWhole(netProfit)}
                      </span>
                      <span className="text-sm text-muted-foreground block tabular-nums">
                        Before Sardarji: {formatINRWhole(r.profit)}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-border text-sm">
                    <div>
                      <span className="text-muted-foreground block">Sales (with GST)</span>
                      <strong className="text-base text-foreground tabular-nums whitespace-nowrap">
                        {formatINRWhole(monthSalesWithGst)}
                      </strong>
                    </div>
                    <div>
                      <span className="text-muted-foreground block">Sardarji Commission</span>
                      <strong className="text-base text-warning tabular-nums whitespace-nowrap">
                        {formatINRWhole(comm)}
                      </strong>
                    </div>
                    <div>
                      <span className="text-muted-foreground block">Net GST</span>
                      <strong className="text-base text-foreground tabular-nums whitespace-nowrap">
                        {formatINRWhole(r.net_gst)}
                      </strong>
                      <span className="text-xs text-muted-foreground block tabular-nums">
                        Sale GST {formatINRWhole(r.gst_collected)} − Buy GST{" "}
                        {formatINRWhole(r.gst_paid)}
                      </span>
                    </div>
                    <div>
                      <span className="text-muted-foreground block">Weight Bought</span>
                      <strong className="text-base text-foreground tabular-nums whitespace-nowrap">
                        {formatTons2(r.tons_bought)}
                      </strong>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 pt-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => handleExportMonthExcel(r.sale_month)}
                      className="w-full"
                    >
                      <FileSpreadsheet className="h-4 w-4" />
                      <span>Excel</span>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      loading={exportingKey === `pdf-${r.sale_month}`}
                      onClick={() => handleExportMonthPdf(r.sale_month)}
                      className="w-full"
                    >
                      <FileDown className="h-4 w-4" />
                      <span>PDF</span>
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
