import { useState, useEffect } from "react";
import { Sun, Moon, Monitor, ArrowLeft, LogOut, Trash2, Scale } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useTheme } from "@/hooks/use-theme";
import { QueryErrorState } from "@/components/common/QueryErrorState";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import type { Settings, AuditLog, RealtimeStatus } from "@/hooks/use-load-accounts";
import {
  addOrUpdateCommissionRule,
  getSardarjiRateForDate,
  removeCommissionRule,
  useCommissionRules,
} from "@/lib/sardarji-commission";
import { formatDateUI } from "@/lib/formatters";

interface SettingsViewProps {
  settings?: Settings | undefined;
  settingsError?: unknown;
  onRetrySettings?: () => void;
  auditLogs: AuditLog[];
  onUpdateSettings: (updates: Partial<Settings>) => Promise<void>;
  onBack: () => void;
  onSignOut?: () => Promise<void>;
  userEmail?: string | undefined;
  isFirmMember?: boolean | undefined;
  realtimeStatus?: RealtimeStatus | undefined;
}

export function SettingsView({
  settings,
  settingsError,
  onRetrySettings,
  onUpdateSettings,
  onBack,
  onSignOut,
  userEmail,
}: SettingsViewProps) {
  const { theme, setTheme } = useTheme();

  const [coalGst, setCoalGst] = useState(() => (settings ? String(settings.gst_rate_coal) : ""));
  const [briquetteGst, setBriquetteGst] = useState(() =>
    settings ? String(settings.gst_rate_briquette) : "",
  );
  const [tcsPurchase, setTcsPurchase] = useState(() =>
    settings ? String(settings.tcs_rate_purchase ?? 0) : "0",
  );
  const [creditDays, setCreditDays] = useState(() =>
    settings ? String(settings.default_credit_days) : "",
  );
  const [saving, setSaving] = useState(false);
  const [confirmSaveOpen, setConfirmSaveOpen] = useState(false);

  // Sardarji Commission state (effective from chosen date forward; older trucks stay unchanged)
  const commissionRules = useCommissionRules();
  const todayIso = new Date().toISOString().split("T")[0]!;
  const activeCommissionRate = getSardarjiRateForDate(todayIso, commissionRules);
  const [commissionFormOpen, setCommissionFormOpen] = useState(false);
  const [newCommRate, setNewCommRate] = useState(() => String(activeCommissionRate));
  const [newCommDate, setNewCommDate] = useState(todayIso);
  const [confirmCommOpen, setConfirmCommOpen] = useState(false);

  useEffect(() => {
    if (settings) {
      setCoalGst(String(settings.gst_rate_coal));
      setBriquetteGst(String(settings.gst_rate_briquette));
      setTcsPurchase(String(settings.tcs_rate_purchase ?? 0));
      setCreditDays(String(settings.default_credit_days));
    }
  }, [settings]);

  const handleSaveRequest = (e: React.FormEvent) => {
    e.preventDefault();
    setConfirmSaveOpen(true);
  };

  const handleConfirmSave = async () => {
    try {
      setSaving(true);
      await onUpdateSettings({
        gst_rate_coal: parseFloat(coalGst) || 18,
        gst_rate_briquette: parseFloat(briquetteGst) || 5,
        tcs_rate_purchase: parseFloat(tcsPurchase) || 2,
        default_credit_days: parseInt(creditDays, 10) || 30,
      });
      setConfirmSaveOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleCommissionRequest = (e: React.FormEvent) => {
    e.preventDefault();
    const rateNum = parseFloat(newCommRate);
    if (isNaN(rateNum) || rateNum < 0) {
      toast.error("Please enter a valid commission rate (₹ per ton).");
      return;
    }
    if (!newCommDate) {
      toast.error("Please choose the start date.");
      return;
    }
    setConfirmCommOpen(true);
  };

  const handleConfirmCommission = () => {
    const rateNum = parseFloat(newCommRate);
    if (isNaN(rateNum) || rateNum < 0 || !newCommDate) return;
    addOrUpdateCommissionRule(rateNum, newCommDate);
    setConfirmCommOpen(false);
    setCommissionFormOpen(false);
    toast.success(
      `Sardarji Commission updated to ₹${rateNum}/t from ${formatDateUI(newCommDate)}.`,
    );
  };

  return (
    <div className="space-y-6 px-4 py-5 pb-28 lg:pb-12 max-w-2xl mx-auto w-full">
      {/* Top Bar with Back Arrow */}
      <div className="flex items-center gap-3 border-b border-border pb-4">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back"
          className="inline-flex h-12 min-w-12 items-center justify-center gap-1.5 rounded-lg border border-border bg-card px-3 text-base font-semibold text-foreground hover:bg-secondary cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ArrowLeft className="h-5 w-5" />
          <span>Back</span>
        </button>
        <div>
          <h1 className="text-xl font-bold text-foreground">Settings</h1>
          <p className="text-sm text-muted-foreground">Display, commission, tax rates & account</p>
        </div>
      </div>

      {/* Screen Appearance */}
      <section className="rounded-xl border border-border bg-card p-5 space-y-3">
        <div>
          <h2 className="text-base font-bold text-foreground">Screen Look</h2>
          <p className="text-sm text-muted-foreground">Choose light or dark screen</p>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => setTheme("light")}
            className={`flex min-h-12 flex-col items-center justify-center gap-1 rounded-lg border p-2.5 text-sm transition-colors cursor-pointer ${
              theme === "light"
                ? "border-foreground bg-secondary text-foreground font-semibold"
                : "border-border bg-card text-muted-foreground hover:bg-secondary/50"
            }`}
          >
            <Sun className="h-5 w-5" />
            <span>Light</span>
          </button>

          <button
            type="button"
            onClick={() => setTheme("dark")}
            className={`flex min-h-12 flex-col items-center justify-center gap-1 rounded-lg border p-2.5 text-sm transition-colors cursor-pointer ${
              theme === "dark"
                ? "border-foreground bg-secondary text-foreground font-semibold"
                : "border-border bg-card text-muted-foreground hover:bg-secondary/50"
            }`}
          >
            <Moon className="h-5 w-5" />
            <span>Dark</span>
          </button>

          <button
            type="button"
            onClick={() => setTheme("system")}
            className={`flex min-h-12 flex-col items-center justify-center gap-1 rounded-lg border p-2.5 text-sm transition-colors cursor-pointer ${
              theme === "system"
                ? "border-foreground bg-secondary text-foreground font-semibold"
                : "border-border bg-card text-muted-foreground hover:bg-secondary/50"
            }`}
          >
            <Monitor className="h-5 w-5" />
            <span>Auto</span>
          </button>
        </div>
      </section>

      {/* Sardarji Commission Rate (Date-Based, Past Unchanged) */}
      <section className="rounded-xl border border-warning/35 bg-card p-5 space-y-4">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="space-y-1">
            <h2 className="text-base font-bold text-foreground flex items-center gap-2">
              <Scale className="h-5 w-5 text-warning" />
              <span>Sardarji Commission</span>
            </h2>
            <p className="text-sm text-muted-foreground">
              Current rate:{" "}
              <strong className="text-warning font-bold">₹{activeCommissionRate} per ton</strong>
            </p>
          </div>

          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setNewCommRate(String(activeCommissionRate));
              setNewCommDate(todayIso);
              setCommissionFormOpen((v) => !v);
            }}
          >
            {commissionFormOpen ? "Close" : "Change Commission Rate"}
          </Button>
        </div>

        <p className="text-sm text-muted-foreground">
          When you change the rate from a date, previous trucks stay at their old rate unchanged.
        </p>

        {commissionFormOpen && (
          <form
            onSubmit={handleCommissionRequest}
            className="space-y-4 pt-3 border-t border-border"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="sardarji-rate" className="text-sm font-semibold">
                  New Rate (₹ per ton)
                </Label>
                <Input
                  id="sardarji-rate"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="1"
                  value={newCommRate}
                  onChange={(e) => setNewCommRate(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="sardarji-date" className="text-sm font-semibold">
                  Apply From Date
                </Label>
                <Input
                  id="sardarji-date"
                  type="date"
                  value={newCommDate}
                  onChange={(e) => setNewCommDate(e.target.value)}
                  required
                />
              </div>
            </div>

            <Button type="submit" variant="primary" className="w-full">
              Save Commission Rate
            </Button>
          </form>
        )}

        {/* History list of commission rates */}
        {commissionRules.length > 0 && (
          <div className="space-y-2 pt-2 border-t border-border">
            <span className="text-sm font-semibold text-muted-foreground block">
              Commission History
            </span>
            {commissionRules.map((rule) => {
              const isDefaultBase =
                rule.effectiveFrom === "2000-01-01" && commissionRules.length === 1;
              return (
                <div
                  key={rule.effectiveFrom}
                  className="flex items-center justify-between gap-3 rounded-lg bg-secondary px-3.5 py-2.5 text-sm"
                >
                  <div>
                    <strong className="text-warning tabular-nums">₹{rule.ratePerTon}/ton</strong>
                    <span className="text-muted-foreground ml-2">
                      {rule.effectiveFrom === "2000-01-01"
                        ? "From start"
                        : `From ${formatDateUI(rule.effectiveFrom)}`}
                    </span>
                  </div>
                  {!isDefaultBase && (
                    <button
                      type="button"
                      onClick={() => {
                        removeCommissionRule(rule.effectiveFrom);
                        toast.success("Commission rate entry removed.");
                      }}
                      aria-label="Remove rate rule"
                      className="inline-flex h-10 w-10 items-center justify-center rounded-md text-muted-foreground hover:text-destructive cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Tax & Credit Rates */}
      {(!settings || !!settingsError) && (
        <QueryErrorState
          error={settingsError ?? "Could not load rates."}
          onRetry={onRetrySettings}
          title="Could not load rates"
        />
      )}

      <form
        onSubmit={handleSaveRequest}
        className="rounded-xl border border-border bg-card p-5 space-y-4"
      >
        <div>
          <h2 className="text-base font-bold text-foreground">GST, TCS & Credit Days</h2>
          <p className="text-sm text-muted-foreground">Default rates used for bills and reports</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="coal-gst" className="text-sm font-semibold">
              Coal GST (%)
            </Label>
            <Input
              id="coal-gst"
              type="number"
              inputMode="decimal"
              step="0.01"
              value={coalGst}
              onChange={(e) => setCoalGst(e.target.value)}
              disabled={!settings}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="briquette-gst" className="text-sm font-semibold">
              Briquette GST (%)
            </Label>
            <Input
              id="briquette-gst"
              type="number"
              inputMode="decimal"
              step="0.01"
              value={briquetteGst}
              onChange={(e) => setBriquetteGst(e.target.value)}
              disabled={!settings}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="purchase-tcs" className="text-sm font-semibold">
              Coal Purchase TCS (%)
            </Label>
            <Input
              id="purchase-tcs"
              type="number"
              inputMode="decimal"
              step="0.01"
              value={tcsPurchase}
              onChange={(e) => setTcsPurchase(e.target.value)}
              disabled={!settings}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="default-credit" className="text-sm font-semibold">
              Default Credit Days
            </Label>
            <Input
              id="default-credit"
              type="number"
              inputMode="numeric"
              min="0"
              max="365"
              value={creditDays}
              onChange={(e) => setCreditDays(e.target.value)}
              disabled={!settings}
              required
            />
          </div>
        </div>

        <Button
          type="submit"
          variant="primary"
          disabled={!settings || saving}
          loading={saving}
          className="w-full"
        >
          {saving ? "Saving..." : "Save Rates"}
        </Button>
      </form>

      {/* Signed In Account */}
      <section className="rounded-xl border border-border bg-card p-5 space-y-4">
        <div className="space-y-1">
          <h2 className="text-sm font-semibold text-muted-foreground">Signed In As</h2>
          <p className="text-base font-semibold text-foreground break-all">
            {userEmail ?? "Firm Partner"}
          </p>
        </div>

        {onSignOut && (
          <Button
            type="button"
            variant="outline"
            onClick={onSignOut}
            className="w-full text-destructive border-destructive/30 hover:bg-destructive-subtle"
          >
            <LogOut className="h-5 w-5" />
            <span>Sign Out</span>
          </Button>
        )}
      </section>

      <ConfirmDialog
        open={confirmSaveOpen}
        onOpenChange={setConfirmSaveOpen}
        title="Save new tax rates?"
        description="This will recalculate GST and TCS on all existing loads and reports. Do you want to continue?"
        confirmLabel="Save"
        cancelLabel="Cancel"
        loading={saving}
        onConfirm={handleConfirmSave}
      />

      <ConfirmDialog
        open={confirmCommOpen}
        onOpenChange={setConfirmCommOpen}
        title="Change Sardarji Commission?"
        description={`From ${formatDateUI(newCommDate)} onwards, Sardarji Commission will be ₹${newCommRate || 0} per ton. Trucks before this date will remain unchanged.`}
        confirmLabel="Save Commission"
        cancelLabel="Cancel"
        onConfirm={handleConfirmCommission}
      />
    </div>
  );
}
