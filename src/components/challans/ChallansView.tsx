import { useState, useMemo } from "react";
import {
  FileText,
  Search,
  CheckCircle2,
  Clock,
  Download,
  Plus,
  Truck,
  X,
  RefreshCw,
} from "lucide-react";
import { FullScreenPage } from "@/components/common/FullScreenPage";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { StatusChip } from "@/components/ui/status-chip";
import { EmptyState } from "@/components/ui/empty-state";
import { QueryErrorState } from "@/components/common/QueryErrorState";
import { type EnrichedChallan } from "@/hooks/use-formomatic-challans";
import { generateAaravChallanPdf } from "@/utils/generateChallanPdf";
import { formatDateUI, formatPartyName, formatTons2, formatTruckNo } from "@/lib/formatters";
import type { LoadDetail } from "@/hooks/use-load-accounts";

interface ChallansViewProps {
  challans: EnrichedChallan[];
  isLoading: boolean;
  error: unknown;
  onRefresh: () => void;
  onCreateLoadFromChallan: (challan: EnrichedChallan) => void;
  onSelectLoad?: ((load: LoadDetail) => void) | undefined;
}

export function ChallansView({
  challans,
  isLoading,
  error,
  onRefresh,
  onCreateLoadFromChallan,
  onSelectLoad,
}: ChallansViewProps) {
  const [search, setSearch] = useState("");
  const [selectedChallan, setSelectedChallan] = useState<EnrichedChallan | null>(null);

  const sortedAndFiltered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const compactQ = q.replace(/[^a-z0-9]/g, "");

    const filtered = challans.filter((c) => {
      if (!q) return true;
      const pc = (c.pc_no ?? "").toLowerCase();
      const party = (c.party_name ?? "").toLowerCase();
      const truckFormatted = formatTruckNo(c.truck_no).toLowerCase();
      const truckCompact = (c.truck_no ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
      return (
        pc.includes(q) ||
        party.includes(q) ||
        truckFormatted.includes(q) ||
        (compactQ.length > 0 && truckCompact.includes(compactQ))
      );
    });

    // Show Pending challans first, then Done
    return [...filtered].sort((a, b) => Number(a.isConverted) - Number(b.isConverted));
  }, [challans, search]);

  return (
    <>
      <div className="space-y-4 px-4 py-5 pb-28 lg:pb-12 max-w-6xl mx-auto w-full">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-xl font-bold text-foreground">Challans ({challans.length})</h1>
          <Button
            type="button"
            variant="outline"
            onClick={onRefresh}
            disabled={isLoading}
            className="shrink-0"
          >
            <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </Button>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search challan number, buyer or truck"
            className="pl-11 pr-11"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex h-10 w-10 items-center justify-center rounded-md text-muted-foreground hover:text-foreground cursor-pointer"
              aria-label="Clear search"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        {Boolean(error) && (
          <QueryErrorState error={error} onRetry={onRefresh} title="Could not load challans" />
        )}

        {sortedAndFiltered.length === 0 ? (
          <EmptyState
            icon={<FileText className="h-6 w-6" />}
            title="No challans found"
            description="Delivery challans made for Aarav Traders will show up here automatically."
          />
        ) : (
          <div className="space-y-3">
            {sortedAndFiltered.map((c) => {
              const qtyNum = parseFloat(c.quantity ?? "0") || 0;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedChallan(c)}
                  className="w-full rounded-xl border border-border bg-card p-4 text-left transition-colors hover:bg-secondary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-base font-bold text-foreground whitespace-nowrap">
                      {c.pc_no || "AT/--"}
                    </span>
                    {c.isConverted ? (
                      <StatusChip tone="positive" icon={<CheckCircle2 className="h-4 w-4" />}>
                        Done
                      </StatusChip>
                    ) : (
                      <StatusChip tone="amber" icon={<Clock className="h-4 w-4" />}>
                        Pending
                      </StatusChip>
                    )}
                  </div>

                  <p className="text-base font-semibold text-foreground truncate">
                    {formatPartyName(c.party_name) || "Customer"}
                  </p>

                  <div className="flex items-center justify-between gap-3 text-sm text-muted-foreground flex-wrap">
                    <span className="font-medium text-foreground whitespace-nowrap">
                      {formatTruckNo(c.truck_no)}
                    </span>
                    <div className="flex items-center gap-3 whitespace-nowrap">
                      <span className="font-semibold text-foreground tabular-nums">
                        {formatTons2(qtyNum)}
                      </span>
                      <span>{formatDateUI(c.date)}</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Tap card -> Full-screen Challan Detail Page */}
      {selectedChallan && (
        <FullScreenPage
          open={Boolean(selectedChallan)}
          onClose={() => setSelectedChallan(null)}
          title={`Challan ${selectedChallan.pc_no || ""}`}
          subtitle={formatPartyName(selectedChallan.party_name) || "Buyer"}
          maxWidthClass="max-w-xl"
        >
          <div className="rounded-xl border border-border bg-card p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-semibold text-muted-foreground">Status</span>
              {selectedChallan.isConverted ? (
                <StatusChip tone="positive" icon={<CheckCircle2 className="h-4 w-4" />}>
                  Done
                </StatusChip>
              ) : (
                <StatusChip tone="amber" icon={<Clock className="h-4 w-4" />}>
                  Pending
                </StatusChip>
              )}
            </div>

            <div className="space-y-2.5 pt-2 border-t border-border text-base">
              <div className="flex justify-between gap-3">
                <span className="text-muted-foreground">Challan No</span>
                <span className="font-bold whitespace-nowrap">{selectedChallan.pc_no}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-muted-foreground">Date</span>
                <span className="font-semibold whitespace-nowrap">
                  {formatDateUI(selectedChallan.date)}
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-muted-foreground">Buyer</span>
                <span className="font-semibold text-right">
                  {formatPartyName(selectedChallan.party_name) || "-"}
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-muted-foreground">Truck</span>
                <span className="font-bold whitespace-nowrap">
                  {formatTruckNo(selectedChallan.truck_no)}
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-muted-foreground">Weight</span>
                <span className="font-bold tabular-nums whitespace-nowrap">
                  {formatTons2(parseFloat(selectedChallan.quantity ?? "0") || 0)}
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            {!selectedChallan.isConverted ? (
              <Button
                type="button"
                variant="primary"
                onClick={() => {
                  const target = selectedChallan;
                  setSelectedChallan(null);
                  onCreateLoadFromChallan(target);
                }}
                className="w-full"
              >
                <Plus className="h-5 w-5" />
                <span>Add Truck Entry</span>
              </Button>
            ) : (
              selectedChallan.matchedLoad &&
              onSelectLoad && (
                <Button
                  type="button"
                  variant="primary"
                  onClick={() => {
                    const matched = selectedChallan.matchedLoad!;
                    setSelectedChallan(null);
                    onSelectLoad(matched);
                  }}
                  className="w-full"
                >
                  <Truck className="h-5 w-5" />
                  <span>Open Linked Truck</span>
                </Button>
              )
            )}

            <Button
              type="button"
              variant="outline"
              onClick={() => generateAaravChallanPdf(selectedChallan)}
              className="w-full"
            >
              <Download className="h-5 w-5" />
              <span>Download Challan PDF</span>
            </Button>
          </div>
        </FullScreenPage>
      )}
    </>
  );
}
