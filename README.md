# Bean to Billion

Turn-based business sim, built as an installable PWA for iPhone. Start with one coffee shop in one of ten world cities, grow into a global conglomerate.

Design: [docs/GAME_DESIGN.md](docs/GAME_DESIGN.md) · Decisions: [docs/DECISIONS.md](docs/DECISIONS.md)

## Develop

```powershell
$env:Path = "C:\Program Files\nodejs;" + $env:Path   # npm is not on PATH on this machine
npm install
npm run dev        # http://localhost:5180 (also on your LAN via --host)
npm test           # all tests
npm run check      # types and tests of everything at the same time
npm run typecheck
npm run build
```

## Layout

- `packages/engine` — deterministic headless simulation (integer cents, seeded RNG substreams, pure `resolveWeek`).
- `packages/app` — React PWA (portrait, iPhone-first).
- `packages/plan` — city plans: water, streets, districts, lots and monuments of the ten cities.
- `packages/city` — the 3D city (three.js): models, façades, light, renderer. See [docs/CITY_AND_UI_GUIDE.md](docs/CITY_AND_UI_GUIDE.md).
- `packages/art` — hand-made isometric SVG components + palette.
- `ios` — thin iPhone app around the website (trial), built by GitHub. See [ios/README.md](ios/README.md).
- `tools/sim-cli` — headless balancing runs (from M1).

## Install on iPhone

Open the GitHub Pages URL in Safari → Share → **Add to Home Screen**. Saves live in the app's IndexedDB; export a backup regularly (iOS may clear storage of unused web apps).
