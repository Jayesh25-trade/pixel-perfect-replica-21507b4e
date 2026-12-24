import { useState, useEffect, useMemo } from "react";
import { ArrowLeft, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import type { LoadDetail, Party, Payment, Settings } from "@/hooks/use-load-accounts";
import type { TablesInsert } from "@/integrations/supabase/types";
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

interface EditLoadModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  load: LoadDetail | null;
  parties: Party[];
  payments?: Payment[] | undefined;
  settings?: Settings | undefined;
  onUpdateLoad: (id: string, updates: Partial<TablesInsert<"loads">>) => Promise<void>;
  onSoftDelete?: ((id: string) => Promise<void>) | undefined;
}

const STEP_LABELS = ["1. Purchase", "2. Transport", "3. Sale", "4. Check & Save"] as const;

export function EditLoadModal({
  open,
  onOpenChange,
  load,
  parties,
  payments = [],
  settings,
  onUpdateLoad,
  onSoftDelete,
}: EditLoadModalProps) {
  const [step, setStep] = useState(1);
  const [loadDate, setLoadDate] = useState("");
  const [material, setMaterial] = useState<"coal" | "briquette">("coal");
  const [supplierId, setSupplierId] = useState("");
  const [tonsBought, setTonsBought] = useState("");
  const [buyRate, setBuyRate] = useState("");

  const [agencyId, setAgencyId] = useState("");
  const [truckNumber, setTruckNumber] = useState("");
  const [tonsLoaded, setTonsLoaded] = useState("");
  const [freightRate, setFreightRate] = useState("");

  const [isSold, setIsSold] = useState(false);
  const [buyerId, setBuyerId] = useState("");
  const [saleDate, setSaleDate] = useState("");
  const [tonsReceived, setTonsReceived] = useState("");
  const [saleRate, setSaleRate] = useState("");
  const [creditDays, setCreditDays] = useState("30");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const commissionRules = useCommissionRules();

  const suppliers = useMemo(() => parties.filter((p) => p.type === "supplier"), [parties]);
  const agencies = useMemo(() => parties.filter((p) => p.type === "agency"), [parties]);
  const buyers = useMemo(() => parties.filter((p) => p.type === "buyer"), [parties]);

  useEffect(() => {
    if (load && open) {
      setStep(1);
      setLoadDate(load.load_date || "");
      setMaterial(load.material || "coal");
      setSupplierId(load.supplier_id || "");
      setTonsBought(load.tons_bought?.toString() || "");
      setBuyRate(load.buy_rate?.toString() || "");

      setAgencyId(load.agency_id || "");
      setTruckNumber(load.truck_number || "");
      setTonsLoaded(load.tons_loaded?.toString() || "");
      setFreightRate(load.freight_rate?.toString() || "");

      const sold = Boolean(load.sale_date);
      setIsSold(sold);
      setBuyerId(load.buyer_id || "");
      setSaleDate(load.sale_date || new Date().toISOString().split("T")[0]!);
      setTonsReceived(load.tons_received?.toString() || load.tons_bought?.toString() || "");
      setSaleRate(load.sale_rate?.toString() || "");
      setCreditDays(load.credit_days?.toString() || "30");
      setErrorMsg(null);
    }
  }, [load, open]);

  const preview = useMemo(() => {
    const tb = parseFloat(tonsBought) || 0;
    const br = parseFloat(buyRate) || 0;
    const tl = parseFloat(tonsLoaded) || 0;
    const fr = parseFloat(freightRate) || 0;
    const tr = parseFloat(tonsReceived) || 0;
    const sr = parseFloat(saleRate) || 0;

    const gstRate =
      material === "coal"
        ? (settings?.gst_rate_coal ?? (load?.material === "coal" ? load.gst_rate : 18))
        : (settings?.gst_rate_briquette ?? (load?.material === "briquette" ? load.gst_rate : 5));
    const tcsRate =
      material === "coal"
        ? (settings?.tcs_rate_purchase ?? (load?.material === "coal" ? load.tcs_rate : 2))
        : 0;

    const purchaseAmount = Math.round(tb * br * 100) / 100;
    const purchaseGst = Math.round(purchaseAmount * (gstRate / 100) * 100) / 100;
    const purchaseTcs =
      material === "coal"
        ? Math.round((purchaseAmount + purchaseGst) * (tcsRate / 100) * 100) / 100
        : 0;
    const purchaseTotal = Math.round((purchaseAmount + purchaseGst + purchaseTcs) * 100) / 100;
    const freightTotal = Math.round(tl * fr * 100) / 100;

    let saleAmount = 0;
    let saleGst = 0;
    let saleTotal = 0;
    let profit = 0;
    let sardarjiRate = getSardarjiRateForDate(saleDate || loadDate, commissionRules);
    let sardarjiComm = 0;
    let netProfit = 0;

    if (isSold && tr > 0 && sr > 0) {
      saleAmount = Math.round(tr * sr * 100) / 100;
      saleGst = Math.round(saleAmount * (gstRate / 100) * 100) / 100;
      saleTotal = Math.round((saleAmount + saleGst) * 100) / 100;
      profit = Math.round((saleTotal - purchaseTotal - freightTotal) * 100) / 100;
      sardarjiRate = getSardarjiRateForDate(saleDate || loadDate, commissionRules);
      sardarjiComm = computeCommissionForDate(tr, saleDate || loadDate, commissionRules);
      netProfit = Math.round((profit - sardarjiComm) * 100) / 100;
    }

    return {
      gstRate,
      tcsRate,
      purchaseAmount,
      purchaseGst,
      purchaseTcs,
      purchaseTotal,
      freightTotal,
      saleAmount,
      saleGst,
      saleTotal,
      sardarjiRate,
      sardarjiComm,
      netProfit,
    };
  }, [
    tonsBought,
    buyRate,
    tonsLoaded,
    freightRate,
    tonsReceived,
    saleRate,
    material,
    isSold,
    settings,
    load,
    saleDate,
    loadDate,
    commissionRules,
  ]);

  if (!load || !open) return null;

  const validateAll = (): string | null => {
    const tb = parseFloat(tonsBought);
    const br = parseFloat(buyRate);
    const tl = parseFloat(tonsLoaded);
    const fr = parseFloat(freightRate);

    if (!loadDate) return "Please select load date.";
    if (!supplierId) return "Please choose a supplier.";
    if (isNaN(tb) || tb <= 0) return "Please enter weight bought in tons.";
    if (isNaN(br) || br <= 0) return "Please enter buy rate per ton.";
    if (!truckNumber.trim()) return "Please enter truck number.";
    if (!agencyId) return "Please choose a transporter.";
    if (isNaN(tl) || tl <= 0) return "Please enter loaded weight in tons.";
    if (isNaN(fr) || fr < 0) return "Please enter freight rate.";

    if (isSold) {
      if (!buyerId) return "Please choose a buyer.";
      if (!saleDate) return "Please select sale date.";
      const tr = parseFloat(tonsReceived);
      const sr = parseFloat(saleRate);
      if (isNaN(tr) || tr <= 0) return "Please enter weight received in tons.";
      if (isNaN(sr) || sr <= 0) return "Please enter sale rate per ton.";
    }
    return null;
  };

  const handleSave = async () => {
    const err = validateAll();
    if (err) {
      setErrorMsg(err);
      return;
    }
    setErrorMsg(null);

    try {
      setIsSubmitting(true);
      await onUpdateLoad(load.id, {
        load_date: loadDate,
        material,
        supplier_id: supplierId,
        tons_bought: parseFloat(tonsBought),
        buy_rate: parseFloat(buyRate),
        agency_id: agencyId,
        truck_number: truckNumber.toUpperCase().trim(),
        tons_loaded: parseFloat(tonsLoaded),
        freight_rate: parseFloat(freightRate),
        buyer_id: isSold ? buyerId : null,
        sale_date: isSold ? saleDate : null,
        tons_received: isSold ? parseFloat(tonsReceived) : null,
        sale_rate: isSold ? parseFloat(saleRate) : null,
        credit_days: isSold ? parseInt(creditDays, 10) || 30 : null,
      });
      onOpenChange(false);
    } catch (e: unknown) {
      setErrorMsg(e instanceof Error ? e.message : "Could not save changes.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!onSoftDelete) return;
    try {
      setDeleting(true);
      await onSoftDelete(load.id);
      setConfirmDeleteOpen(false);
      onOpenChange(false);
    } finally {
      setDeleting(false);
    }
  };

  const loadPayments = payments.filter((p) => p.load_id === load.id);

  const supplierName = formatPartyName(suppliers.find((s) => s.id === supplierId)?.name ?? "");
  const agencyName = formatPartyName(agencies.find((a) => a.id === agencyId)?.name ?? "");
  const buyerName = formatPartyName(buyers.find((b) => b.id === buyerId)?.name ?? "");
  const tbNum = parseFloat(tonsBought) || 0;
  const trNum = parseFloat(tonsReceived) || 0;
  const weightDiffKg = isSold && tbNum > 0 && trNum > 0 ? Math.round((tbNum - trNum) * 1000) : 0;

  return (
    <>
      <div
        role="dialog"
        aria-modal="true"
        className="fixed inset-0 z-50 flex flex-col bg-background text-foreground"
      >
        <header className="shrink-0 border-b border-border bg-card safe-top">
          <div className="mx-auto flex min-h-16 max-w-2xl items-center justify-between gap-3 px-4 py-2">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => (step > 1 ? setStep(step - 1) : onOpenChange(false))}
                aria-label="Back"
                className="inline-flex h-12 min-w-12 items-center justify-center gap-1.5 rounded-lg border border-border bg-card px-3 text-base font-semibold text-foreground hover:bg-secondary cursor-pointer shrink-0"
              >
                <ArrowLeft className="h-5 w-5" />
                <span className="hidden sm:inline">Back</span>
              </button>
              <div className="min-w-0">
                <h1 className="text-lg sm:text-xl font-bold truncate">
                  Edit {formatTruckNo(load.truck_number)}
                </h1>
                <p className="text-sm text-muted-foreground truncate">
                  Step {step} of 4 · {STEP_LABELS[step - 1]}
                </p>
              </div>
            </div>

            <Button
              type="button"
              variant="link"
              onClick={() => onOpenChange(false)}
              className="text-muted-foreground"
            >
              Close
            </Button>
          </div>

          <div className="mx-auto max-w-2xl px-4 pb-3">
            <div className="grid grid-cols-4 gap-1.5">
              {STEP_LABELS.map((label, i) => {
                const stepNum = i + 1;
                const isActive = step === stepNum;
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => {
                      setErrorMsg(null);
                      setStep(stepNum);
                    }}
                    className={`rounded-lg py-2 px-1.5 text-center text-sm font-semibold transition-colors cursor-pointer ${
                      isActive
                        ? "bg-primary text-primary-foreground"
                        : "bg-secondary text-foreground hover:bg-secondary/80"
                    }`}
                  >
                    <span className="block truncate">{label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto">
          <div className="mx-auto max-w-2xl px-4 py-5 space-y-5 pb-32">
            {errorMsg && (
              <div
                role="alert"
                className="rounded-xl border border-destructive/30 bg-destructive-subtle p-4 flex items-start gap-2.5 text-base text-destructive"
              >
                <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {step === 1 && (
              <div className="rounded-xl border border-border bg-card p-5 space-y-4">
                <h2 className="text-lg font-bold">1. Purchase Details</h2>
                <div className="space-y-1.5">
                  <Label className="text-sm font-semibold">Material</Label>
                  <div className="grid grid-cols-2 gap-2">
                    {(["coal", "briquette"] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setMaterial(m)}
                        className={`h-12 rounded-lg border text-base font-semibold cursor-pointer ${
                          material === m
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
                  <Label htmlFor="edit-load-date" className="text-sm font-semibold">
                    Load Date
                  </Label>
                  <Input
                    id="edit-load-date"
                    type="date"
                    value={loadDate}
                    onChange={(e) => setLoadDate(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="edit-supplier" className="text-sm font-semibold">
                    Supplier
                  </Label>
                  <select
                    id="edit-supplier"
                    value={supplierId}
                    onChange={(e) => setSupplierId(e.target.value)}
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
                    <Label htmlFor="edit-tons-bought" className="text-sm font-semibold">
                      Weight Bought (Tons)
                    </Label>
                    <Input
                      id="edit-tons-bought"
                      type="number"
                      inputMode="decimal"
                      step="0.001"
                      value={tonsBought}
                      onChange={(e) => setTonsBought(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="edit-buy-rate" className="text-sm font-semibold">
                      Buy Rate (₹ per ton)
                    </Label>
                    <Input
                      id="edit-buy-rate"
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      value={buyRate}
                      onChange={(e) => setBuyRate(e.target.value)}
                    />
                  </div>
                </div>

                <div className="rounded-lg bg-secondary p-4 flex justify-between text-base font-bold">
                  <span>Supplier Bill Total</span>
                  <span className="tabular-nums whitespace-nowrap">
                    {formatINR2(preview.purchaseTotal)}
                  </span>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="rounded-xl border border-border bg-card p-5 space-y-4">
                <h2 className="text-lg font-bold">2. Transport Details</h2>

                <div className="space-y-1.5">
                  <Label htmlFor="edit-truck" className="text-sm font-semibold">
                    Truck Number
                  </Label>
                  <Input
                    id="edit-truck"
                    value={truckNumber}
                    onChange={(e) => setTruckNumber(e.target.value.toUpperCase())}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="edit-agency" className="text-sm font-semibold">
                    Transporter
                  </Label>
                  <select
                    id="edit-agency"
                    value={agencyId}
                    onChange={(e) => setAgencyId(e.target.value)}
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
                    <Label htmlFor="edit-tons-loaded" className="text-sm font-semibold">
                      Weight Loaded (Tons)
                    </Label>
                    <Input
                      id="edit-tons-loaded"
                      type="number"
                      inputMode="decimal"
                      step="0.001"
                      value={tonsLoaded}
                      onChange={(e) => setTonsLoaded(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="edit-freight-rate" className="text-sm font-semibold">
                      Freight Rate (₹ per ton)
                    </Label>
                    <Input
                      id="edit-freight-rate"
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      value={freightRate}
                      onChange={(e) => setFreightRate(e.target.value)}
                    />
                  </div>
                </div>

                <div className="rounded-lg bg-secondary p-4 flex justify-between text-base font-bold">
                  <span>Total Transport Bill</span>
                  <span className="tabular-nums whitespace-nowrap">
                    {formatINR2(preview.freightTotal)}
                  </span>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="rounded-xl border border-border bg-card p-5 space-y-4">
                <h2 className="text-lg font-bold">3. Sale Details</h2>

                <div className="space-y-1.5">
                  <Label className="text-sm font-semibold">Is this truck sold?</Label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setIsSold(true)}
                      className={`h-12 rounded-lg border text-base font-semibold cursor-pointer ${
                        isSold
                          ? "border-foreground bg-secondary text-foreground"
                          : "border-border bg-card text-muted-foreground"
                      }`}
                    >
                      Yes, Sold
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsSold(false)}
                      className={`h-12 rounded-lg border text-base font-semibold cursor-pointer ${
                        !isSold
                          ? "border-foreground bg-secondary text-foreground"
                          : "border-border bg-card text-muted-foreground"
                      }`}
                    >
                      Not Sold Yet
                    </button>
                  </div>
                </div>

                {isSold && (
                  <>
                    <div className="space-y-1.5">
                      <Label htmlFor="edit-buyer" className="text-sm font-semibold">
                        Buyer
                      </Label>
                      <select
                        id="edit-buyer"
                        value={buyerId}
                        onChange={(e) => setBuyerId(e.target.value)}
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
                        <Label htmlFor="edit-sale-date" className="text-sm font-semibold">
                          Sale Date
                        </Label>
                        <Input
                          id="edit-sale-date"
                          type="date"
                          value={saleDate}
                          onChange={(e) => setSaleDate(e.target.value)}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="edit-credit-days" className="text-sm font-semibold">
                          Credit Days
                        </Label>
                        <Input
                          id="edit-credit-days"
                          type="number"
                          inputMode="numeric"
                          min={0}
                          max={365}
                          value={creditDays}
                          onChange={(e) => setCreditDays(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <Label htmlFor="edit-tons-recv" className="text-sm font-semibold">
                          Weight Received (Tons)
                        </Label>
                        <Input
                          id="edit-tons-recv"
                          type="number"
                          inputMode="decimal"
                          step="0.001"
                          value={tonsReceived}
                          onChange={(e) => setTonsReceived(e.target.value)}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="edit-sale-rate" className="text-sm font-semibold">
                          Sale Rate (₹ per ton)
                        </Label>
                        <Input
                          id="edit-sale-rate"
                          type="number"
                          inputMode="decimal"
                          step="0.01"
                          value={saleRate}
                          onChange={(e) => setSaleRate(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="rounded-lg bg-secondary p-4 flex justify-between text-base font-bold">
                      <span>Customer Bill Total</span>
                      <span className="tabular-nums whitespace-nowrap">
                        {formatINR2(preview.saleTotal)}
                      </span>
                    </div>
                  </>
                )}
              </div>
            )}

            {step === 4 && (
              <div className="space-y-4">
                <div className="rounded-xl border border-border bg-card p-5 space-y-4">
                  <h2 className="text-lg font-bold">4. Check and Save</h2>

                  <div className="space-y-3 text-base">
                    <div className="flex justify-between gap-3">
                      <span className="text-muted-foreground">Truck Number</span>
                      <span className="font-bold whitespace-nowrap">
                        {formatTruckNo(truckNumber)}
                      </span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span className="text-muted-foreground">Material & Date</span>
                      <span className="font-semibold whitespace-nowrap">
                        {material === "coal" ? "Coal" : "Briquette"} · {formatDateUI(loadDate)}
                      </span>
                    </div>
                    <div className="flex justify-between gap-3 pt-2 border-t border-border">
                      <span className="text-muted-foreground">Supplier ({supplierName})</span>
                      <span className="font-bold text-destructive tabular-nums whitespace-nowrap">
                        {formatINR2(preview.purchaseTotal)}
                      </span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span className="text-muted-foreground">Transport ({agencyName})</span>
                      <span className="font-bold text-destructive tabular-nums whitespace-nowrap">
                        {formatINR2(preview.freightTotal)}
                      </span>
                    </div>

                    {isSold ? (
                      <>
                        <div className="flex justify-between gap-3 pt-2 border-t border-border">
                          <span className="text-muted-foreground">Buyer ({buyerName})</span>
                          <span className="font-bold text-positive tabular-nums whitespace-nowrap">
                            {formatINR2(preview.saleTotal)}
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
                            Sardarji Commission (₹{preview.sardarjiRate}/t)
                          </span>
                          <span className="font-semibold tabular-nums whitespace-nowrap">
                            -{formatINR2(preview.sardarjiComm)}
                          </span>
                        </div>
                        <div className="flex justify-between items-baseline gap-3 pt-3 border-t border-border">
                          <span className="text-lg font-bold">Final Profit (Inc GST)</span>
                          <span
                            className={`text-[28px] font-bold tabular-nums whitespace-nowrap ${
                              preview.netProfit >= 0 ? "text-positive" : "text-destructive"
                            }`}
                          >
                            {preview.netProfit >= 0
                              ? `+${formatINRWhole(preview.netProfit)}`
                              : formatINRWhole(preview.netProfit)}
                          </span>
                        </div>
                      </>
                    ) : (
                      <div className="flex justify-between gap-3 pt-2 border-t border-border text-warning font-semibold">
                        <span>Sale Status</span>
                        <span>Pending Sale</span>
                      </div>
                    )}
                  </div>
                </div>

                {onSoftDelete && (
                  <div className="text-center">
                    <Button
                      type="button"
                      variant="link"
                      onClick={() => setConfirmDeleteOpen(true)}
                      className="text-destructive"
                    >
                      Delete this truck
                    </Button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        <footer className="shrink-0 border-t border-border bg-card safe-bottom">
          <div className="mx-auto max-w-2xl px-4 py-3 flex items-center gap-3">
            {step > 1 && (
              <Button
                type="button"
                variant="outline"
                onClick={() => setStep(step - 1)}
                className="flex-1"
              >
                Back
              </Button>
            )}

            {step < 4 ? (
              <Button
                type="button"
                variant="primary"
                onClick={() => {
                  setErrorMsg(null);
                  setStep(step + 1);
                }}
                className="flex-1"
              >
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
                {isSubmitting ? "Saving..." : "Save Changes"}
              </Button>
            )}
          </div>
        </footer>
      </div>

      <ConfirmDialog
        open={confirmDeleteOpen}
        onOpenChange={setConfirmDeleteOpen}
        title={
          loadPayments.length > 0
            ? `Warning: Truck has ${loadPayments.length} payment${loadPayments.length === 1 ? "" : "s"}`
            : "Delete this truck?"
        }
        description={
          loadPayments.length > 0 ? (
            <span className="block space-y-2">
              <span className="block font-semibold text-destructive">
                Truck {formatTruckNo(load.truck_number)} already has {loadPayments.length} recorded{" "}
                {loadPayments.length === 1 ? "payment" : "payments"} totaling{" "}
                {formatINR2(loadPayments.reduce((sum, p) => sum + Number(p.amount), 0))}. Deleting
                this truck will leave them unlinked unless you delete those payments first:
              </span>
              <span className="block max-h-40 overflow-y-auto rounded-lg border border-border bg-secondary/40 p-2.5 space-y-1 text-sm text-foreground">
                {loadPayments.map((p) => (
                  <span key={p.id} className="block tabular-nums">
                    • {formatDateUI(p.payment_date)} ·{" "}
                    {p.kind === "sale"
                      ? "Buyer Receipt"
                      : p.kind === "freight"
                        ? "Transport"
                        : "Supplier"}{" "}
                    ({p.mode}) — {formatINR2(p.amount)}
                  </span>
                ))}
              </span>
            </span>
          ) : (
            `This will remove truck ${formatTruckNo(load.truck_number)} and its bills from your accounts.`
          )
        }
        confirmLabel={loadPayments.length > 0 ? "Delete Truck Anyway" : "Delete Truck"}
        cancelLabel="Cancel"
        variant="danger"
        loading={deleting}
        onConfirm={handleDelete}
      />
    </>
  );
}
