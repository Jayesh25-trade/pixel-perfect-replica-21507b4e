# Aarav Traders — Design System (`DESIGN_SYSTEM.md`)

A calm, banking-grade corporate UI system designed for village business partners who need every screen to be understood in 3 seconds, mobile-first (`360–430px`) with full pinch-zoom support.

---

## 1. Color Palette (`src/styles.css`)

| Role                       | Hex                   | Meaning / Usage                                      |
| :------------------------- | :-------------------- | :--------------------------------------------------- |
| `--background`             | `#F5F7FA`             | Page canvas                                          |
| `--card` / `--surface`     | `#FFFFFF`             | Flat white cards with 1px `#D9E0EA` border (no glow) |
| `--foreground` / `--navy`  | `#0B2545`             | Deep navy headers & primary text                     |
| `--muted-foreground`       | `#475569`             | Secondary labels                                     |
| `--primary` / `--positive` | `#0F7B55`             | Solid green main buttons & money coming in           |
| `--destructive`            | `#B3261E`             | Money to pay & delete confirmations                  |
| `--warning` / subtle       | `#B45309` / `#FEF3E2` | Amber **only** for Pending or Overdue                |

No gradients and no emojis anywhere in the UI.

---

## 2. Typography & Spacing

- **Single Font:** `Inter` everywhere (**no monospace fonts**).
- **Sizes:**
  - Body text: **`16px` minimum**
  - Labels & chips: **`14px` minimum**
  - Main amounts: **`28px`** bold with `tabular-nums` (`whitespace-nowrap`)
- **Spacing:** `16px` side spacing (`px-4`), `8px` vertical grid, `48px` (`min-h-12`) interactive height.

---

## 3. Buttons & Navigation

- **Three Button Types:**
  1. Primary (`#0F7B55` solid green, max one per screen)
  2. Secondary (`outline`, `#FFFFFF` background with border)
  3. Text link
- **Popups -> Full Screen Pages:** Details, Add/Edit, Payment, and Ledger views use `FullScreenPage` with a top-left **Back** arrow (`← Back`).
- **Logo:** Geometric **AT** monogram (`AppLogo` / `/logo-at.svg`) in navy `#0B2545` & green `#0F7B55`, shared across Login, Header, App Icon, and PDFs.

---

## 4. Formatting Rules (`src/lib/formatters.ts`)

- **Truck Numbers:** Single spaced format on one line (`MH 05 GA 4949` via `formatTruckNo`).
- **Weights:** Always kept with unit (`39.06\u00A0t` via `formatTons2`).
- **Amounts:** Never break across lines (`₹13,21,217` whole on cards, `₹13,21,217.68` on details & PDFs).
- **Party Names:** Clean commas & Title Case (`Radha Krishna Traders`, `Maheshwari`, `Deepraj`).
- **Dates:** `"5 Dec 2026"` (`formatDateUI`); Months `"Dec 2026"` (`formatMonthUI`).
