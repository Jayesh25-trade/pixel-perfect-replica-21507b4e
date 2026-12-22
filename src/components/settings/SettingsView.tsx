import { useState, useEffect } from "react";
import { Sun, Moon, Monitor, ArrowLeft, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useTheme } from "@/hooks/use-theme";
import { QueryErrorState } from "@/components/common/QueryErrorState";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import type { Settings, AuditLog, RealtimeStatus } from "@/hooks/use-load-accounts";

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
          <p className="text-sm text-muted-foreground">Display, tax rates and account</p>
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
    </div>
  );
}
