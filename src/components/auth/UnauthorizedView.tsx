import { ShieldAlert, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AppLogo } from "@/components/common/AppLogo";

interface UnauthorizedViewProps {
  email?: string | undefined;
  onSignOut: () => Promise<void>;
}

export function UnauthorizedView({ email, onSignOut }: UnauthorizedViewProps) {
  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col justify-center items-center px-4 py-8 max-w-md mx-auto text-center">
      <div className="mb-4">
        <AppLogo size="lg" />
      </div>

      <div className="h-14 w-14 rounded-xl bg-destructive-subtle text-destructive flex items-center justify-center mb-4">
        <ShieldAlert className="h-7 w-7" />
      </div>

      <h1 className="text-2xl font-bold tracking-tight mb-2">Access Not Allowed</h1>
      <p className="text-base text-muted-foreground leading-relaxed max-w-sm mb-6">
        {email ? <strong className="text-foreground">{email}</strong> : "This account"} is not on
        the partner list. Please ask the business owner to add your email.
      </p>

      <Button type="button" variant="outline" onClick={onSignOut} className="w-full">
        <LogOut className="h-5 w-5" /> Sign Out
      </Button>
    </div>
  );
}
