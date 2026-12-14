# Aarav Traders — Design System (`DESIGN_SYSTEM.md`)

A calm, serious, corporate finance and logistics design system modeled after **SAP / HDFC Business / Tata-style enterprise interfaces** — optimized for high readability, zero numeric ambiguity, and effortless use by non-technical and elderly partners across desktop (`1440px`, `1024px`, `768px`) and mobile (`390px`, `360px`).

---

## 1. Color Tokens (`src/styles.css`) — **Zero Green Anywhere**

Green and emerald are strictly prohibited across the entire product (buttons, tabs, chips, cards, borders, charts, logo tile, focus rings).

### Light Theme

| Token                                          | Hex                   | Usage                                                         |
| :--------------------------------------------- | :-------------------- | :------------------------------------------------------------ |
| `--background`                                 | `#F5F6F8`             | Page canvas                                                   |
| `--surface` / `--card`                         | `#FFFFFF`             | Flat white cards, drawers, modals, header                     |
| `--border`                                     | `#E3E6EB`             | Crisp 1px card & table borders                                |
| `--foreground`                                 | `#111827`             | Primary headings, figures, **Profit (+)** & **Received** text |
| `--muted-foreground`                           | `#4B5563`             | Secondary text & labels (never lighter than `#4B5563`)        |
| `--primary` / `--primary-hover`                | `#1E3A5F` / `#162C49` | Deep navy primary buttons, active tabs, logo tile, main chart |
| `--ring` / `--info`                            | `#2563EB`             | Blue links & keyboard focus rings                             |
| `--destructive` / `--destructive-subtle`       | `#B42318` / `#FDECEA` | Dark red overdue, amount payable & destructive actions        |
| `--warning` / `--warning-subtle`               | `#B45309` / `#FEF3E2` | Amber warning, Sardarji Commission & partial status           |
| `--neutral-status` / `--neutral-status-subtle` | `#475569` / `#EEF1F5` | Neutral slate settled status (Paid, Completed, Exact Weight)  |
| `--chart-1` / `--chart-2`                      | `#1E3A5F` / `#94A3B8` | Deep navy primary bars + neutral grey comparison bars         |

### Dark Theme (_Dark Industrial_)

- `--background`: `#14171C` (charcoal)
- `--surface` / `--card`: `#1C2027`
- `--border`: `#2A303B`
- `--foreground`: `#F3F4F6`, `--muted-foreground`: `#9CA3AF`
- `--primary`: `#5B8DEF` (hover `#4A7DE0`, dark ink `#0F172A` for WCAG AA contrast)
- `--warning`: `#FBBF24` (amber only for warnings), `--destructive`: `#F87171` — **no green**.

### Semantic Signal Rules

- **Profit & money received:** Rendered in bold dark ink (`#111827`) with an explicit `+` sign and plain `"Profit"` label — never green.
- **Colour is never the only signal:** Always pair status and financial direction with `+`/`−` signs, icons (`Check`, `AlertTriangle`, arrows), and plain words.

---

## 2. Typography & Elderly-Friendly Ergonomics

- **Single UI Font:** `Inter` (`400`, `500`, `600`, `700`) for all text, headings, labels, amounts, and tables.
- **Monospace Font:** `JetBrains Mono` reserved **exclusively** for truck numbers (`MH43BG6824`).
- **Minimum Sizes:**
  - Base body text: **`16px`**
  - Table text: **`15px`**
  - KPI numbers: **`28px–32px`** semibold with `tabular-nums`
  - Smallest allowed label/chip text: **`13px`** (nothing under `13px`)
- **Numbers:** Every monetary value and weight uses `tabular-nums` and right-alignment inside tables.

---

## 3. Spacing, Surface & Button Rules

- **Flat Cards:** Pure flat white cards (`rounded-xl border border-border bg-card`) with generous spacing — **no gradients, no glow effects, no heavy shadows**.
- **Primary Actions:** At most **one obvious primary button** (`#1E3A5F`) per screen, minimum **`48px`** (`h-12`) height, plain everyday labels (`"Add New Load"`, `"Record Payment"`, `"Save"`).
- **Plain Vocabulary:** Use clear terms (`"Sardarji Commission"`, `"Weight Difference"`, `"Sold & Delivered"`) while preserving familiar Tally/accounting terms (`"Khata"`, `"Ledger"`).
- **Destructive Actions:** Always use `#B42318` with a plain confirmation dialog (`ConfirmDialog`).

---

## 4. Standardized UI Primitives (`src/components/ui/`)

- `Button` (`primary | secondary | outline | ghost | danger | link`, `min-h-12` default `48px` height, `loading` spinner)
- `FormField`, `TextInputField`, `SelectField`, `DateField` (`48px` height, `16px` text, label, helper, inline error)
- `StatCard` (`default` flat white card or `hero` deep navy card, `28–32px` KPI figures, zero green/glow)
- `StatusChip` (`neutral | rose | amber | info`, `13px+`, paired with icons & text — zero green)
- `DataTable` (`15px` table cells, `13px` sticky header, right-aligned `tabular-nums`)
- `SideDrawer` (`560–640px` right drawer on desktop, full-screen sheet on mobile, sticky header/footer)
- `ConfirmDialog`, `SegmentedControl`, `EmptyState`, `Skeleton`, `Dialog`, `Toast` (`sonner`)

---

## 5. Display Formatting Rules (`src/lib/formatters.ts`)

- **Dates:** `"5 Dec 2026"` (`formatDateUI`) everywhere in UI (native date inputs keep `YYYY-MM-DD`).
- **Months:** `"Dec 2026"` (`formatMonthUI`), never `"2026-12"`.
- **Money:** Whole rupees on KPI cards (`formatINRWhole` → `₹27,74,336`), compact lakhs/crores when tight (`formatINRCompact` → `₹27.74 L`), 2 decimals in detail/ledger/tables (`formatINR2` → `₹27,74,335.68`).
- **Tonnage:** Always 2 decimals in UI display (`formatTons2` → `32.32 t`); input fields still accept 3 decimals.
- **Party Names:** `sanitizePartyName` cleans duplicated commas (`"Prabhudeva textile,, Bhivandi"` → `"Prabhudeva textile, Bhivandi"`) on display without modifying stored data.
