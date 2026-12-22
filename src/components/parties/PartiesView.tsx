import { useState, useMemo } from "react";
import { Plus, Users, Search, Clock, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { QueryErrorState } from "@/components/common/QueryErrorState";
import { StatusChip } from "@/components/ui/status-chip";
import type { Party, PartyBalance, LoadDetail, Payment } from "@/hooks/use-load-accounts";
import type { PartyType } from "@/lib/calculations";
import { formatINRWhole, formatPartyName } from "@/lib/formatters";
import { PartyStatementModal } from "@/components/parties/PartyStatementModal";
import { AddPartyDialog } from "@/components/parties/AddPartyDialog";

interface PartiesViewProps {
  parties: Party[];
  partyBalances: PartyBalance[];
  loads: LoadDetail[];
  payments?: Payment[] | undefined;
  isLoading: boolean;
  error?: unknown;
  onRetry?: () => void;
  initialFilter?: "all" | "buyer" | "payable" | undefined;
  onAddParty: (party: {
    name: string;
    type: PartyType;
    phone?: string | undefined;
    credit_days?: number | undefined;
  }) => Promise<void>;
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
  onSoftDeleteParty?: ((id: string) => Promise<void>) | undefined;
  onSelectLoad?: ((load: LoadDetail) => void) | undefined;
  onRecordPayment?:
    ((load: LoadDetail, kind?: "purchase" | "freight" | "sale") => void) | undefined;
  onEditPayment?: ((load: LoadDetail, payment: Payment) => void) | undefined;
  onDeletePayment?: ((paymentId: string) => Promise<void>) | undefined;
}

type PartyFilterTab = "all" | "buyer" | "supplier" | "agency";

function getPartyOverdueDays(party: Party, loads: LoadDetail[]): number {
  if (party.type !== "buyer") return 0;
  const todayMs = new Date().setHours(0, 0, 0, 0);
  let maxDays = 0;

  loads.forEach((l) => {
    if (l.buyer_id === party.id && (l.sale_pending ?? 0) > 0 && l.due_date) {
      const dueMs = new Date(l.due_date).setHours(0, 0, 0, 0);
      if (dueMs < todayMs) {
        const diff = Math.floor((todayMs - dueMs) / (1000 * 60 * 60 * 24));
        if (diff > maxDays) maxDays = diff;
      }
    }
  });

  return maxDays;
}

export function PartiesView({
  parties,
  partyBalances,
  loads,
  payments = [],
  isLoading,
  error,
  onRetry,
  initialFilter,
  onAddParty,
  onUpdateParty,
  onSoftDeleteParty,
  onSelectLoad,
  onRecordPayment,
  onEditPayment,
  onDeletePayment,
}: PartiesViewProps) {
  const [selectedType, setSelectedType] = useState<PartyFilterTab>(
    initialFilter === "buyer" ? "buyer" : initialFilter === "payable" ? "supplier" : "all",
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [addPartyOpen, setAddPartyOpen] = useState(false);
  const [statementPartyId, setStatementPartyId] = useState<string | null>(null);

  const statementParty = useMemo(
    () => (statementPartyId ? (parties.find((p) => p.id === statementPartyId) ?? null) : null),
    [parties, statementPartyId],
  );

  const mergedParties = useMemo(() => {
    return parties
      .map((p) => {
        const bal = partyBalances.find((b) => b.party_id === p.id);
        const pendingBalance = bal?.pending_balance ?? 0;
        const overdueDays = getPartyOverdueDays(p, loads);
        return {
          ...p,
          pending_balance: pendingBalance,
          overdueDays,
        };
      })
      .sort((a, b) => b.pending_balance - a.pending_balance);
  }, [parties, partyBalances, loads]);

  const filteredParties = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return mergedParties.filter((p) => {
      if (selectedType !== "all" && p.type !== selectedType) return false;
      if (!q) return true;
      const matchesName = formatPartyName(p.name).toLowerCase().includes(q);
      const matchesPhone = p.phone ? p.phone.toLowerCase().includes(q) : false;
      return matchesName || matchesPhone;
    });
  }, [mergedParties, selectedType, searchQuery]);

  if (isLoading) {
    return (
      <div className="space-y-3 px-4 py-5 pb-28 lg:pb-12 max-w-6xl mx-auto">
        <Skeleton className="h-12 w-full rounded-lg" />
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
    <>
      <div className="space-y-4 px-4 py-5 pb-28 lg:pb-12 max-w-6xl mx-auto w-full">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-xl font-bold text-foreground">Parties ({filteredParties.length})</h1>
          <Button type="button" variant="outline" onClick={() => setAddPartyOpen(true)}>
            <Plus className="h-5 w-5" />
            <span>Add Party</span>
          </Button>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Search party name or phone"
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

        {/* Filter Pills */}
        <div className="flex gap-2 overflow-x-auto pb-1">
          {(
            [
              { id: "all", label: "All" },
              { id: "buyer", label: "Buyers" },
              { id: "supplier", label: "Suppliers" },
              { id: "agency", label: "Transporters" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSelectedType(tab.id)}
              className={`min-h-11 rounded-full border px-4 text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                selectedType === tab.id
                  ? "border-foreground bg-foreground text-card"
                  : "border-border bg-card text-muted-foreground hover:text-foreground"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Party Cards */}
        {filteredParties.length === 0 ? (
          <EmptyState
            icon={<Users className="h-6 w-6" />}
            title="No parties found"
            description="Add a buyer, supplier or transporter to see their account ledger."
            actionLabel="Add Party"
            onAction={() => setAddPartyOpen(true)}
          />
        ) : (
          <div className="space-y-3">
            {filteredParties.map((p) => {
              const isBuyer = p.type === "buyer";
              const roleLabel =
                p.type === "buyer" ? "Buyer" : p.type === "supplier" ? "Supplier" : "Transporter";
              const hasBalance = p.pending_balance > 0.01;

              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setStatementPartyId(p.id)}
                  className="w-full rounded-xl border border-border bg-card p-4 text-left transition-colors hover:bg-secondary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1.5">
                    <p className="text-base font-bold text-foreground truncate">
                      {formatPartyName(p.name)}
                    </p>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-medium text-muted-foreground">{roleLabel}</span>
                      {p.overdueDays > 0 && (
                        <StatusChip tone="amber" icon={<Clock className="h-3.5 w-3.5" />}>
                          Overdue by {p.overdueDays} {p.overdueDays === 1 ? "day" : "days"}
                        </StatusChip>
                      )}
                    </div>
                  </div>

                  <div className="text-right shrink-0 space-y-0.5">
                    <span className="text-sm font-medium text-muted-foreground block whitespace-nowrap">
                      {!hasBalance ? "Settled" : isBuyer ? "You will get" : "You have to give"}
                    </span>
                    <span
                      className={`text-lg font-bold tabular-nums whitespace-nowrap block ${
                        !hasBalance
                          ? "text-muted-foreground"
                          : isBuyer
                            ? "text-positive"
                            : "text-destructive"
                      }`}
                    >
                      {formatINRWhole(p.pending_balance)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      <AddPartyDialog
        open={addPartyOpen}
        onOpenChange={setAddPartyOpen}
        onPartyCreated={onAddParty}
      />

      {statementParty && (
        <PartyStatementModal
          open={Boolean(statementParty)}
          onOpenChange={(isOpen) => {
            if (!isOpen) setStatementPartyId(null);
          }}
          party={statementParty}
          partyName={statementParty.name}
          partyType={statementParty.type}
          partyPhone={statementParty.phone}
          partyCreditDays={statementParty.credit_days}
          loads={loads}
          payments={payments}
          onSelectLoad={onSelectLoad}
          onRecordPayment={onRecordPayment}
          onEditPayment={onEditPayment}
          onDeletePayment={onDeletePayment}
          onUpdateParty={onUpdateParty}
          onDeleteParty={onSoftDeleteParty}
        />
      )}
    </>
  );
}
