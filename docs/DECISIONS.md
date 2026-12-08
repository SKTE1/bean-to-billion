# Decisions log

Append-only. Each entry: date, decision, why.

- **2026-12-08 — Fresh project.** No code reused from Roast Empire / Imperium & Co; lessons only.
- **2026-12-08 — Original IP.** Inspired by the *genre* of mobile business sims; own name, art, companies and text.
- **2026-12-08 — English UI, all money in USD (integer cents).** City cost differences come from per-city data, not FX.
- **2026-12-08 — Playability first.** Target 1–3 min per turn; CEO Inbox ≤ ~5 items/week; every system has sane defaults; A-core before B/C features (see GAME_DESIGN §0).
- **2026-12-08 — Entity model from day one.** Holding + per-business entities with shareholders, so separate IPOs/acquisitions later need no rewrite.
- **2026-12-08 — Stack.** npm workspaces; engine = zero-dep deterministic TS; app = React 19 + Vite 8 + Zustand 5 + vite-plugin-pwa 2. A week resolves in well under a millisecond, so the Web Worker is postponed until multi-city/multi-shop states need it.
- **2026-12-08 — Dev port 5180** (5173 is used by Roast Empire).
- **2026-12-08 — Prices are customer prices incl. sales tax** in every city (US too); net revenue = gross / (1 + rate). Sales tax is settled quarterly, corporate tax quarterly on the quarter's profit with loss carry-forward.
- **2026-12-08 — Double-entry ledger per entity** (signed cents, sum = 0, tested every week in every city). Inventory is revalued to physical stock each week.
- **2026-12-08 — Founder works the bar** (45 unpaid h/week in the first café) — realistic for a starter and keeps week-1 costs survivable.
- **2026-12-08 — Fresh milk & food are bought within the week**; beans and cups follow a days-of-stock policy with 20% safety stock, reordered on *demand* (not on what sold).
- **2026-12-08 — Foot traffic doesn't scale with city size**; big cities instead have more and better rivals. Car-centric cities (LA, Dubai) get lower walkability.
- **2026-12-08 — Decisions queue in the UI and apply on Next Week**; Skip stops early on any warning.
- **2026-12-08 — Clean white UI** with black/grey accents (user feedback). Week button top-right shows "W<n> <year>" and plays the week; no skip button. Every week opens a report sheet: income/expenses/net/cash, per-shop drill-down, "Your business" and "Around the world" news.
- **2026-12-08 — Shops are named after their street** and the Shop tab has a shop picker.
- **2026-12-08 — Rival cafés open and close** (real effect on district competition); profitable streets attract copycats. Schema v3.
- **2026-12-08 — Event system (M2c).** Data-driven `EventDef`s with conditions, cooldowns, chains and choice cards; effects are temporary modifiers (demand per segment, capacity, quality, ingredient/utility costs, wage level) or permanent changes (footfall, rents, wages, rivals). Unanswered decisions fall back to a default at the next week. Max one new decision card per week to keep turns short. Schema v4.
- **2026-12-08 — M2 done.** Fit-out designer with live forecast (`forecastShop` runs the real shop model for a year in ~2 ms), team/operations controls, events, iso city map, animated interior, mentor tips (state-driven, dismissible, can be turned off), export/import backups. Save *slots* (3) were dropped in favour of autosave + file export — simpler on iPhone; revisit with Supabase sync in M10.
- **2026-12-08 — Dev note:** Vite's watcher on this machine sometimes caches a half-written file (writing files via shell heredocs). Restart the dev server if a module "does not provide an export".
- **2026-12-08 — Pivot: the city map is the home screen** (user request, inspired by the map-first layout of mobile tycoon games; all art our own). Full-screen pan/pinch iso city (4×4 blocks, roads, water, park) with pins: head office (departments CEO Desk / Finance / Marketing / HR), bank (loans), real-estate agency (listings), every café, for-lease pins, stock exchange and startup hub (locked until M6/M7). HUD: cash pill + week button on top; inbox, city pill and menu at the bottom. Every building opens a full-screen page with a fixed header and a fixed action footer.
- **2026-12-08 — Layout bug fix:** the lease "Sign" button could fall below the screen on iPhone (flex scroll area without `min-height: 0`). All pages now use header / scrolling body / fixed footer; entry animations are opacity-only.
- **2026-12-09 — Bank actions are instant** (`applyInstant`), with a toast for success/failure; weekly simulation still applies everything else on the week button. Fixes "repay does nothing" (it was queued until next week without feedback).
- **2026-12-09 — Credit line (kaskrediet):** limit up to $15k (+$10k with a Finance floor), 1% arrangement fee, base + 6.5% on drawn, 0.5% on undrawn, auto-covers negative cash. Own ledger account `credit_line`. Schema v5.
- **2026-12-09 — Head office is rented per floor** (150 m², one department each: Finance, Marketing, HR) with weekly rent + a specialist's salary and a 2-month deposit. Departments unlock their page and give a perk (Finance: books, −0.5% loans, bigger credit line; Marketing: +25% marketing effect; HR: more/better applicants, happier staff). CEO Desk is always available.
- **2026-12-09 — Two property markets:** coffee premises (lease, 🔑 pins) and development land (🏗️ pins, `landPlots`) with a "best use" from the district (business → office, shopping → mall, old town → hotel, residential/university → apartments). Developing land is part of the property sector (M5); plots already trade. The real-estate agency pin is gone.
- **2026-12-09 — M3a: multiple cities.** `state.cities` lists entered markets; `enterCity` (instant) charges an entry fee (≈ $6k × construction index) and creates districts, coffee premises, land and applicants, seeded per (seed, city) so it's deterministic. The bottom city pill opens a city switcher; the map, premises and land lists follow the viewed city; the head office lives in the HQ city. Schema v6 with `migrateState` from v5 (first save migration).
