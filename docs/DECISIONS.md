# Decisions log

Append-only. Each entry: date, decision, why.

- **2026-12-08 — Fresh project.** No code reused from Roast Empire / Imperium & Co; lessons only.
- **2026-12-08 — Original IP.** Inspired by the *genre* of mobile business sims; own name, art, companies and text.
- **2026-12-08 — English UI, all money in USD (integer cents).** City cost differences come from per-city data, not FX.
- **2026-12-08 — Playability first.** Target 1–3 min per turn; CEO Inbox ≤ ~5 items/week; every system has sane defaults; A-core before B/C features (see GAME_DESIGN §0).
- **2026-12-08 — Entity model from day one.** Holding + per-business entities with shareholders, so separate IPOs/acquisitions later need no rewrite.
- **2026-12-08 — Stack.** npm workspaces; engine = zero-dep deterministic TS; app = React 19 + Vite 8 + Zustand 5 + vite-plugin-pwa 2. Engine moves into a Web Worker in M1/M2 when weeks get heavy.
- **2026-12-08 — Dev port 5180** (5173 is used by Roast Empire).
