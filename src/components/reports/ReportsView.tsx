import { useMemo, useState } from "react";
import { FileDown, FileSpreadsheet, Package, AlertTriangle } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { QueryErrorState } from "@/components/common/QueryErrorState";
import { SardarjiPaymentsPage } from "@/components/loads/SardarjiPaymentsPage";
import type {
  MonthlyReport,
  UnsoldStock,
  LoadDetail,
  SardarjiPaymentMode,
  SardarjiPaymentRecord,
} from "@/hooks/use-load-accounts";
import {
  computeCommissionForDate,
  computeLoadIncGstProfit,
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
}

export function ReportsView({
  monthlyReports,
  unsoldStock,
  isLoading,
  error,
  onRetry,
  loads = [],
  sardarjiPayments = [],
  onAddSardarjiPayment,
  onUpdateSardarjiPayment,
  onDeleteSardarjiPayment,
}: ReportsViewProps) {
  const [selectedYear, setSelectedYear] = useState<string>("all");
  const [exportingKey, setExportingKey] = useState<string | null>(null);
  const [sardarjiPayOpen, setSardarjiPayOpen] = useState(false);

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

  // Per-month inc-GST aggregates from individual loads
  const monthIncGstMap = useMemo(() => {
    const map = new Map<
      string,
      { commission: number; grossIncGst: number; netIncGst: number; salesIncGst: number }
    >();
    loads.forEach((l) => {
      if (!l.sale_date) return;
      const monthKey = l.sale_date.slice(0, 7);
      const calc = computeLoadIncGstProfit(l, commissionRules);
      if (!calc) return;
      const prev = map.get(monthKey) ?? {
        commission: 0,
        grossIncGst: 0,
        netIncGst: 0,
        salesIncGst: 0,
      };
      map.set(monthKey, {
        commission: prev.commission + calc.commission,
        grossIncGst: prev.grossIncGst + calc.grossBeforeSardarji,
        netIncGst: prev.netIncGst + calc.netProfit,
        salesIncGst: prev.salesIncGst + calc.saleIncGst,
      });
    });
    return map;
  }, [loads, commissionRules]);

  const totals = useMemo(() => {
    let loadsCount = 0;
    let tonsSold = 0;
    let shortageTons = 0;
    let salesWithGst = 0;
    let grossProfitIncGst = 0;
    let sardarjiCommission = 0;
    let netProfitIncGst = 0;

    filteredReports.forEach((r) => {
      loadsCount += r.loads_count;
      tonsSold += r.tons_sold;
      shortageTons += r.shortage_tons;
      const monthData = monthIncGstMap.get(r.sale_month);
      if (monthData) {
        salesWithGst += monthData.salesIncGst;
        grossProfitIncGst += monthData.grossIncGst;
        sardarjiCommission += monthData.commission;
        netProfitIncGst += monthData.netIncGst;
      } else {
        const comm = computeCommissionForDate(r.tons_sold, `${r.sale_month}-01`, commissionRules);
        salesWithGst += r.sale_amount + r.gst_collected;
        grossProfitIncGst += r.profit + r.net_gst;
        sardarjiCommission += comm;
        netProfitIncGst += r.profit + r.net_gst - comm;
      }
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

    const sardarjiPaid = sardarjiPayments
      .filter((p) => (selectedYear === "all" ? true : p.payment_date.startsWith(selectedYear)))
      .reduce((sum, p) => sum + p.amount, 0);

    const netGst = Math.round((allSalesGst - allPurchaseGst) * 100) / 100;

    return {
      loadsCount,
      tonsSold,
      shortageTons,
      salesWithGst: Math.round(salesWithGst * 100) / 100,
      allSalesGst,
      allPurchaseGst,
      netGst,
      grossProfitIncGst: Math.round(grossProfitIncGst * 100) / 100,
      sardarjiCommission: Math.round(sardarjiCommission * 100) / 100,
      sardarjiPaid: Math.round(sardarjiPaid * 100) / 100,
      netProfitIncGst: Math.round(netProfitIncGst * 100) / 100,
    };
  }, [
    filteredReports,
    filteredLoads,
    monthIncGstMap,
    commissionRules,
    sardarjiPayments,
    selectedYear,
  ]);

  const chartData = useMemo(() => {
    return [...filteredReports].reverse().map((r) => {
      const monthData = monthIncGstMap.get(r.sale_month);
      const netProfit = monthData
        ? Math.round(monthData.netIncGst * 100) / 100
        : Math.round(
            (r.profit +
              r.net_gst -
              computeCommissionForDate(r.tons_sold, `${r.sale_month}-01`, commissionRules)) *
              100,
          ) / 100;
      return {
        month: formatMonthUI(r.sale_month),
        profit: netProfit,
      };
    });
  }, [filteredReports, monthIncGstMap, commissionRules]);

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
    <>
      <div className="space-y-6 px-4 py-5 pb-28 lg:pb-12 max-w-6xl mx-auto w-full">
        {/* Page Title */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-foreground">Reports</h1>
            <p className="text-sm text-muted-foreground">All report cards shown inclusive of GST</p>
          </div>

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

        {/* Report 1: Overall Sales (inc GST), Sardarji Total, Profit (inc GST), All-Bills GST */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-xl border border-border bg-card p-5 space-y-1.5">
            <span className="text-sm font-semibold text-muted-foreground block">
              Sales (Inc GST)
            </span>
            <p className="text-[28px] font-bold text-foreground tabular-nums whitespace-nowrap">
              {formatINRWhole(totals.salesWithGst)}
            </p>
            <p className="text-sm text-muted-foreground tabular-nums">
              {formatTons2(totals.tonsSold)} sold · {totals.loadsCount} trucks
            </p>
          </div>

          <div className="rounded-xl border border-warning/35 bg-card p-5 flex flex-col justify-between gap-2.5">
            <div className="space-y-1">
              <span className="text-sm font-semibold text-muted-foreground block">
                Sardarji Commission Left
              </span>
              <p
                className={`text-[28px] font-bold tabular-nums whitespace-nowrap ${
                  totals.sardarjiCommission - totals.sardarjiPaid > 0
                    ? "text-warning"
                    : "text-positive"
                }`}
              >
                {formatINRWhole(Math.max(0, totals.sardarjiCommission - totals.sardarjiPaid))}
              </p>
              <p className="text-sm text-muted-foreground tabular-nums">
                ₹{currentRate}/t · Total {formatINRWhole(totals.sardarjiCommission)} · Paid{" "}
                {formatINRWhole(totals.sardarjiPaid)}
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

          <div className="rounded-xl border border-border bg-card p-5 space-y-1.5">
            <span className="text-sm font-semibold text-muted-foreground block">
              Final Profit (Inc GST)
            </span>
            <p
              className={`text-[28px] font-bold tabular-nums whitespace-nowrap ${
                totals.netProfitIncGst >= 0 ? "text-positive" : "text-destructive"
              }`}
            >
              {totals.netProfitIncGst >= 0
                ? `+${formatINRWhole(totals.netProfitIncGst)}`
                : formatINRWhole(totals.netProfitIncGst)}
            </p>
            <p className="text-sm text-muted-foreground tabular-nums">
              Before Sardarji: {formatINRWhole(totals.grossProfitIncGst)}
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
                {formatINRWhole(
                  unsoldStock?.unsold_purchase_total_with_gst ??
                    unsoldStock?.total_unsold_cost_basis ??
                    0,
                )}
              </p>
            </div>
          </div>

          {totals.shortageTons > 0.005 && (
            <div className="rounded-xl border border-warning/30 bg-warning-subtle p-5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <AlertTriangle className="h-6 w-6 text-warning shrink-0" />
                <div>
                  <h2 className="text-base font-bold text-warning">Total Weight Difference</h2>
                  <p className="text-sm text-foreground">
                    Difference between loading and unloading
                  </p>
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
            <h2 className="text-lg font-bold text-foreground">Monthly Profit Chart (Inc GST)</h2>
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
                const monthData = monthIncGstMap.get(r.sale_month);
                const comm =
                  monthData?.commission ??
                  computeCommissionForDate(r.tons_sold, `${r.sale_month}-01`, commissionRules);
                const grossIncGst = monthData?.grossIncGst ?? r.profit + r.net_gst;
                const netProfit = monthData?.netIncGst ?? grossIncGst - comm;
                const monthSalesWithGst = monthData?.salesIncGst ?? r.sale_amount + r.gst_collected;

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
                          Profit (Inc GST)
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
                          Before Sardarji: {formatINRWhole(grossIncGst)}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-border text-sm">
                      <div>
                        <span className="text-muted-foreground block">Sales (Inc GST)</span>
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
