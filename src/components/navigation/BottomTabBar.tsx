import {
  Home,
  Truck,
  Plus,
  Users,
  BarChart3,
  FileText,
  Settings as SettingsIcon,
  AlertCircle,
} from "lucide-react";
import { AppLogo } from "@/components/common/AppLogo";

export type ActiveTab = "home" | "loads" | "challans" | "parties" | "reports" | "settings";

interface BottomTabBarProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  onNewLoadClick: () => void;
  pendingChallansCount?: number | undefined;
}

export function BottomTabBar({
  activeTab,
  onTabChange,
  onNewLoadClick,
  pendingChallansCount = 0,
}: BottomTabBarProps) {
  return (
    <nav
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-border bg-card safe-bottom no-print"
      aria-label="Main Menu"
    >
      <div className="mx-auto flex max-w-xl items-center justify-between px-1 py-1.5 gap-0.5">
        {/* 1. Home */}
        <button
          type="button"
          onClick={() => onTabChange("home")}
          className={`flex min-h-12 flex-1 flex-col items-center justify-center gap-1 rounded-lg px-0.5 py-1 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
            activeTab === "home"
              ? "text-foreground font-bold bg-secondary"
              : "text-muted-foreground hover:text-foreground"
          }`}
          aria-label="Home"
        >
          <Home className="h-5 w-5 shrink-0" />
          <span className="text-[12px] sm:text-sm leading-none whitespace-nowrap">Home</span>
        </button>

        {/* 2. Trucks */}
        <button
          type="button"
          onClick={() => onTabChange("loads")}
          className={`flex min-h-12 flex-1 flex-col items-center justify-center gap-1 rounded-lg px-0.5 py-1 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
            activeTab === "loads"
              ? "text-foreground font-bold bg-secondary"
              : "text-muted-foreground hover:text-foreground"
          }`}
          aria-label="Trucks"
        >
          <Truck className="h-5 w-5 shrink-0" />
          <span className="text-[12px] sm:text-sm leading-none whitespace-nowrap">Trucks</span>
        </button>

        {/* 3. Add (+) */}
        <button
          type="button"
          onClick={onNewLoadClick}
          className="flex min-h-12 flex-1 flex-col items-center justify-center gap-1 rounded-lg px-0.5 py-1 text-primary font-semibold hover:bg-positive-subtle transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label="Add New Load"
        >
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <Plus className="h-4 w-4 stroke-[2.5]" />
          </span>
          <span className="text-[12px] sm:text-sm leading-none whitespace-nowrap">Add</span>
        </button>

        {/* 4. Challans */}
        <button
          type="button"
          onClick={() => onTabChange("challans")}
          className={`relative flex min-h-12 flex-[1.2] flex-col items-center justify-center gap-1 rounded-lg px-0.5 py-1 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
            activeTab === "challans"
              ? "text-foreground font-bold bg-secondary"
              : "text-muted-foreground hover:text-foreground"
          }`}
          aria-label="Challans"
        >
          <FileText className="h-5 w-5 shrink-0" />
          <span className="text-[12px] sm:text-sm leading-none whitespace-nowrap">Challans</span>
          {pendingChallansCount > 0 && (
            <span
              className="absolute top-1 right-1.5 h-2 w-2 rounded-full bg-warning"
              aria-hidden="true"
            />
          )}
        </button>

        {/* 5. Parties */}
        <button
          type="button"
          onClick={() => onTabChange("parties")}
          className={`flex min-h-12 flex-1 flex-col items-center justify-center gap-1 rounded-lg px-0.5 py-1 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
            activeTab === "parties"
              ? "text-foreground font-bold bg-secondary"
              : "text-muted-foreground hover:text-foreground"
          }`}
          aria-label="Parties"
        >
          <Users className="h-5 w-5 shrink-0" />
          <span className="text-[12px] sm:text-sm leading-none whitespace-nowrap">Parties</span>
        </button>

        {/* 6. Reports */}
        <button
          type="button"
          onClick={() => onTabChange("reports")}
          className={`flex min-h-12 flex-[1.1] flex-col items-center justify-center gap-1 rounded-lg px-0.5 py-1 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
            activeTab === "reports"
              ? "text-foreground font-bold bg-secondary"
              : "text-muted-foreground hover:text-foreground"
          }`}
          aria-label="Reports"
        >
          <BarChart3 className="h-5 w-5 shrink-0" />
          <span className="text-[12px] sm:text-sm leading-none whitespace-nowrap">Reports</span>
        </button>
      </div>
    </nav>
  );
}

export function AppHeader({
  onSettingsClick,
  activeTab,
  onTabChange,
  onNewLoadClick,
  pendingChallansCount = 0,
  saveError,
}: {
  onSettingsClick: () => void;
  activeTab?: ActiveTab;
  onTabChange?: (tab: ActiveTab) => void;
  onNewLoadClick?: () => void;
  realtimeStatus?: unknown;
  pendingChallansCount?: number | undefined;
  saveError?: string | null | undefined;
}) {
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-card safe-top no-print">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
        {/* Left: AT Logo + Aarav Traders */}
        <button
          type="button"
          onClick={() => onTabChange?.("home")}
          className="flex items-center gap-3 text-left rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
        >
          <AppLogo size="md" />
          <span className="text-lg font-bold tracking-tight text-foreground whitespace-nowrap">
            Aarav Traders
          </span>
        </button>

        {/* Desktop Nav Tabs (lg+) */}
        {onTabChange && (
          <nav className="hidden lg:flex items-center gap-1" aria-label="Primary Navigation">
            {(
              [
                { id: "home", label: "Home", icon: Home },
                { id: "loads", label: "Trucks", icon: Truck },
                { id: "challans", label: "Challans", icon: FileText },
                { id: "parties", label: "Parties", icon: Users },
                { id: "reports", label: "Reports", icon: BarChart3 },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onTabChange(item.id)}
                  className={`relative inline-flex items-center gap-2 rounded-lg px-3.5 h-12 text-base font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    isActive
                      ? "bg-secondary text-foreground font-semibold"
                      : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                  {item.id === "challans" && pendingChallansCount > 0 && (
                    <span className="rounded-full bg-warning-subtle px-2 py-0.5 text-sm font-semibold text-warning tabular-nums leading-none">
                      {pendingChallansCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        )}

        {/* Right: Desktop Add Button (if needed) + Settings Icon */}
        <div className="flex items-center gap-2 shrink-0">
          {onNewLoadClick && (
            <button
              type="button"
              onClick={onNewLoadClick}
              className="hidden lg:inline-flex items-center gap-2 rounded-lg bg-primary px-4 h-12 text-base font-semibold text-primary-foreground hover:bg-primary-hover transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring whitespace-nowrap"
            >
              <Plus className="h-5 w-5" />
              <span>Add Load</span>
            </button>
          )}

          <button
            type="button"
            onClick={onSettingsClick}
            className={`inline-flex h-12 w-12 items-center justify-center rounded-lg border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              activeTab === "settings"
                ? "border-foreground bg-secondary text-foreground"
                : "border-border bg-card text-foreground hover:bg-secondary"
            }`}
            aria-label="Settings"
          >
            <SettingsIcon className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Show a message ONLY if saving fails */}
      {saveError && (
        <div
          role="alert"
          className="border-t border-destructive/25 bg-destructive-subtle px-4 py-2 text-sm font-medium text-destructive"
        >
          <div className="mx-auto max-w-6xl flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{saveError}</span>
          </div>
        </div>
      )}
    </header>
  );
}
