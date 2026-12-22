import { useState, useEffect, useMemo } from "react";
import { ArrowLeft, AlertCircle, Plus, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { QueryErrorState } from "@/components/common/QueryErrorState";
import { AddPartyDialog } from "@/components/parties/AddPartyDialog";
import type { Party, Settings } from "@/hooks/use-load-accounts";
import { computeLoadFigures, type Material } from "@/lib/calculations";
import {
  computeCommissionForDate,
  getSardarjiRateForDate,
  useCommissionRules,
} from "@/lib/sardarji-commission";
import {
  formatDateUI,
  formatINR2,
  formatINRWhole,
  formatPartyName,
  formatTons2,
  formatTruckNo,
} from "@/lib/formatters";
import {
  getInitialDraft,
  saveLoadDraft,
  loadSavedDraft,
  clearLoadDraft,
  type NewLoadDraft,
} from "@/lib/draft-storage";
import type { TablesInsert } from "@/integrations/supabase/types";

interface NewLoadWizardProps {
  parties: Party[];
  settings?: Settings | undefined;
  settingsError?: unknown;
  initialDraft?: Partial<NewLoadDraft> | undefined;
  onClose: () => void;
  onSubmit: (load: TablesInsert<"loads">) => Promise<void>;
  onAddParty: (party: {
    name: string;
    type: "supplier" | "agency" | "buyer";
    phone?: string | undefined;
    credit_days?: number | undefined;
  }) => Promise<Party>;
}

const STEP_LABELS = ["1. Purchase", "2. Transport", "3. Sale", "4. Check & Save"] as const;

export function NewLoadWizard({
  parties,
  settings,
  settingsError,
  initialDraft,
  onClose,
  onSubmit,
  onAddParty,
}: NewLoadWizardProps) {
  const [draft, setDraft] = useState<NewLoadDraft>(() => {
    if (initialDraft) {
      return {
        ...getInitialDraft(),
        ...initialDraft,
      };
    }
    const saved = loadSavedDraft() ?? getInitialDraft();
    const clampedStep = Math.min(Math.max(saved.step || 1, 1), 4);
    return { ...saved, step: clampedStep };
  });

  const [addPartyOpen, setAddPartyOpen] = useState(false);
  const [addPartyType, setAddPartyType] = useState<"supplier" | "agency" | "buyer">("supplier");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [stepError, setStepError] = useState<string | null>(null);
  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false);
  const commissionRules = useCommissionRules();

  const gstRates = useMemo(
    () => ({
      gst_rate_coal: settings ? settings.gst_rate_coal : 0,
      gst_rate_briquette: settings ? settings.gst_rate_briquette : 0,
    }),
    [settings],
  );

  const suppliers = useMemo(() => parties.filter((p) => p.type === "supplier"), [parties]);
  const agencies = useMemo(() => parties.filter((p) => p.type === "agency"), [parties]);
  const buyers = useMemo(() => parties.filter((p) => p.type === "buyer"), [parties]);

  useEffect(() => {
    saveLoadDraft(draft);
  }, [draft]);

  // Auto-match buyer from challan if buyer_name is provided
  useEffect(() => {
    if (draft.buyer_name && !draft.buyer_id && buyers.length > 0) {
      const match = buyers.find(
        (b) => b.name.trim().toLowerCase() === draft.buyer_name?.trim().toLowerCase(),
      );
      if (match) {
        setDraft((p) => ({
          ...p,
          buyer_id: match.id,
          credit_days: match.credit_days ? String(match.credit_days) : p.credit_days,
        }));
      }
    }
  }, [draft.buyer_name, draft.buyer_id, buyers]);

  const handleTonsBoughtChange = (val: string) => {
    setDraft((prev) => ({
      ...prev,
      tons_bought: val,
      tons_loaded:
        prev.tons_loaded === "" || prev.tons_loaded === prev.tons_bought ? val : prev.tons_loaded,
      tons_received:
        prev.has_sale && (prev.tons_received === "" || prev.tons_received === prev.tons_bought)
          ? val
          : prev.tons_received,
    }));
  };

  const handleBuyerChange = (buyerId: string) => {
    const buyer = buyers.find((b) => b.id === buyerId);
    setDraft((prev) => ({
      ...prev,
      buyer_id: buyerId,
      credit_days: buyer?.credit_days
        ? String(buyer.credit_days)
        : String(settings?.default_credit_days ?? 30),
    }));
  };

  const liveCalc = useMemo(() => {
    const tonsBought = parseFloat(draft.tons_bought) || 0;
    const buyRate = parseFloat(draft.buy_rate) || 0;
    const tonsLoaded = parseFloat(draft.tons_loaded) || tonsBought;
    const freightRate = parseFloat(draft.freight_rate) || 0;

    let tonsReceived: number | null = null;
    let saleRate: number | null = null;

    if (draft.has_sale) {
      const parsedR = parseFloat(draft.tons_received);
      tonsReceived = isNaN(parsedR) ? null : parsedR;
      const parsedS = parseFloat(draft.sale_rate);
      saleRate = isNaN(parsedS) ? null : parsedS;
    }

    const base = computeLoadFigures(
      {
        material: draft.material,
        tons_bought: tonsBought,
        buy_rate: buyRate,
        tons_loaded: tonsLoaded,
        freight_rate: freightRate,
        tons_received: tonsReceived,
        sale_rate: saleRate,
      },
      gstRates,
    );

    const effectiveDate = draft.sale_date || draft.load_date;
    const rate = getSardarjiRateForDate(effectiveDate, commissionRules);
    const comm =
      base.profit !== null && tonsReceived !== null
        ? computeCommissionForDate(tonsReceived, effectiveDate, commissionRules)
        : 0;
    const incGstGrossProfit =
      base.sale_total !== null
        ? Math.round((base.sale_total - base.purchase_total - base.freight_amount) * 100) / 100
        : null;
    const netProfit =
      incGstGrossProfit !== null ? Math.round((incGstGrossProfit - comm) * 100) / 100 : null;

    return {
      ...base,
      sardarji_rate: rate,
      sardarji_commission: comm,
      net_profit: netProfit,
    };
  }, [draft, gstRates, commissionRules]);

  const validateStep = (stepNum: number): string | null => {
    if (!settings || settingsError) {
      return "Tax rates could not load. Please try again.";
    }
    if (stepNum === 1) {
      if (!draft.load_date) return "Please select the load date.";
      if (!draft.supplier_id) return "Please choose a supplier.";
      const tb = parseFloat(draft.tons_bought);
      if (isNaN(tb) || tb <= 0) return "Please enter weight bought in tons.";
      const br = parseFloat(draft.buy_rate);
      if (isNaN(br) || br <= 0) return "Please enter the buy rate per ton.";
      return null;
    }
    if (stepNum === 2) {
      if (!draft.truck_number.trim()) return "Please enter the truck number.";
      if (!draft.agency_id) return "Please choose a transporter.";
      const tl = parseFloat(draft.tons_loaded);
      if (isNaN(tl) || tl <= 0) return "Please enter loaded weight in tons.";
      const fr = parseFloat(draft.freight_rate);
      if (isNaN(fr) || fr < 0) return "Please enter the freight rate (0 or more).";
      return null;
    }
    if (stepNum === 3 && draft.has_sale) {
      if (!draft.buyer_id) return "Please choose a buyer.";
      if (!draft.sale_date) return "Please select the sale date.";
      const tr = parseFloat(draft.tons_received);
      if (isNaN(tr) || tr <= 0) return "Please enter weight received in tons.";
      const sr = parseFloat(draft.sale_rate);
      if (isNaN(sr) || sr <= 0) return "Please enter the sale rate per ton.";
      return null;
    }
    return null;
  };

  const handleNext = () => {
    const err = validateStep(draft.step);
    if (err) {
      setStepError(err);
      return;
    }
    setStepError(null);
    if (draft.step < 4) {
      setDraft((p) => ({ ...p, step: p.step + 1 }));
    }
  };

  const handleBack = () => {
    setStepError(null);
    if (draft.step > 1) {
      setDraft((p) => ({ ...p, step: p.step - 1 }));
      return;
    }
    const hasEnteredData =
      Boolean(draft.supplier_id) ||
      Boolean(draft.truck_number.trim()) ||
      Boolean(draft.tons_bought) ||
      Boolean(draft.buy_rate);
    if (hasEnteredData) {
      setConfirmDiscardOpen(true);
    } else {
      clearLoadDraft();
      onClose();
    }
  };

  const handleSave = async () => {
    const err1 = validateStep(1);
    const err2 = validateStep(2);
    const err3 = validateStep(3);
    const firstErr = err1 ?? err2 ?? err3;
    if (firstErr) {
      setStepError(firstErr);
      return;
    }

    try {
      setIsSubmitting(true);
      setStepError(null);
      const newLoad: TablesInsert<"loads"> = {
        load_date: draft.load_date,
        material: draft.material,
        supplier_id: draft.supplier_id,
        tons_bought: parseFloat(draft.tons_bought),
        buy_rate: parseFloat(draft.buy_rate),
        agency_id: draft.agency_id,
        truck_number: draft.truck_number.trim().toUpperCase(),
        tons_loaded: parseFloat(draft.tons_loaded),
        freight_rate: parseFloat(draft.freight_rate),
        buyer_id: draft.has_sale && draft.buyer_id ? draft.buyer_id : null,
        sale_date: draft.has_sale && draft.sale_date ? draft.sale_date : null,
        tons_received:
          draft.has_sale && draft.tons_received ? parseFloat(draft.tons_received) : null,
        sale_rate: draft.has_sale && draft.sale_rate ? parseFloat(draft.sale_rate) : null,
        credit_days: draft.has_sale && draft.credit_days ? parseInt(draft.credit_days, 10) : null,
      };

      await onSubmit(newLoad);
      clearLoadDraft();
      onClose();
    } catch (err: unknown) {
      setStepError(err instanceof Error ? err.message : "Could not save truck entry.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenAddParty = (type: "supplier" | "agency" | "buyer") => {
    setAddPartyType(type);
    setAddPartyOpen(true);
  };

  const handleCreatedParty = async (partyData: {
    name: string;
    type: "supplier" | "agency" | "buyer";
    phone?: string | undefined;
    credit_days?: number | undefined;
  }) => {
    const created = await onAddParty(partyData);
    if (partyData.type === "supplier") {
      setDraft((p) => ({ ...p, supplier_id: created.id }));
    } else if (partyData.type === "agency") {
      setDraft((p) => ({ ...p, agency_id: created.id }));
    } else if (partyData.type === "buyer") {
      setDraft((p) => ({
        ...p,
        buyer_id: created.id,
        credit_days: created.credit_days ? String(created.credit_days) : p.credit_days,
      }));
    }
  };

  const supplierName = formatPartyName(
    suppliers.find((s) => s.id === draft.supplier_id)?.name ?? "",
  );
  const agencyName = formatPartyName(agencies.find((a) => a.id === draft.agency_id)?.name ?? "");
  const buyerName = formatPartyName(buyers.find((b) => b.id === draft.buyer_id)?.name ?? "");

  const tbNum = parseFloat(draft.tons_bought) || 0;
  const trNum = parseFloat(draft.tons_received) || 0;
  const weightDiffKg =
    draft.has_sale && tbNum > 0 && trNum > 0 ? Math.round((tbNum - trNum) * 1000) : 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex flex-col bg-background text-foreground"
    >
      {/* Top Bar with Back Arrow */}
      <header className="shrink-0 border-b border-border bg-card safe-top">
        <div className="mx-auto flex min-h-16 max-w-2xl items-center justify-between gap-3 px-4 py-2">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={handleBack}
              aria-label="Back"
              className="inline-flex h-12 min-w-12 items-center justify-center gap-1.5 rounded-lg border border-border bg-card px-3 text-base font-semibold text-foreground hover:bg-secondary cursor-pointer shrink-0"
            >
              <ArrowLeft className="h-5 w-5" />
              <span className="hidden sm:inline">Back</span>
            </button>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-bold truncate">Add New Load</h1>
              <p className="text-sm text-muted-foreground truncate">
                Step {draft.step} of 4 · {STEP_LABELS[draft.step - 1]}
              </p>
            </div>
          </div>

          <Button
            type="button"
            variant="link"
            onClick={() => setConfirmDiscardOpen(true)}
            className="text-muted-foreground"
          >
            Cancel
          </Button>
        </div>

        {/* 4-Step Tabs */}
        <div className="mx-auto max-w-2xl px-4 pb-3">
          <div className="grid grid-cols-4 gap-1.5">
            {STEP_LABELS.map((label, i) => {
              const stepNum = i + 1;
              const isActive = draft.step === stepNum;
              const isPast = draft.step > stepNum;
              return (
                <button
                  key={label}
                  type="button"
                  disabled={!isPast && !isActive}
                  onClick={() => {
                    if (isPast) {
                      setStepError(null);
                      setDraft((p) => ({ ...p, step: stepNum }));
                    }
                  }}
                  className={`rounded-lg py-2 px-1.5 text-center text-sm font-semibold transition-colors ${
                    isActive
                      ? "bg-primary text-primary-foreground"
                      : isPast
                        ? "bg-secondary text-foreground cursor-pointer"
                        : "bg-secondary/60 text-muted-foreground opacity-70"
                  }`}
                >
                  <span className="block truncate">{label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Body */}
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-2xl px-4 py-5 space-y-5 pb-32">
          {draft.challan_no && (
            <div className="rounded-xl border border-border bg-card p-4 flex items-center gap-3">
              <FileText className="h-5 w-5 text-primary shrink-0" />
              <div className="text-sm">
                <p className="font-bold text-foreground">From Challan {draft.challan_no}</p>
                {draft.buyer_name && (
                  <p className="text-muted-foreground">
                    Buyer: {formatPartyName(draft.buyer_name)}
                  </p>
                )}
              </div>
            </div>
          )}

          {Boolean(settingsError) && (
            <QueryErrorState
              error={settingsError}
              title="Cannot load tax rates"
              onRetry={() => window.location.reload()}
            />
          )}

          {stepError && (
            <div
              role="alert"
              className="rounded-xl border border-destructive/30 bg-destructive-subtle p-4 flex items-start gap-2.5 text-base text-destructive"
            >
              <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
              <span>{stepError}</span>
            </div>
          )}

          {/* STEP 1: PURCHASE */}
          {draft.step === 1 && (
            <div className="rounded-xl border border-border bg-card p-5 space-y-4">
              <h2 className="text-lg font-bold text-foreground">1. Purchase Details</h2>

              <div className="space-y-1.5">
                <Label className="text-sm font-semibold">Material</Label>
                <div className="grid grid-cols-2 gap-2">
                  {(["coal", "briquette"] as Material[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setDraft((p) => ({ ...p, material: m }))}
                      className={`h-12 rounded-lg border text-base font-semibold cursor-pointer ${
                        draft.material === m
                          ? "border-foreground bg-secondary text-foreground"
                          : "border-border bg-card text-muted-foreground"
                      }`}
                    >
                      {m === "coal" ? "Coal" : "Biomass Briquette"}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="wiz-load-date" className="text-sm font-semibold">
                  Load Date
                </Label>
                <Input
                  id="wiz-load-date"
                  type="date"
                  value={draft.load_date}
                  onChange={(e) => setDraft((p) => ({ ...p, load_date: e.target.value }))}
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="wiz-supplier" className="text-sm font-semibold">
                    Supplier
                  </Label>
                  <button
                    type="button"
                    onClick={() => handleOpenAddParty("supplier")}
                    className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline cursor-pointer"
                  >
                    <Plus className="h-4 w-4" /> Add Supplier
                  </button>
                </div>
                <select
                  id="wiz-supplier"
                  value={draft.supplier_id}
                  onChange={(e) => {
                    setStepError(null);
                    setDraft((p) => ({ ...p, supplier_id: e.target.value }));
                  }}
                  className="flex h-12 min-h-12 w-full rounded-lg border border-input bg-card px-3.5 py-2 text-base text-foreground"
                >
                  <option value="">Select Supplier</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {formatPartyName(s.name)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="wiz-tons-bought" className="text-sm font-semibold">
                    Weight Bought (Tons)
                  </Label>
                  <Input
                    id="wiz-tons-bought"
                    type="number"
                    inputMode="decimal"
                    step="0.001"
                    placeholder="0.00"
                    value={draft.tons_bought}
                    onChange={(e) => {
                      setStepError(null);
                      handleTonsBoughtChange(e.target.value);
                    }}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="wiz-buy-rate" className="text-sm font-semibold">
                    Buy Rate (₹ per ton)
                  </Label>
                  <Input
                    id="wiz-buy-rate"
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    placeholder="0"
                    value={draft.buy_rate}
                    onChange={(e) => {
                      setStepError(null);
                      setDraft((p) => ({ ...p, buy_rate: e.target.value }));
                    }}
                  />
                </div>
              </div>

              <div className="rounded-lg bg-secondary p-4 space-y-1.5 text-base">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Base Amount</span>
                  <span className="font-semibold tabular-nums whitespace-nowrap">
                    {formatINR2(liveCalc.purchase_amount)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">GST ({liveCalc.gst_rate}%)</span>
                  <span className="font-semibold tabular-nums whitespace-nowrap">
                    {formatINR2(liveCalc.purchase_gst)}
                  </span>
                </div>
                {liveCalc.purchase_tcs > 0 && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">TCS ({liveCalc.tcs_rate}%)</span>
                    <span className="font-semibold tabular-nums whitespace-nowrap">
                      {formatINR2(liveCalc.purchase_tcs)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between pt-2 border-t border-border font-bold">
                  <span>Supplier Bill Total</span>
                  <span className="tabular-nums whitespace-nowrap">
                    {formatINR2(liveCalc.purchase_total)}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: TRANSPORT */}
          {draft.step === 2 && (
            <div className="rounded-xl border border-border bg-card p-5 space-y-4">
              <h2 className="text-lg font-bold text-foreground">2. Transport Details</h2>

              <div className="space-y-1.5">
                <Label htmlFor="wiz-truck" className="text-sm font-semibold">
                  Truck Number
                </Label>
                <Input
                  id="wiz-truck"
                  placeholder="e.g. MH 05 GA 4949"
                  value={draft.truck_number}
                  onChange={(e) => {
                    setStepError(null);
                    setDraft((p) => ({ ...p, truck_number: e.target.value.toUpperCase() }));
                  }}
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="wiz-agency" className="text-sm font-semibold">
                    Transporter
                  </Label>
                  <button
                    type="button"
                    onClick={() => handleOpenAddParty("agency")}
                    className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline cursor-pointer"
                  >
                    <Plus className="h-4 w-4" /> Add Transporter
                  </button>
                </div>
                <select
                  id="wiz-agency"
                  value={draft.agency_id}
                  onChange={(e) => {
                    setStepError(null);
                    setDraft((p) => ({ ...p, agency_id: e.target.value }));
                  }}
                  className="flex h-12 min-h-12 w-full rounded-lg border border-input bg-card px-3.5 py-2 text-base text-foreground"
                >
                  <option value="">Select Transporter</option>
                  {agencies.map((a) => (
                    <option key={a.id} value={a.id}>
                      {formatPartyName(a.name)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="wiz-tons-loaded" className="text-sm font-semibold">
                    Weight Loaded (Tons)
                  </Label>
                  <Input
                    id="wiz-tons-loaded"
                    type="number"
                    inputMode="decimal"
                    step="0.001"
                    placeholder="0.00"
                    value={draft.tons_loaded}
                    onChange={(e) => {
                      setStepError(null);
                      setDraft((p) => ({ ...p, tons_loaded: e.target.value }));
                    }}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="wiz-freight-rate" className="text-sm font-semibold">
                    Freight Rate (₹ per ton)
                  </Label>
                  <Input
                    id="wiz-freight-rate"
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    placeholder="0"
                    value={draft.freight_rate}
                    onChange={(e) => {
                      setStepError(null);
                      setDraft((p) => ({ ...p, freight_rate: e.target.value }));
                    }}
                  />
                </div>
              </div>

              <div className="rounded-lg bg-secondary p-4 flex justify-between text-base font-bold">
                <span>Total Transport Bill</span>
                <span className="tabular-nums whitespace-nowrap">
                  {formatINR2(liveCalc.freight_amount)}
                </span>
              </div>
            </div>
          )}

          {/* STEP 3: SALE */}
          {draft.step === 3 && (
            <div className="rounded-xl border border-border bg-card p-5 space-y-4">
              <h2 className="text-lg font-bold text-foreground">3. Sale Details</h2>

              <div className="space-y-1.5">
                <Label className="text-sm font-semibold">Is this truck sold?</Label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setDraft((p) => ({
                        ...p,
                        has_sale: true,
                        tons_received: p.tons_received || p.tons_bought,
                      }))
                    }
                    className={`h-12 rounded-lg border text-base font-semibold cursor-pointer ${
                      draft.has_sale
                        ? "border-foreground bg-secondary text-foreground"
                        : "border-border bg-card text-muted-foreground"
                    }`}
                  >
                    Yes, Sold
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setStepError(null);
                      setDraft((p) => ({ ...p, has_sale: false }));
                    }}
                    className={`h-12 rounded-lg border text-base font-semibold cursor-pointer ${
                      !draft.has_sale
                        ? "border-foreground bg-secondary text-foreground"
                        : "border-border bg-card text-muted-foreground"
                    }`}
                  >
                    Not Sold Yet
                  </button>
                </div>
              </div>

              {draft.has_sale ? (
                <>
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <Label htmlFor="wiz-buyer" className="text-sm font-semibold">
                        Buyer
                      </Label>
                      <button
                        type="button"
                        onClick={() => handleOpenAddParty("buyer")}
                        className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline cursor-pointer"
                      >
                        <Plus className="h-4 w-4" /> Add Buyer
                      </button>
                    </div>
                    <select
                      id="wiz-buyer"
                      value={draft.buyer_id}
                      onChange={(e) => {
                        setStepError(null);
                        handleBuyerChange(e.target.value);
                      }}
                      className="flex h-12 min-h-12 w-full rounded-lg border border-input bg-card px-3.5 py-2 text-base text-foreground"
                    >
                      <option value="">Select Buyer</option>
                      {buyers.map((b) => (
                        <option key={b.id} value={b.id}>
                          {formatPartyName(b.name)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="wiz-sale-date" className="text-sm font-semibold">
                        Sale Date
                      </Label>
                      <Input
                        id="wiz-sale-date"
                        type="date"
                        value={draft.sale_date}
                        onChange={(e) => setDraft((p) => ({ ...p, sale_date: e.target.value }))}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="wiz-credit-days" className="text-sm font-semibold">
                        Credit Days
                      </Label>
                      <Input
                        id="wiz-credit-days"
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={365}
                        value={draft.credit_days}
                        onChange={(e) => setDraft((p) => ({ ...p, credit_days: e.target.value }))}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="wiz-tons-recv" className="text-sm font-semibold">
                        Weight Received (Tons)
                      </Label>
                      <Input
                        id="wiz-tons-recv"
                        type="number"
                        inputMode="decimal"
                        step="0.001"
                        placeholder="0.00"
                        value={draft.tons_received}
                        onChange={(e) => {
                          setStepError(null);
                          setDraft((p) => ({ ...p, tons_received: e.target.value }));
                        }}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="wiz-sale-rate" className="text-sm font-semibold">
                        Sale Rate (₹ per ton)
                      </Label>
                      <Input
                        id="wiz-sale-rate"
                        type="number"
                        inputMode="decimal"
                        step="0.01"
                        placeholder="0"
                        value={draft.sale_rate}
                        onChange={(e) => {
                          setStepError(null);
                          setDraft((p) => ({ ...p, sale_rate: e.target.value }));
                        }}
                      />
                    </div>
                  </div>

                  <div className="rounded-lg bg-secondary p-4 space-y-1.5 text-base">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Customer Bill Total</span>
                      <span className="font-bold tabular-nums whitespace-nowrap">
                        {formatINR2(liveCalc.sale_total)}
                      </span>
                    </div>
                    {liveCalc.net_profit !== null && (
                      <div className="flex justify-between font-bold pt-2 border-t border-border">
                        <span>Estimated Profit (Inc GST)</span>
                        <span
                          className={`tabular-nums whitespace-nowrap ${
                            liveCalc.net_profit >= 0 ? "text-positive" : "text-destructive"
                          }`}
                        >
                          {liveCalc.net_profit >= 0
                            ? `+${formatINRWhole(liveCalc.net_profit)}`
                            : formatINRWhole(liveCalc.net_profit)}
                        </span>
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <p className="text-base text-muted-foreground py-2">
                  This truck will be saved as unsold stock. You can add sale details later from
                  Trucks.
                </p>
              )}
            </div>
          )}

          {/* STEP 4: CHECK AND SAVE */}
          {draft.step === 4 && (
            <div className="rounded-xl border border-border bg-card p-5 space-y-4">
              <h2 className="text-lg font-bold text-foreground">4. Check and Save</h2>

              <div className="space-y-3 text-base">
                <div className="flex justify-between gap-3">
                  <span className="text-muted-foreground">Truck Number</span>
                  <span className="font-bold whitespace-nowrap">
                    {formatTruckNo(draft.truck_number)}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-muted-foreground">Material & Date</span>
                  <span className="font-semibold whitespace-nowrap">
                    {draft.material === "coal" ? "Coal" : "Briquette"} ·{" "}
                    {formatDateUI(draft.load_date)}
                  </span>
                </div>
                <div className="flex justify-between gap-3 pt-2 border-t border-border">
                  <span className="text-muted-foreground">Supplier ({supplierName})</span>
                  <span className="font-bold text-destructive tabular-nums whitespace-nowrap">
                    {formatINR2(liveCalc.purchase_total)}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-muted-foreground">Transport ({agencyName})</span>
                  <span className="font-bold text-destructive tabular-nums whitespace-nowrap">
                    {formatINR2(liveCalc.freight_amount)}
                  </span>
                </div>

                {draft.has_sale ? (
                  <>
                    <div className="flex justify-between gap-3 pt-2 border-t border-border">
                      <span className="text-muted-foreground">Buyer ({buyerName})</span>
                      <span className="font-bold text-positive tabular-nums whitespace-nowrap">
                        {formatINR2(liveCalc.sale_total)}
                      </span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span className="text-muted-foreground">Sold Weight</span>
                      <span className="font-semibold tabular-nums whitespace-nowrap">
                        {formatTons2(trNum)}
                      </span>
                    </div>
                    {weightDiffKg !== 0 && (
                      <div className="flex justify-between gap-3 text-warning font-semibold">
                        <span>Weight Difference</span>
                        <span className="tabular-nums whitespace-nowrap">
                          {weightDiffKg > 0
                            ? `-${weightDiffKg} kg`
                            : `+${Math.abs(weightDiffKg)} kg`}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between gap-3">
                      <span className="text-muted-foreground">
                        Sardarji Commission (₹{liveCalc.sardarji_rate}/t)
                      </span>
                      <span className="font-semibold tabular-nums whitespace-nowrap">
                        -{formatINR2(liveCalc.sardarji_commission)}
                      </span>
                    </div>
                    <div className="flex justify-between items-baseline gap-3 pt-3 border-t border-border">
                      <span className="text-lg font-bold">Final Profit (Inc GST)</span>
                      <span
                        className={`text-[28px] font-bold tabular-nums whitespace-nowrap ${
                          (liveCalc.net_profit ?? 0) >= 0 ? "text-positive" : "text-destructive"
                        }`}
                      >
                        {(liveCalc.net_profit ?? 0) >= 0
                          ? `+${formatINRWhole(liveCalc.net_profit ?? 0)}`
                          : formatINRWhole(liveCalc.net_profit ?? 0)}
                      </span>
                    </div>
                  </>
                ) : (
                  <div className="flex justify-between gap-3 pt-2 border-t border-border text-warning font-semibold">
                    <span>Sale Status</span>
                    <span>Pending Sale (In Stock)</span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Sticky Navigation / Action */}
      <footer className="shrink-0 border-t border-border bg-card safe-bottom">
        <div className="mx-auto max-w-2xl px-4 py-3 flex items-center gap-3">
          {draft.step > 1 && (
            <Button type="button" variant="outline" onClick={handleBack} className="flex-1">
              Back
            </Button>
          )}

          {draft.step < 4 ? (
            <Button type="button" variant="primary" onClick={handleNext} className="flex-1">
              Next
            </Button>
          ) : (
            <Button
              type="button"
              variant="primary"
              loading={isSubmitting}
              onClick={handleSave}
              className="flex-1"
            >
              {isSubmitting ? "Saving..." : "Save Load"}
            </Button>
          )}
        </div>
      </footer>

      <AddPartyDialog
        open={addPartyOpen}
        onOpenChange={setAddPartyOpen}
        defaultType={addPartyType}
        lockType
        onPartyCreated={handleCreatedParty}
      />

      <ConfirmDialog
        open={confirmDiscardOpen}
        onOpenChange={setConfirmDiscardOpen}
        title="Leave without saving?"
        description="Your entered details will be cleared if you leave."
        confirmLabel="Leave"
        cancelLabel="Stay"
        variant="danger"
        onConfirm={() => {
          clearLoadDraft();
          setConfirmDiscardOpen(false);
          onClose();
        }}
      />
    </div>
  );
}
