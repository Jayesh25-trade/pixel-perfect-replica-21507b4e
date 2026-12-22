import { useState, useMemo } from "react";
import { Search, Truck, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { QueryErrorState } from "@/components/common/QueryErrorState";
import type { LoadDetail } from "@/hooks/use-load-accounts";
import { computeCommissionForDate, useCommissionRules } from "@/lib/sardarji-commission";
import type { EnrichedChallan } from "@/hooks/use-formomatic-challans";
import {
  formatDateUI,
  formatINRWhole,
  formatPartyName,
  formatTons2,
  formatTruckNo,
} from "@/lib/formatters";

interface LoadsViewProps {
  loads: LoadDetail[];
  isLoading: boolean;
  error?: unknown;
  onRetry?: () => void;
  onSelectLoad: (load: LoadDetail) => void;
  onNewLoadClick: () => void;
  onViewChallansClick?: () => void;
  pendingChallansCount?: number | undefined;
  challans?: EnrichedChallan[] | undefined;
}

export function LoadsView({
  loads,
  isLoading,
  error,
  onRetry,
  onSelectLoad,
  onNewLoadClick,
}: LoadsViewProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const commissionRules = useCommissionRules();

  const filteredLoads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const compactQ = q.replace(/[^a-z0-9]/g, "");
    if (!q) return loads;

    return loads.filter((l) => {
      const truckCompact = (l.truck_number ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
      const truckFormatted = formatTruckNo(l.truck_number).toLowerCase();
      const supplier = (l.supplier_name ?? "").toLowerCase();
      const buyer = (l.buyer_name ?? "").toLowerCase();
      const agency = (l.agency_name ?? "").toLowerCase();

      return (
        truckFormatted.includes(q) ||
        (compactQ.length > 0 && truckCompact.includes(compactQ)) ||
        supplier.includes(q) ||
        buyer.includes(q) ||
        agency.includes(q)
      );
    });
  }, [loads, searchQuery]);

  if (isLoading) {
    return (
      <div className="space-y-3 px-4 py-5 pb-28 lg:pb-12 max-w-6xl mx-auto">
        <Skeleton className="h-12 w-full rounded-lg" />
        <Skeleton className="h-24 w-full rounded-xl" />
        <Skeleton className="h-24 w-full rounded-xl" />
        <Skeleton className="h-24 w-full rounded-xl" />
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
    <div className="space-y-4 px-4 py-5 pb-28 lg:pb-12 max-w-6xl mx-auto w-full">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl font-bold text-foreground">Trucks ({filteredLoads.length})</h1>
      </div>

      {/* Search by Truck Number or Party Name */}
      <div className="relative">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
        <Input
          type="search"
          placeholder="Search truck number or party name"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-11 pr-11"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery("")}
            className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex h-10 w-10 items-center justify-center rounded-md text-muted-foreground hover:text-foreground cursor-pointer"
            aria-label="Clear search"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Minimal Truck Cards */}
      {filteredLoads.length === 0 ? (
        <EmptyState
          icon={<Truck className="h-6 w-6" />}
          title="No matching trucks"
          description={
            searchQuery
              ? "Try another truck number or party name."
              : "Tap Add New Load to record your first truck."
          }
          actionLabel={searchQuery ? undefined : "Add New Load"}
          onAction={searchQuery ? undefined : onNewLoadClick}
        />
      ) : (
        <div className="space-y-3">
          {filteredLoads.map((l) => {
            const isSold = Boolean(l.sale_date);
            const tons = l.tons_received ?? l.tons_bought ?? 0;
            const netProfit =
              isSold && l.profit !== null
                ? l.profit -
                  computeCommissionForDate(tons, l.sale_date || l.load_date, commissionRules)
                : null;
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
                      Pending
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
      )}
    </div>
  );
}
