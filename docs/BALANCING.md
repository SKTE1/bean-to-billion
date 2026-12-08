# Balancing

Run the matrix (30 seeds × 10 cities, 2 years, single shop on autopilot):

```powershell
npm run sim -- matrix 30 sensible
npm run sim -- matrix 30 flashy
npm run sim -- trace lisbon sensible
```

- **sensible** — best traffic-per-rent listing it can afford with a ≤$40k starter loan, 2-group machine, cosy decor, specialty beans, city-norm prices.
- **flashy** — priciest affordable spot, 3-group machine, designer decor, single-origin beans, max loan.

## Baseline after M1 (2026-12-08)

| City | Label | sensible bankrupt | break-even wk | cash @104 |
|---|---|---|---|---|
| Lisbon | Easy | 0% | 8 | $115K |
| Madrid | Easy | 0% | 10 | $105K |
| Brussels | Moderate | 0% | 9 | $151K |
| Osaka | Moderate | 0% | 8 | $152K |
| Dubai | Challenging | 0% | 11 | $172K |
| Paris | Challenging | 10% | 11 | $118K |
| Sydney | Hard | 27% | 17 | $41K |
| London | Hard | 30% | 18 | $41K |
| Los Angeles | Brutal | 40% | 24 | $45K |
| New York | Brutal | 33% | 14 | $101K |

Targets: easy cities ≈0% bankrupt with modest returns; expensive cities carry real risk but higher upside for well-capitalised players. "Break-even" = first two consecutive profitable weeks (shop opens in week 2).

## Levers

- `data/cities.ts` — wages, rent, prices, taxes, `walkability` (car cities have less foot traffic), `sizeFactor` (more rivals), `constructionIndex`.
- `market.ts` — rival quality rises with city difficulty.
- `shop.ts` — `segmentUtility` is squashed with `tanh` so no café can take a whole street; awareness growth `k` sets ramp-up speed.

## Known gaps (later milestones)

- Dubai and Brussels are a bit generous; named rivals that respond (M3) and events (M2) should add risk.
- Flashy beats sensible in rich cities: premium positioning works too reliably until rivals react.
- Founder works 45 unpaid hours in the first café; no founder salary yet.
