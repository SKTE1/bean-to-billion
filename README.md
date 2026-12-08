# Bean to Billion

Turn-based business sim, built as an installable PWA for iPhone. Start with one coffee shop in one of ten world cities, grow into a global conglomerate.

Design: [docs/GAME_DESIGN.md](docs/GAME_DESIGN.md) · Decisions: [docs/DECISIONS.md](docs/DECISIONS.md)

## Develop

```powershell
$env:Path = "C:\Program Files\nodejs;" + $env:Path   # npm is not on PATH on this machine
npm install
npm run dev        # http://localhost:5180 (also on your LAN via --host)
npm test           # engine tests
npm run typecheck
npm run build
```

## Layout

- `packages/engine` — deterministic headless simulation (integer cents, seeded RNG substreams, pure `resolveWeek`).
- `packages/app` — React PWA (portrait, iPhone-first).
- `packages/art` — hand-made isometric SVG components + palette.
- `tools/sim-cli` — headless balancing runs (from M1).

## Install on iPhone

Open the GitHub Pages URL in Safari → Share → **Add to Home Screen**. Saves live in the app's IndexedDB; export a backup regularly (iOS may clear storage of unused web apps).
