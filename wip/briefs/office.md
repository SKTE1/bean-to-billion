# Brief: the head office

The office is where the player leads the company: twelve departments behind one door. You redesign these pages.

**Your files**: `packages/app/src/places/OfficePlace.tsx`, `ChainDept.tsx`, `CSuiteDept.tsx`, `GrowthDept.tsx`, `ResearchDept.tsx`, `SupplyDept.tsx`, `OwnersDept.tsx`, `MarketDept.tsx`, `src/tabs/DeskTab.tsx`, `src/tabs/FinanceTab.tsx`, `src/css/office.css`, new files for these parts. Not yours: `FloorsDept.tsx` (office teams, another builder), the shared parts in `components/` and `ui/` (the theme builder redraws icons, portraits, cards, inbox and goals at the same time under the same names; use them by name).

- **Way in**: twelve equal tiles in three rows cost half the screen on every page. Find something better: a start page of the office with the desk and clear groups (today, people, growth, money, market), and a small way to switch when you are inside a department. Badges for what waits. Locked departments say what unlocks them.
- **Desk**: what needs a decision today, in order of importance, with the money and a direct button; then goals and news. Empty desk = a nice moment, not an empty page.
- **Chain** (standards for all cafés), **C-suite** (executives with portrait, what they take over from you, what they cost and bring, candidates to compare side by side), **growth** (proposals with place, picture strip or map link, cost, expected result, confidence; approve or not), **R&D** (a real tree or path of research with effects, cost and time), **supply** (beans, contracts, roastery as a clear chain from farm to cup), **owners** (who owns what as a ring or bar, investors, dividends), **rivals** (market share per city or district, moves of the chains, what you can do), **finance** (result, balance, cash forecast with charts; `ui/LineChart.tsx` and `Sparkline` exist), **marketing** and **HR** (budget and team per café; with many cafés: group per city, act on many at once).
- For each page: first the state in one look, then what you can do, then details. Fewer words, more structure. Large groups (80 cafés, ten cities in `y7.json`) must stay usable: group, sort, fold. Small ones (one café, new game) get an inviting page.
- Icons by name instead of emoji (`<Icon name=… />`; an emoji from the engine such as `DEPARTMENTS[d].icon` may be passed as name too), `<Portrait>` for people, colours only by variables, light and dark.
- Every function that is there now must remain, with the same decisions to the engine. No changes in the engine.

Check everything with `y7.json`, `y4.json`, `grow.json` and a new game, in both themes, at 375 × 667 and 393 × 852 and 430 × 932.
