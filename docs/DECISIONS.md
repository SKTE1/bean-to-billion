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
