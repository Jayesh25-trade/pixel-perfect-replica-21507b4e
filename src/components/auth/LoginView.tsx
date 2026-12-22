import { useState } from "react";
import { Mail, Lock, Eye, EyeOff, ArrowRight, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AppLogo } from "@/components/common/AppLogo";

interface LoginViewProps {
  onSignIn: (email: string, password: string) => Promise<unknown>;
}

const REMEMBERED_EMAIL_KEY = "aarav_traders_saved_email";

export function LoginView({ onSignIn }: LoginViewProps) {
  const [email, setEmail] = useState(() => {
    try {
      return localStorage.getItem(REMEMBERED_EMAIL_KEY) || "";
    } catch {
      return "";
    }
  });
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setErrorMessage("Please enter your email and password.");
      return;
    }

    try {
      setLoading(true);
      await onSignIn(trimmedEmail, password);
      try {
        localStorage.setItem(REMEMBERED_EMAIL_KEY, trimmedEmail);
      } catch {
        // ignore storage errors
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Could not sign in. Please check details.";
      setErrorMessage(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col justify-center px-4 py-8 max-w-md mx-auto">
      {/* Brand Header */}
      <div className="text-center space-y-3 mb-6">
        <div className="inline-flex justify-center">
          <AppLogo size="lg" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Aarav Traders</h1>
          <p className="text-base text-muted-foreground mt-0.5">Load Accounts & Cash Book</p>
        </div>
      </div>

      {/* Flat Auth Card */}
      <div className="rounded-xl border border-border bg-card p-6 space-y-5">
        <div className="space-y-1">
          <h2 className="text-xl font-bold text-foreground">Partner Sign In</h2>
          <p className="text-sm text-muted-foreground">
            Sign in with your firm email and password.
          </p>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="rounded-lg bg-destructive-subtle border border-destructive/25 p-3.5 flex items-start gap-2.5 text-sm text-destructive"
          >
            <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <span className="font-semibold block">Could not sign in</span>
              <span>{errorMessage}</span>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="login-email" className="text-sm font-semibold">
              Email Address
            </Label>
            <div className="relative">
              <Input
                id="login-email"
                type="email"
                inputMode="email"
                autoComplete="email"
                placeholder="name@aaravtraders.in"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (errorMessage) setErrorMessage(null);
                }}
                required
                className="pl-10"
              />
              <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="login-password" className="text-sm font-semibold">
              Password
            </Label>
            <div className="relative">
              <Input
                id="login-password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Enter password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (errorMessage) setErrorMessage(null);
                }}
                required
                className="pl-10 pr-12"
              />
              <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex h-10 w-10 items-center justify-center rounded-md text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
              </button>
            </div>
          </div>

          <Button
            type="submit"
            variant="primary"
            loading={loading}
            disabled={!email.trim() || !password}
            className="w-full"
          >
            <span>{loading ? "Signing in..." : "Sign In"}</span>
            {!loading && <ArrowRight className="h-5 w-5" />}
          </Button>
        </form>
      </div>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        Forgot password? Contact the business owner for help.
      </p>
    </div>
  );
}
