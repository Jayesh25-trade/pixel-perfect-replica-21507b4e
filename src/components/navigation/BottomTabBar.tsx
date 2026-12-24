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
import { motion } from "motion/react";
import { AppLogo } from "@/components/common/AppLogo";

export type ActiveTab = "home" | "loads" | "challans" | "parties" | "reports" | "settings";

interface BottomTabBarProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  onNewLoadClick: () => void;
  pendingChallansCount?: number | undefined;
}

const NAV_ITEMS = [
  { id: "home", label: "Home", icon: Home },
  { id: "loads", label: "Trucks", icon: Truck },
  { id: "challans", label: "Challans", icon: FileText },
  { id: "parties", label: "Parties", icon: Users },
  { id: "reports", label: "Reports", icon: BarChart3 },
] as const;

export function BottomTabBar({
  activeTab,
  onTabChange,
  onNewLoadClick,
  pendingChallansCount = 0,
}: BottomTabBarProps) {
  return (
    <>
      {/* Mobile Floating "Add Load" Button — sits cleanly above bottom bar */}
      <motion.button
        type="button"
        onClick={onNewLoadClick}
        whileTap={{ scale: 0.96 }}
        aria-label="Add Load"
        className="lg:hidden fixed right-4 bottom-[calc(82px+env(safe-area-inset-bottom))] z-40 inline-flex min-h-12 items-center gap-2 rounded-full bg-primary px-5 text-base font-semibold text-primary-foreground shadow-float hover:bg-primary-hover transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 no-print"
      >
        <Plus className="h-5 w-5 stroke-[2.5]" />
        <span>Add Load</span>
      </motion.button>

      {/* Mobile Bottom 5-Tab Bar */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-border bg-card safe-bottom no-print"
        aria-label="Main Menu"
      >
        <div className="mx-auto flex max-w-xl items-center justify-between px-1.5 py-1.5 gap-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`relative flex min-h-12 flex-1 flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  isActive
                    ? "text-foreground font-semibold"
                    : "text-muted-foreground hover:text-foreground"
                }`}
                aria-label={item.label}
              >
                {isActive && (
                  <motion.span
                    layoutId="mobile-nav-pill"
                    transition={{ type: "spring", stiffness: 460, damping: 36 }}
                    className="absolute inset-0 rounded-xl bg-secondary border border-border/80"
                    aria-hidden="true"
                  />
                )}
                <span className="relative z-10 flex items-center justify-center">
                  <Icon className="h-5 w-5 shrink-0" />
                  {item.id === "challans" && pendingChallansCount > 0 && (
                    <span
                      className="absolute -top-0.5 -right-1.5 h-2 w-2 rounded-full bg-warning"
                      aria-hidden="true"
                    />
                  )}
                </span>
                <span className="relative z-10 text-[13px] leading-none whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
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
    <header className="sticky top-0 z-30 border-b border-border bg-card safe-top no-print shadow-card">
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

        {/* Desktop Nav Tabs (lg+) with Sliding Active Indicator */}
        {onTabChange && (
          <nav className="hidden lg:flex items-center gap-1" aria-label="Primary Navigation">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onTabChange(item.id)}
                  className={`relative inline-flex items-center gap-2 rounded-xl px-3.5 h-11 text-[15px] font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    isActive
                      ? "text-foreground font-semibold"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="desktop-nav-pill"
                      transition={{ type: "spring", stiffness: 460, damping: 36 }}
                      className="absolute inset-0 rounded-xl bg-secondary border border-border/80"
                      aria-hidden="true"
                    />
                  )}
                  <Icon className="relative z-10 h-4 w-4 shrink-0" />
                  <span className="relative z-10">{item.label}</span>
                  {item.id === "challans" && pendingChallansCount > 0 && (
                    <span className="relative z-10 rounded-full bg-warning-subtle px-2 py-0.5 text-[13px] font-semibold text-warning tabular-nums leading-none">
                      {pendingChallansCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        )}

        {/* Right: Desktop Add Load Button + Settings Icon */}
        <div className="flex items-center gap-2 shrink-0">
          {onNewLoadClick && (
            <button
              type="button"
              onClick={onNewLoadClick}
              className="hidden lg:inline-flex items-center gap-2 rounded-xl bg-primary px-4 h-11 text-[15px] font-semibold text-primary-foreground shadow-card hover:bg-primary-hover active:scale-[0.985] transition-[transform,background-color] duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring whitespace-nowrap"
            >
              <Plus className="h-5 w-5" />
              <span>Add Load</span>
            </button>
          )}

          <button
            type="button"
            onClick={onSettingsClick}
            className={`inline-flex h-11 w-11 items-center justify-center rounded-xl border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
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
