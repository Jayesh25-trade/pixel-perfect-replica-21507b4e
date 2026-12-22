import { useEffect, useState } from "react";
import { AlertCircle } from "lucide-react";
import { FullScreenPage } from "@/components/common/FullScreenPage";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { PartyType } from "@/lib/calculations";

interface AddPartyDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultType?: PartyType | undefined;
  lockType?: boolean | undefined;
  onPartyCreated: (party: {
    name: string;
    type: PartyType;
    phone?: string | undefined;
    credit_days?: number | undefined;
  }) => Promise<void>;
}

export function AddPartyDialog({
  open,
  onOpenChange,
  defaultType = "supplier",
  lockType = false,
  onPartyCreated,
}: AddPartyDialogProps) {
  const [name, setName] = useState("");
  const [type, setType] = useState<PartyType>(defaultType);
  const [phone, setPhone] = useState("");
  const [creditDays, setCreditDays] = useState("30");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setType(defaultType);
      setErrorMsg(null);
    }
  }, [open, defaultType]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!name.trim()) {
      setErrorMsg("Please enter the party name.");
      return;
    }

    const cleanPhone = phone.replace(/\D/g, "");
    if (phone.trim() && cleanPhone.length !== 10) {
      setErrorMsg("Please enter a valid 10-digit mobile number.");
      return;
    }

    try {
      setLoading(true);
      await onPartyCreated({
        name: name.trim(),
        type,
        phone: cleanPhone || undefined,
        credit_days: type === "buyer" ? parseInt(creditDays, 10) || 30 : undefined,
      });
      setName("");
      setPhone("");
      onOpenChange(false);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Could not save party.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <FullScreenPage
      open={open}
      onClose={() => onOpenChange(false)}
      title="Add Party"
      subtitle="Add a new buyer, supplier or transporter"
      maxWidthClass="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {errorMsg && (
          <div
            role="alert"
            className="rounded-xl border border-destructive/30 bg-destructive-subtle p-4 flex items-start gap-2.5 text-base text-destructive"
          >
            <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="rounded-xl border border-border bg-card p-5 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="party-name" className="text-sm font-semibold">
              Party Name
            </Label>
            <Input
              id="party-name"
              placeholder="e.g. Radha Krishna Traders"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="party-type" className="text-sm font-semibold">
              Party Type
            </Label>
            <select
              id="party-type"
              value={type}
              disabled={lockType}
              onChange={(e) => setType(e.target.value as PartyType)}
              className="flex h-12 min-h-12 w-full rounded-lg border border-input bg-card px-3.5 py-2.5 text-base text-foreground disabled:opacity-70"
            >
              <option value="supplier">Supplier (Seller of Coal / Briquette)</option>
              <option value="agency">Transporter (Truck Agency)</option>
              <option value="buyer">Buyer (Customer)</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="party-phone" className="text-sm font-semibold">
              Mobile Number (Optional)
            </Label>
            <Input
              id="party-phone"
              type="tel"
              inputMode="numeric"
              placeholder="10-digit mobile number"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>

          {type === "buyer" && (
            <div className="space-y-1.5">
              <Label htmlFor="party-credit" className="text-sm font-semibold">
                Credit Days
              </Label>
              <Input
                id="party-credit"
                type="number"
                inputMode="numeric"
                min={0}
                max={365}
                value={creditDays}
                onChange={(e) => setCreditDays(e.target.value)}
              />
            </div>
          )}
        </div>

        <Button
          type="submit"
          variant="primary"
          loading={loading}
          disabled={loading || !name.trim()}
          className="w-full"
        >
          {loading ? "Saving..." : "Save Party"}
        </Button>
      </form>
    </FullScreenPage>
  );
}
