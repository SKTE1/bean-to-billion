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

## After events (M2c, 2026-12-08)

72 events (shop 33, district 10, city 12, world 17 incl. chains). Rates per week: 18% per open shop, 12% per active city, 7% world; max 1 new decision card per week. The sim bot always takes the default (usually passive) answer, so real players should do better.

| City | sensible bankrupt | cash @104 |
|---|---|---|
| Lisbon | 0% | $96K |
| Madrid | 0% | $86K |
| Brussels | 0% | $130K |
| Osaka | 0% | $133K |
| Dubai | 3% | $150K |
| Paris | 10% | $94K |
| Sydney | 40% | $17K |
| London | 43% | $41K |
| Los Angeles | 50% | $30K |
| New York | 37% | $84K |

Hard cities are now genuinely risky for a passive single-shop player. Revisit once the mentor/tutorial and managers exist.

## Full-game run (v0.22.1, 2026-12-10)

`BALANCE=1 YEARS=20 CITIES=lisbon,paris,new_york npx vitest run test/balance.test.ts --silent=false` — a sensible bot (opens sites that pay back within a year, growth officer, managers, office/research/roastery, C-suite when profit allows, answers lawsuits, restaurants → hotels → property → AI when unlocked).

| Start | $1M | $5M | $25M | $100M | $250M | $1B | Year 20 |
|---|---|---|---|---|---|---|---|
| Lisbon | wk 118 (y2.3) | 287 (y5.5) | 330 (y6.3) | 443 (y8.5) | 966 (y18.6) | — | $291M, 94 cafés |
| Paris | 110 (y2.1) | 283 (y5.4) | 336 (y6.5) | 489 (y9.4) | 972 (y18.7) | — | $288M, 102 cafés |
| New York | 70 (y1.3) | 297 (y5.7) | 362 (y7.0) | 575 (y11) | — | — | $229M, 103 cafés |

Fixes from this run:
- Shop forecast now includes a store manager (when you run most cafés with one) and the profit your own nearby cafés lose (cannibalisation). Before, even the Chief Growth Officer kept proposing sites that lowered total profit: the bot reached 333 cafés with the same profit as 86.
- Poaching: rivals bid over the market wage, matching no longer compounds, managers paid ≥12% over market aren't approached.
- Dividends from subsidiaries to the parent are no longer taxed twice (they go straight to retained earnings).

Open: after ~year 9 the coffee chain saturates (~90–100 cafés across 10 cities, ~$10M profit/yr); growth then comes from restaurants and hotels. $250M (AI lab) takes ~18–19 years for this bot and $1B is out of reach without IPO/investing. An ignored lawsuit is ruled against you in full and can sink a mid-size chain that doesn't borrow.

## Late game speed-up (v0.23.0, 2026-12-11)

- Street footfall grows 2% a year (up to 2×) for cafés and restaurants (`marketGrowth` in calendar.ts): chains keep growing past ~100 cafés.
- AI lab unlocks at $150M (was $250M). API market $9M/week at the start (was $25M); enterprise contracts ~$280K/week × size (was $600K); value multiple 2–8× revenue run-rate (was 3–12×).

Bot run (bot saves up for the AI lab once it opens):

| Start | $25M | $100M | $250M | $1B |
|---|---|---|---|---|
| Lisbon* | y6.2 | y7.0 | y9.4 | y12.3 |
| Paris | y6.1 | y7.3 | y10.1 | y13.6 |
| New York* | y6.4 | y7.5 | y11.5 | y14.9 |

*Lisbon and New York were measured before the last AI cut; with it, expect $1B about a year later.

## The big test (v0.30.3, 2026-12-24)

First two years, 8 careful runs per city (`tools/sim-cli`, `matrix 8 sensible`): bankrupt 0% in Lisbon, Madrid, Brussels, Osaka, Dubai, Paris and New York, 13% in Sydney, 25% in London and Los Angeles.

Later, with a sensible bot: $1M after 1–2.3 years, $100M after 3.3–5.2 years. None reached $1B in the 5.5 to 7.5 years they played.

Two years of doing nothing with a company worth $1.8B (123 cafés, 128 restaurants, a lab):

| | Before | After |
|---|---|---|
| Profit in 2 years | $569M | $360M |
| of which restaurants | $248M | $92M |
| of which AI lab | $260M | $207M (a running game; $96M where the market calmed down from the start) |

Per year, without any skill: buildings yield 5–8%, monuments 5–6%, a bit of every share 3–14%, cheap shares up to 30% in a good stretch. Going public and buying back loses money every time.

## Franchise and supermarkets (v0.31.0, 2026-12-24)

Three years with a bot that accepts partners with a skill of 0.4 and up, helps with every trouble and fills shelves that pay back within 60 weeks:

| | Partners' cafés | Franchise, third year | Shelves |
|---|---|---|---|
| 82 own cafés, worth $117M | 93 | $2.3M | 5 cities, $13K a week |
| The same company cut down to 10 cafés | 43 | $0.7M | 3 cities, $5K a week |

The big company made $16.0M in the third year against $12.4M without the two (its roastery grew as well). How many people call and how much their cafés sell depends on how well you are known times the size of your own chain (`worldFame`), so ten cafés are not enough to live off your name.

Fees, four years, the company with 82 cafés, measured before the size of the chain counted. All of them end close together, so it is a choice and not a trick:

| Fee | Partners' cafés | Fourth year | In total |
|---|---|---|---|
| 4% | 224 | $3.4M | $9.1M |
| 6% | 153 | $3.9M | $8.8M |
| 8% | 123 | $3.8M | $8.5M |
| 5%, after two years 10% | 81 | $3.7M | $8.9M |

All ten supermarkets need a roastery of about 18,000 kg a week next to 80 cafés, and then bring about $43K a week. The fees for all ten are about $830K together.

Full Coffee factory (25,000 kg, cafés 7,900, sacks 5,500, ten supermarkets that ask 13,250): Two factories for $2.6M promises $25K a week, paid back in about 106 weeks. Over ten weeks an upgrade measured $27K a week more than waiting (with running costs $2K a week higher than now). Coffee campus loses money until there are far more cafés.

## Coffee farms (v0.32.0, 2026-12-24)

A company with 82 cafés, a coffee factory and ten supermarkets, $40M extra to spend, three years (`f_shot`, seed 11). Profit in the third year:

| Buys | Farms | Spent | Own beans (blend / specialty / single) | Profit |
| --- | --- | --- | --- | --- |
| nothing | 0 | $0 | 0 / 0 / 0% | $18.1M |
| only Vietnam | 9 | $5.1M | 75 / 0 / 0% | $17.7M |
| every blend farm | 78 | $46.0M | 100 / 0 / 0% | $16.2M |
| what pays back within 4.5 years | 29 | $20.6M | 100 / 100 / 100% | $21.2M |

Every country pays back in about three years in normal weather when you roast all of it, and in more than nine when you sell it at the farm. Before this version a farm in Vietnam paid back in one year whatever you roasted.

## Offers for a company you put up for sale (v0.32.0)

400 tries of a year per company (`away3`): the first offer comes after 3 weeks (9 at the slow end) for hotels, properties and restaurants, and is about 103% of the value. For a lab it takes 5 weeks (16) and is about 113%. Waiting a whole year brings the best offer to 125% and 133%.

## Following the clean-up (v0.32.2, 2026-12-24)

Measured on a test game with 129 restaurants (30 bistros in one district) and 123 cafés, 40 weeks later, average of the last 26 weeks:

| | restaurants | they earn a week | cafés earn a week |
|---|---|---|---|
| keep all | 129 | $925K | $461K |
| follow the advice (66 restaurants, 5 cafés closed) | 63 | $1,284K | $485K |

`ordinaryProfit` against what the restaurants really earned: within 12% each time. After a year of saying yes to every café and restaurant plan of the new advisor (three test games, 48 places opened) `tooMany` finds nothing to close.

## What people leave on the balance, and the store boss (v0.48.3, 2026-12-26)

A big group with a lab of 100,000 chips, its balance held at about $39M for 65 weeks (`poor`):

| | researchers | best model | weeks a model waited for money | lowest balance |
|---|---|---|---|---|
| four weeks of costs always | 19 to 19 | 95.1 to 95.1 | 66 | $41M |
| depends on the surplus | 19 to 37 | 95.1 to 113.5 | 0 | $43M |

With $15M the balance never went below $12M in a group that loses a little, which still keeps the full four weeks. A small company (worth $97M) plays 60 weeks exactly the same.

The boss of a home chain in Dubai with 13 stores, two years, balance $39M at the start: before, new stores in weeks 14, 34 and 55; now in weeks 4, 18 and 32. Both end with 17 stores and $503K a week (without building: 13 stores and $417K).

## A chain that fits every city (v0.49.0, 2026-12-26)

Only the stores, 18 seeds, all ten cities open, a CEO from week 14 and $1M a week extra. "Back in" is all the money put in, divided by the profit of that moment.

| | year 1 | year 2 | year 3 |
|---|---|---|---|
| food, steady, before | 9 stores, 2.4 cities | 30, 2.4 cities, 2.3 y | 81, 3.8 cities, $931K a week, 2.5 y |
| food, steady, now | 9 stores, 7.1 cities | 30, 8.9 cities, 2.2 y | 92, 9.4 cities, $1,538K a week, 1.9 y |
| beauty, steady, before | 9, 2.4 cities | 30, 2.6 cities, 2.4 y | 78, 5.1 cities, $700K, 2.8 y |
| beauty, steady, now | 9, 8.1 cities | 32, 9.6 cities, 2.7 y | 96, 9.8 cities, $991K, 2.6 y |
| home, steady, before | 9, 2.3 cities | 25, 3.1 cities, 2.9 y | 46, 4.9 cities, $1,009K, 2.9 y |
| home, steady, now | 8, 4.4 cities | 25, 7.8 cities, 3.3 y | 61, 8.6 cities, $1,460K, 2.9 y |

The first year is dearer (6 to 8 years to pay back instead of 3 to 4), because of the warehouses. After that spreading pays, most of all for food. With $100K a week a chain has 8 to 19 stores in 3 to 6 cities after three years, against 13 to 33 in 3 to 4 before.

What a difference costs (5%, 8% or 12%) hardly matters for the total; without the double first store food paid back in 1.7 years. A chain of one store on "Fast" kept 43% quality at the lowest, 32% without the floor. "About n stores in a year" is usually a little low; a chain with a lot of money and a slow CEO can end at half of it.

## v0.50.0 — Renting out idle chips, and the players' budget

A big lab with 150,000 own chips, of which about 91,000 idle once the running training ends, 78 weeks.

| price a chip a week | brings a week | group money after 78 weeks |
|---|---|---|
| nothing (before) | 0 | — |
| $90 | $8.2M to $8.9M | +$610M |
| $65 (now) | about $5.9M | not measured apart |

$65 is less than the power and wear of an own chip, so building to rent out loses money. A small lab hardly changes.

The players' budget, one football club with two stars and a chair, three seasons played with a fixed budget. "Said" is what the page says, after tax; "got" is the average of year two and three, before tax.

| budget | said: strength, place, a week | got: strength, a week |
|---|---|---|
| Careful | 66, 4th, +$190K | 70, +$110K |
| Normal | 71, 2nd, +$120K | 75, +$110K |
| Big | 76, 1st, −$20K | 80, −$30K |
| All in | 79, 1st, −$240K | 83, −$210K |

The team got stronger than said because one of the stars was 20 and still growing. One game, not an average of many.

## v0.51.0 — Contracts and the app of the lab

A big lab (150,000 own chips, 93,000 idle, best model of the world, customers bring $31M to $33M a week), 78 to 91 weeks.

| | a week |
|---|---|
| contracts before, all signed | $1.4M |
| contracts now, all signed (average / after a year) | $3.5M / $5.5M, and $1.4M in one-off payments |
| app on 55,900 chips, normal price, big advertising, after a year | $19.5M in sales, about $9M left after shops, advertising and the rent of idle chips |

The app loses money in the first months: $5.4M of profit a week after 12 weeks against $8.0M without. After a year it is $21.7M against $12.7M. Building new datacenters only for the app hardly pays: a chip brings about $280 a week after the shops, and costs about $210 in power and wear. A small lab far behind the top gets no contracts, as before.

## v0.52.0 — Clubs, plans, upgrades and startups

One game each time, not an average of many.

**Growth officer**, a group that earns $54M a week. Saying no to all plans for a year: 47 plans before (one chain 11 times), 15 now without repeats. Saying yes to all plans for 60 weeks: 58 plans for $1,722M that promised $7.7M a week before (back in 4.3 years), 11 plans for $337M that promised $1.8M a week now (3.7 years). A group of $1.8B that says yes for 90 weeks ends at $3,994M instead of $3,490M. What plans promised a week and what came: $2,970K and $3,321K.

**Head of upgrades**: 6 jobs left in a group that did nearly all by hand, $4.8M for $230K a week. A smaller group: hotels from $200K to $227K a week and buildings from $198K to $234K after 170 weeks.

**Clubs** after 12 years: a third division club bought for $27M worth $407M in good hands; second division $22M to $274M and $50M to $372M; a first division club of $165M $330M to $370M; a small one of $6M with a careful chair $30M.

**Training ground**, 8 years, full level against none: strength 77.9 against 76.2, average place 2.0 against 2.1, profit $759K a week against $702K, worth $424M against $378M.

**Board representative**

| | bought | worth of all startups after | cash after |
|---|---|---|---|
| large group, 40 weeks: nothing | $0 | $569M | $2,401M |
| most promising | $45M | $660M | $2,373M |
| everything | $120M | $794M | $2,300M |
| smaller group, 80 weeks: nothing | $0 | $16M | $614M |
| most promising | $6M | $30M | $608M |
| everything | $76M | $232M | $553M |

Startups double or triple the money on paper within a year or two, also the weak ones together. That was so before; the representative only makes it less work. It stays small next to the group because only a few rounds open every month. Making startups fail more often is an open question for the player.

**Roastery** with an own supermarket chain: 13,635 kg a week becomes 14,458 kg at once and 15,627 kg after half a year. Shops pay little for a kilo: $171K a week becomes $181K and $195K.

## v0.53.0

**Startups**, every package bought at its price, until sold, failed or six years on (3,566 lots, 5 worlds, no votes in the board):

| | before | now |
|---|---|---|
| everything | 2.9 times, 76% a year | 1.3 times, 9% a year |
| only the best scores | 5 times, 124% a year | 2.2 times, 31% a year |
| the weak ones | – | 0.45 times |
| lots that lose more than half | 82% | 73% |

Choosing now matters more than buying a lot. A good board member adds something on top; that is not in the table.

**Store chains** of a large group, seven chains taken over, 65 weeks, profit a week in the last quarter and all profit together:

| | a week | all |
|---|---|---|
| before, left alone | $8.0M | $493M |
| now, left alone | $6.4M | $413M |
| extras only | $8.0M | $505M |
| extras and answers | $8.7M | $533M |
| the same, plan "be loved" | $8.8M | $547M |
| the same, plan "earn" | $8.0M | $515M |
| the same, plan "grow" | $8.8M | $526M |

Left alone the chains earn 16% less than before; steered well 4 to 11% more, so choosing makes a difference of about 30%. One world, one group: the size of the effect differs per game. An extra that people want pays itself back in half a year to two years, one that few want in six years or never.

**AI contracts**, large lab two points ahead, 78 weeks, everything signed: $7.8M a week before, $8.7M now, with nine kinds instead of six and ten questions. Money per contract is bound to the same room as before.

## v0.54.0

One world per save, everything left to the chief, all contracts signed that could be signed.

**A top lab** (150,000 chips, 46 researchers), a week, in millions:

| after | | customers | contracts | app | profit | best model, best rival |
|---|---|---|---|---|---|---|
| start | | $29.6M | $3.0M | $5.5M | $19.2M | 121.9 (now 125.8), 124.5 |
| a year | before | $28.0M | $5.5M | $25.5M | $31.0M | 121.9, 127.9 |
| | now | $55.8M | $9.9M | $25.5M | $26.0M | 129.9, 128.0 |
| a year and a half | before | $24.7M | $5.3M | $25.5M | $32.1M | 121.9, 130.0 |
| | now | $60.3M | $16.4M | $25.5M | $41.5M | 130.8, 131.0 |
| two years | before | $24.1M | $5.7M | $25.5M | $33.4M | 121.9, 130.0 |
| | now | $49.0M | $17.4M | $25.5M | $43.7M | 133.3, 131.0 |

Sales double, profit after two years is about 30% higher. In the first year profit is lower: the chief rents chips for a run that before never started. Before, that lab waited more than two years for a model that would not even have been better.

**A lab in the middle** (100,000 chips, model 95 at the start): $48.5M from customers after a year and a half, it was $28.6M; profit $13.7M, it was $12.0M. **Small labs**: one with 2,000 chips is the same to a tenth for two years. One with 6,000 chips is the same for half a year; after two years it has $13.3M from customers where the run before had $25.5M, because luck gave that one a model of 97.5 instead of 88.5. So nothing got easier for those who start.

**The chief starts a training for two points or more**, and after a year without a new model for less. With one point as the limit a small lab kept its chips busy for half a year with a step of one point, just before it could pay for a much bigger one.

**Lab worth**: rent for training counts for half a year after it ended. Without that the same lab went from $10B to $23B in the week a training stopped.

**Clubs left alone or run by the chair**, two clubs, three years: with the chair the wages end at 107 and 85% of the limit (left alone 142 and 130%). The big club stays first either way; the small one ends between 4th and 7th with the chair, and between 2nd and 5th when nobody minds the money. The chair does not sell a player they bought within a year. The two together make $0.6M a week with the chair and lose $1.0M when nobody looks after the wages.

**The board representative sells**, 60 weeks in a large group with 83 startups: worth of the group $36.87B when they decide, $37.01B when every buyer waits for an answer that never comes. So it saves work, and does not make you richer.

**Which shares fall** (670,000 cases, a year ahead): shares that are dear for what the company earns bring 3% in a year, the cheapest 17%. The representative looks at that, and sees it less sharp with less skill.

## v0.55.0 — Rivals

Played with a script, every group several times with other luck: without rivals, with rivals that nobody answers, and with a sensible answer to everything. Worth is the average of the last 13 weeks, cash is what came in over the whole run. The books stay balanced.

| group, weeks, runs | | worth (lowest to highest) | cash | fights |
|---|---|---|---|---|
| $100M, 104, 6 | no rivals | $157M (156–157) | +$26M | |
| | nobody answers | $161M (150–173) | +$25M | 8.7 |
| | sensible answers | $149M (129–175) | +$25M | 12 |
| $1.8B, 78, 6 | no rivals | $3.12B (2.61–3.71) | +$333M | |
| | nobody answers | $2.68B (1.62–4.01) | +$304M | 7.8 |
| | sensible answers | $3.01B (2.19–3.88) | +$224M | 11.7 |
| $2.5B, 78, 4 | no rivals | $2.84B (2.75–3.04) | +$757M | |
| | nobody answers | $2.52B (2.30–2.76) | +$752M | 8 |
| | sensible answers | $3.03B (2.97–3.12) | +$636M | 11.5 |
| $20B, 52, 4 | no rivals | $23.0B (21.6–24.6) | +$2.87B | |
| | nobody answers | $23.0B (21.0–24.6) | +$2.97B | 5.2 |
| | sensible answers | $25.0B (23.6–26.4) | +$2.17B | 7.2 |

**How sure this is.** Only the $2.5B group shows a clear difference: about 11% less worth when nobody answers. In the $1.8B and $20B groups the luck of one run (a better or worse AI model, the share price) is bigger than the difference. In the largest group a year without answers costs no money that can be measured; what goes is people, stars, stakes and things for sale. Part of the cash spent on answers comes back as clubs, chains and hotels.

**One run says nothing.** The first check of the $1.8B group played each way once, and seemed to say that ignoring rivals costs 46%. With six runs each it is 14%, and not certain.

**Losing cost nothing at first.** In the $100M group three years without answers ended level with three years without rivals. So a price war now takes 20% of the guests in that city (was 10%), a story 8% for eight weeks (was 5% for six), and a lost series 10% for half a year (was 5% for a quarter). Now those three years bring $37.6M of cash instead of $39.2M, less in each of the six runs than in any run without rivals, and 3% less worth on average. In the table that group looks richer with rivals at the end: the value of the cafés follows the growth of one quarter, so it jumps after a dip. For the same reason single moments say little there.

**Too easy at first:** with moves of your own against each rival apart, all three were beaten in a year and a half. Now there is one move every nine weeks for all of them together, the same trick on the same person waits 20 to 40 weeks, prices rise with your lead, and every next rival is 20% richer and 30% dearer to fight, up to four times. With every good move of your own, one rival was beaten in 78 weeks ($2.5B and $20B), two in 104 weeks ($1.8B), one in 156 weeks ($100M). Those are single runs, from before losing got heavier.

**Not looked into:** series against the later, tougher rivals (three or more beaten), and somebody who saves everything for the biddings.

## v0.56.0 — Kinds of chips, power grids, own chip

Played with a script for 104 weeks, every group several times with other luck and without rivals. "Before" is 0.55.0 with the same player, who builds halls in Lisbon when chips are short. "Builds on" does the same in the new version, in the cheapest city with room. "Uses everything" also designs a chip, builds a park, spreads over the world and puts new chips in old halls. Worth is at the end.

| group, runs | before | builds on | uses everything |
|---|---|---|---|
| $36B, lab with 400,000 chips, 2 | $109B (104–114) | $117B (113–121) | $113B (112–115) |
| $1.8B, small lab, 6 | $8.3B (5.7–12.1) | $9.9B (5.5–17.4) | |
| $2.5B, small lab, 2 | $3.3B (3.2–3.5) | $3.8B (3.1–4.5) | |

- The first prices of the new kinds (1.15 to 1.8 times) doubled what the small lab became worth: $16.7B on average over the same six runs. They are 1.4 to 3.6 times now.
- "Uses everything" brings the biggest group about as much as building on, for a bit less money. So nothing here is a trick you must know, and nothing is a trap either.
- In the biggest group the lab grows from $36B to $70–90B in two years when nobody touches it, in 0.55.0 as well. That is not from this version, and it is a lot.
- An own chip brings $8.6M a week at its best and about $3M once a newer kind is out, for $405M. It pays because your own halls get 25% cheaper chips.
- One long run of 290 weeks with the biggest group, up to and with Ruby: $239B before, $268B builds on (every grid in the world is full by then), $250B uses everything. One run each, so only good for seeing that nothing explodes.
- Not looked into: a lab that starts from nothing in the new version, and the years after Ruby, when no newer kind comes.

## v0.57.0 — Play-offs and selling chips

One bought club with a chair who wants trophies, only the weeks of the clubs, ten years, three runs with other luck, against 0.56.0 with the same luck. Profit is per year, over all three runs.

| club | teams | titles before | titles now | profit before | profit now |
|---|---|---|---|---|---|
| New York basketball | 12 → 30 | 20 of 30 | 12 of 30 | $45M | $41M |
| New York gridiron | 12 → 32 | 6 of 30 | 8 of 30 | $39M | $45M |
| New York baseball | 12 → 30 | 21 of 30 | 16 of 30 | $45M | $41M |
| Madrid basketball | 14 → 18 | 15 of 30 | 12 of 30 | $10M | $10M |
| Osaka baseball | 12 | 18 of 30 | 14 of 30 | $16M | $16M |
| Sydney aussie football | 12 | 17 of 30 | 12 of 30 | $10M | $9M |

- The best team of the year does not always win any more: 74 titles in 180 seasons, it was 97. The profit together is 2% less.
- The clubs of an existing big save are worth the same after the update, within $2M.
- Selling 100,000 old chips of a lab that uses all of its 400,000 brings $177M and costs about $30M of sales a week (one run of 14 weeks). Selling before there are new ones is a loss, and the page says so.
- Moving 100,000 chips costs $1.3B, against $2.8B for new ones that do the same work. New ones take less of the grid.
- Not looked into: a chair who saves money, clubs without a chair, and lower-ranked clubs in the big competitions.
- Two clubs of one owner in the Champions Cup: before, both won it in the same year 4 times in three runs of twelve years of an existing save. Now 0 times in six runs. The number of trophies in the first three runs together stays the same (194 and 193).

## v0.58.0 — Regions around the city

An existing big save with 19 bought chains and 3 of its own, two years, three seeds. "With regions" opens the best next region every six weeks when the money for it is there twice.

| After two years | Before | With regions |
|---|---|---|
| Stores | 2,446 to 2,457 | 3,201 to 3,232 |
| Sales a week | $331M to $341M | $449M to $467M |
| Profit a week, after depots | $33M to $38M | $47M to $54M |
| Cash of the group | $36.4B to $39.7B | $34.4B to $37.9B |

- A first version had depots for two thirds of the price. The game then expected 1.8 to 4.2 years to earn a region back, now it is 2.0 to 4.9. Those years are a forecast with all stores open, not a measurement.
- Eighteen depots cost $3.3M a week together.
- Not looked into: a group with one or two chains, and what happens after more than two years.

## v0.59.0 — Stadiums that grow, and a team for the upgrades

A big existing save with 11 clubs and 91 hotels, two years, three seeds, nothing pressed. "The group helps" is the new switch.

| After two years | Before | Now | The group helps |
|---|---|---|---|
| Seats added, all clubs together | 0 | 13,500 to 20,000 | 40,000 to 64,000 |
| Worth of the clubs (was $4.83B) | $5.68B to $6.16B | $6.00B to $6.46B | $6.15B to $6.65B |
| Profit of the clubs a week, last year | $0.9M to $1.7M | −$1.7M to −$0.5M | −$0.3M to $1.4M |
| Facilities added in the hotels | 66 | 90 or 91 | 90 or 91 |
| Cash of the group | $43.9B to $51.7B | $43.4B to $51.2B | $42.9B to $50.7B |

- Stadiums are a slow investment, as they should be: about ten years. After two years the money is not back yet.
- Clubs earn less a week now because a chair who may spend the most really buys the players. Before, a chair could sell a player for a better one and then not have the money in the account of the sports company.
- Not looked into: more than two years, and a group with one or two small clubs.
- The cash of the group grows by some $20B a year in this save, most of it from the AI lab, which starts at a profit of about $288M a week. That is not changed here.

## v0.60.0 — Labs that fight back

The whole game from a big existing save with the best AI lab (1.2 million chips once everything is built), two years. "Nothing done" also means no answer to any attack. "A lot" puts 6% of the sales in research outside the lab and answers every attack.

| After two years | Before (3 seeds) | Now, nothing done (3 seeds) | Now, "A lot" (2 seeds) |
|---|---|---|---|
| Share of the market | 74% to 88% | 31% to 46% | 42% to 50% |
| Profit of the lab a week, last half year | $516M to $652M | $258M to $351M | $322M to $379M |
| Worth of the lab | $230B to $281B | $91B to $140B | $143B to $168B |
| Cash of the group | $41B to $51B | $31B to $36B | $32B to $36B |

The lab alone, from a slightly older save, five years, six seeds, profit a week in the first and fifth year:

| Research outside | First year | Fifth year | First place in the fifth year |
|---|---|---|---|
| None | $315M | $329M | 22% of the weeks |
| Some | $308M | $344M | 39% |
| A lot | $296M | $359M | 64% |
| All out | $272M | $378M | 81% |

- The lab stays far in profit when nothing is done, it just stops growing. Working for it pays, but slowly: money for research is earned back in two to three years.
- Four smaller labs from other saves, three years, six seeds, nothing done: the first two years come out within $6M a week of before. In the third year two of them earned about the same, and the two that were nearly first earned 26% and 43% less.
- A first version followed your lead too closely. Every step you made was undone by theirs, so working for it did not pay at all.
- Not looked into: more than five years, and a player who also builds more chips along the way.

## v0.61.0 — Six big moments, and lawyers who want their part

Three saves of big groups, 60 to 90 weeks, one to two seeds each, answers picked at random unless it says otherwise. "A good week" is what the whole group earns in a normal week.

| Save | A good week | Moments | Of which calls | Calls, all together | Fixed amount for lawyers | Big cases |
|---|---|---|---|---|---|---|
| Big group, seed 7 | $598M | 12 in 90 weeks | 9 | −$341M | $53M | got $335M, paid $150M; $130M for cases against you |
| The same, seed 8, always the first answer | $700M | 8 in 60 weeks | 6 | −$474M | $35M | got $554M, paid $241M; $176M against you |
| Middle, seed 7 | $85M | 12 in 90 weeks | 7 | −$19M | $5M | none for you; $28M against you |
| Middle, seed 9, nobody ever answers | $69M | 10 in 75 weeks | 7 | not split out | $4M | $5M paid; $21M against you |
| Another big one, seed 7 | $389M | 13 in 90 weeks | 9 | −$21M | $38M | got $355M, paid $154M; $153M against you |

- One moment in seven to eight weeks, so about one in two months.
- Calls cost up to about 1% of the profit of the same weeks. They are a story with a price, not a way to earn.
- From a big win the lawyers keep about 40% to 45%: 30% of the sum, and the weeks in court. Before, the same firm cost $3,500 a week and 0.4% of the sum for every week in court.
- One small café in the golden run, two years, nobody answers: about $1,500 less than before.
- A first version had 33 moments in 150 weeks, nine of them bells. That is why there is a gap between all of them now, not only between two of one kind.
- Not looked into: a group that grows from small to big with the new prices, and more than two years.

## v0.62.0 — Five new moments

Two saves of big groups, 40 weeks, four seeds each, with this version and with 0.61.0. Answers picked at random. "Worth" is what the main company is worth at the end, "a good week" the average of the last 13 weeks.

| Save | Worth, 0.61.0 | Worth, now | A good week, 0.61.0 | A good week, now |
|---|---|---|---|---|
| Big group | $224.3B | $226.6B | $354M | $358M |
| Middle | $31.2B | $31.2B | $62.5M | $62.9M |

- The difference is about 1%. The four seeds of the big group lie between $196B and $248B, so this says that nothing broke, not that the moments are worth 1%.
- The same runs had 5 to 8 moments in 40 weeks, against 3 to 6 before: one in about six weeks. The big group once saw the longer run of 112 weeks: 2 or 3 finals, 2 launches, 2 years.
- A challenge of a rival came 8 to 11 times in 100 weeks in three saves, as often as before. Only the popup is new.
- Finals, 700 per case: two equal teams, nothing said, 42% to 58% won; a team that is 8 points better 64% to 80%. The test keeps it there.
- Not looked into: small companies over many years, and a player who always gives the best answer.

**Bidding for your people**, 250 biddings for each line, a person who likes it with you. "Price" is in normal prices; before, keeping somebody was always possible for about 1.5 of them.

| Rival | How you play | You get the point | The person stays | Price when they stay |
|---|---|---|---|---|
| Cold | small steps, never over the line | 83% | 79% | 1.16 |
| Cold | keep them, whatever it costs | 79% | 100% | 1.21 |
| Proud | small steps, never over the line | 66% | 44% | 1.20 |
| Proud | keep them, whatever it costs | 44% | 100% | 1.41 |
| Sly | small steps, never over the line | 84% | 76% | 1.07 |
| Sly | keep them, whatever it costs | 76% | 100% | 1.17 |

- One big jump instead of small steps wins a cold or sly rival a bit more often (92%), for a bit more money. Against a proud one it does not help.
- A first version let the cold one stop in time, always: then you won every bidding.
- With somebody who does not like it with you, everything is 3 to 16 points lower.

## v0.63.0: what the AI does for the group

"Profit" is that of all companies together before interest and tax, a week, over the last half year of 60 to 90 weeks. The same seed with and without choices.

| Group | Seed | Nothing chosen | Always what brings the most money |
|---|---|---|---|
| Very big (score about 170, 14 to 16 choices) | 7 | $422M | $452M (+7%) |
| | 11 | $751M | $778M (+4%) |
| | 23 | $530M | $553M (+4%) |
| Big (score about 131 to 138, 7 or 8 choices) | 7 | $114M | $126M (+11%) |
| | 11 | $95M | $104M (+9%) |
| | 23 | $99M | $107M (+8%) |

- A bit of everything brings about half of that (seed 7: +4% and +5%).
- One more level brings the very big group between $0.2M (cafés) and $4M (stores) a week. With the first numbers the app brought $5M and the cafés $0.06M, and that is no choice.
- Not looked into: the new things to sell above a score of 175, and the choices without a price (ideas, secrets, court, rivals, the teams).

## v0.63.1: fines for wages above the limit

One big group with fifteen clubs, all run by a chair, 104 weeks. The same seed with the old and the new chair.

| | Seed | Before | Now |
|---|---|---|---|
| Fines of all clubs | 1 | $78.8M | $13.9M |
| | 2 | $85.9M | $16.1M |
| Profit of all clubs | 1 | $531M | $644M |
| | 2 | $428M | $595M |
| Trophies | 1 | 15 | 13 |
| | 2 | 16 | 16 |

- The worst club, with fifteen players and wages at 119% of the limit, is at 103% after two weeks and below 100% after six. Its strength goes from 85 to 83, and it wins as many trophies as before.
- What is left of the fines: a club on "All in", which goes above the limit on purpose, and in seed 2 a club whose chair had left.
- Not looked into: clubs that nobody runs but the player.

## v0.64.0: the money of real sport

Two groups, 104 weeks, only the clubs; the same seed with the engine of 0.63.0 and with this one.

| | Seed | Before | Now |
|---|---|---|---|
| Fifteen clubs: profit | 1 | $410M | $522M |
| | 2 | $346M | $596M |
| Fifteen clubs: fines | 1 | $90.6M | $19.1M |
| | 2 | $112.3M | $10.5M |
| Fifteen clubs: trophies | 1 and 2 | 15 and 16 | 15 and 16 |
| Two clubs: profit | 1 | $22M | $102M |
| Two clubs: fines | 1 | $12.0M | $3.0M |

- Most of the difference is the fines that are gone (see 0.63.1). In the group with two clubs the rest is the Champions Cup: that club was in it both years.
- Without the bonus for the players the fifteen clubs made $818M and $897M. That was too much.
- **Buying a club** (41 for sale in one game): the middle one brings 7.2% a year of what it costs after two good seasons, it was 8.0%. The best is 12.7% (was 11.7%), a middling Belgian club that can reach Europe.
- **Strength while saving on wages.** Four football teams with wages 24% above the limit: below it after 12 to 24 weeks. The top two stay first all along, and lose between one and five points of their rating on the way.
- **Bids for a chief**, before what a tough rival adds:

| Group worth | Finance chief | Boss of the stores | Chair of the largest club | Before, for anybody |
|---|---|---|---|---|
| $20B | $21M | $10M | $2M | about $45M |
| $188B | $64M | $18M | $7M | about $400M |

- Not looked into: many seasons in a row in the lowest divisions, and a player who picks the team without a chair.

## 0.65.0: an airline and airports

An airline with $20B to spend (one with $8B), three years, four starting points. The clever player opens the route that brings the most each time, the careless one takes cities, planes and numbers blindly and has no boss. Per year, after tax, of what was spent.

| Player | Last year | Fuel at the usual price | Fuel × 1.6 | Fuel × 2 | Weeks with a loss |
|---|---|---|---|---|---|
| Clever, $8B | 13.0% | 16.5% | 9.9% | 5.6% | 15 of 156 |
| Clever, $20B | 8.1% | 10.6% | 4.3% | 0.1% | 14 |
| Clever, $20B | 7.8% | 8.8% | 2.4% | -2.3% | 18 |
| Careless, $20B | 1.5% | 3.2% | -3.3% | -8.1% | 97 |

- The first billions earn the most: the best routes are few and the places at the airports run out. An airline does not grow by itself with money.
- **Airports**, before tax, on the day the city sells and with everything built that pays:

| City | Costs | A week | A year | Shops | A tower, hall or runway | A week with all of it |
|---|---|---|---|---|---|---|
| Brussels | $3.2B | $5.6M | 9.0% | 13.5% | 4 to 8% | $9.4M |
| Lisbon | $4.6B | $7.7M | 8.7% | 13.5% | 5 to 10% | $13.4M |
| Osaka | $4.9B | $7.9M | 8.3% | 13.4% | 4 to 14% | $11.6M |
| Sydney | $7.3B | $11.1M | 8.0% | 13.3% | 6 to 12% | $15.0M |
| Madrid | $9.1B | $14.6M | 8.3% | 13.3% | 5 to 14% | $23.7M |
| Los Angeles | $16.8B | $23.6M | 7.3% | 13.2% | 6 to 7% | $35.3M |
| Paris | $17.1B | $23.1M | 7.0% | 13.2% | 6 to 7% | $32.1M |
| New York | $19.2B | $23.7M | 6.4% | 13.1% | 6 to 7% | $35.2M |
| Dubai | $21.1B | $28.6M | 7.0% | 13.2% | 6 to 7% | $40.5M |
| London | $24.7B | $30.6M | 6.4% | 13.1% | 6 to 7% | $42.8M |

- Eight years later more people fly, and the same works bring 5 to 14%.
- A first version let the smallest of the three decide alone. Then a new hall brought nothing and the next one 65%, so now what is close to full slows things down a little before it is.
- Not looked into: an airline of more than $24B, and two airports in one group for many years.

## 0.66.0: the energy company

Measured with a save of a very rich group: 260 weeks, up to $30B to spend, eight runs per way of playing, before tax.

| Way of playing | A year, on average | Worst and best run |
|---|---|---|
| Studies, stops in time, only drills what is worth it | 11.3% | −3.1 to 27.7% |
| Drills everything that is offered | 7.9% | −14.4 to 25.0% |
| Only sun and wind in the best cities | 6.8% | 6.7 to 7.0% |

- Blind drilling also ruins the name of the company, and that costs the group up to 7% of its guests. That is not in the table.
- The price of oil over 40 runs: 1.21 on average against the first week, between 0.73 and 2.0 nine times out of ten.
- A first version brought 20 to 30% a year. Platforms and drilling became dearer, and other companies now bid up to 1.8 times what a place is worth.
- Not looked into: more than $30B in energy, and what the room for chips is worth to an AI lab that is short of it.


## 0.67.0: megaprojects

A very rich group builds one project completely, all parts as soon as they can start. Eight runs per builder, six years, the last year counts, before tax.

| Project | Builder | Costs in the end | Dearer than said | Everything open after | A year, average | Worst and best run |
|---|---|---|---|---|---|---|
| Railway | cheapest | $52.5B | 34% | 56 weeks | 10.3% | 9.9 to 10.6% |
| Railway | solid | $50.4B | 13% | 49 weeks | 10.3% | 8.3 to 11.0% |
| Railway | best | $53.3B | 4% | 37 weeks | 9.7% | 7.3 to 10.3% |
| Island | cheapest | $26.9B | 36% | 114 weeks | 11.0% | 8.4 to 14.4% |
| Island | solid | $26.1B | 15% | 101 weeks | 11.6% | 8.1 to 14.6% |
| Island | best | $28.3B | 6% | 77 weeks | 10.8% | 7.8 to 12.6% |
| Spaceport | cheapest | $32.8B | 35% | 156 weeks | 8.3% | 0.6 to 12.5% |
| Spaceport | solid | $32.8B | 18% | 138 weeks | 10.1% | −0.2 to 14.5% |
| Spaceport | best | $35.0B | 6% | 111 weeks | 9.3% | 3.0 to 11.6% |

- No builder is always the best choice: the solid one is cheapest in the end, the best one opens a year earlier on an island or a spaceport.
- A spaceport loses four rockets in about 45 launches. In the first version the big rocket never got its first four good flights, so the walk on the moon never came; what your people learn with the small one now counts a little for the big one.
- All four stretches of the railway at once ask about $1.3B a week. The save this was measured with earns about $0.5B a week, so its $10B lasts three months and then the builders wait. That is meant to be so.
- Not looked into: all three at the same time over ten years.

## 0.68.0: governments

A late save of a very large group ($366B, 59% of the AI market) plays four years without other decisions. "Nothing" answers letters and pays, but has no people in the capitals. "Fair" keeps an office in all three, answers their questions and says the right things at a hearing. "Deals" always makes a deal on the first day.

| Plan | Runs | Investigations in 4 years | Ends with | Fines and taxes | People and presents | Had to let go of |
|---|---|---|---|---|---|---|
| Nothing | 4 | 2 or 3 | fine 0, tax 3, a part 6, free 1 | $3B to $16B | none | up to two parts |
| Fair | 4 | 0 to 2 | fine 3 | $0 to $8B | $3B to $7B | nothing |
| Everything bought (a whole house in each) | 2 | 0 | | none | $14B to $16B | nothing |
| Deals | 2 | 3 or 5 | deal | $12B and $17B | none | nothing |

- In money the first two are close, in what is left of the company they are not: letting go of half of the customers in a part of the world takes years to win back.
- Always buying a deal was the cheapest plan in the first version ($9B against $15B). A deal now gets half as dear again every time.
- Selling a part because you have to paid 80% of a year of its sales. That was nearly a present, so it is 45% now. These runs still had 80% for the first two seeds.
- A group of $24B had no investigation in five years, one of $48B had two.
- How much the whole group is worth after four years goes from $180B to $910B from seed to seed, mostly because of the AI race. So this measurement says little about the worth itself.

## 0.69.0: bad times

One crisis from a save, eight weeks after loading, without other decisions. "Keep" is the plan that costs nothing. Profit is the lowest average of four weeks; unpaid bills of the first day are in it.

| Save | Crisis | Weeks | Profit a week | Cash, lowest | Worth, lowest | Cash after 55 to 60 weeks | Without crisis |
|---|---|---|---|---|---|---|---|
| $397B, 80% of the profit from AI | Standstill | 41 | $953M to $434M | $12.6B | $159B | $42.6B | $57.5B |
| the same | Oil shock | 28 | to $676M | $13.5B | $296B | $53.9B | $57.5B |
| the same | Bank crash | 34 | to $467M | $5.4B, with $7.6B locked away | $143B | $44.4B | $57.5B |
| the same | AI bubble | 37 | to $369M | $12.5B | $128B | $43.4B | $57.5B |
| the same | Empty streets | 32 | to $598M | $12.8B | $340B | $54.6B | $57.5B |
| $59B, much AI | AI bubble | 58 | $254M to $124M | $2.8B | $43B | $9.6B | $14.5B |
| $25B, no large lab | Standstill | 59 | $93M to $47M | $430M | $22B | $2.9B | $3.8B |
| the same | Bank crash | 50 | to $56M | $196M, with $257M locked away | $23B | $3.1B | $3.8B |
| $15B | Standstill | 49 | $54M to $28M | $176M | $8B | $2.0B | $2.9B |
| the same | Empty streets | 39 | to $27M | $177M | $9B | $2.6B | $2.9B |

The three plans in a standstill, two years after it started:

| Save and run | Keep | Save money | Take their place |
|---|---|---|---|
| $25B, run 1: cash and worth | $5.8B, $39.5B | $6.2B, $38.5B | $5.4B, $39.4B |
| $25B, run 2 | $6.4B, $40.8B | $6.4B, $39.0B | $6.1B, $41.5B |

- Saving gives more cash while it is scarce, and a company that is worth a little less afterwards. Taking their place is the other way round. None of the three is always best.
- In the first version profit fell by 40% and cash simply grew on. The bills of the first day, the money locked in a bank and a deeper fall for the AI lab make cash scarce for the first months.
- Nobody was ruined in some thirty runs. A group with a lot of loans and almost no cash was not looked into.

## 0.71.0: factories of your own

Four factories, one of each product in its best city, built at once and each made bigger once. They cost $28B to $29B together. 85 weeks, of which the first 30 to 60 are building. Profit before tax, as a part of the cost, over the last 26 weeks.

| Save and seed | Your companies first, nothing new built | Everything to the world |
|---|---|---|
| $60B, seed 0 | 15% a year, $1.0B saved | 20% |
| the same, seed 1 | – | 16% |
| the same, seed 2 | – | 28% |
| $355B, seed 0 | – | 40%, with chips scarce |
| the same, seed 1 | 19% a year, $1.1B saved | 25% |
| the same, seed 2 | – | 22% |

Somebody who keeps building: an AI hall of 25,000 chips every six weeks.

| Save and seed | Answers | Halls | Saved on them | Sooner | Weeks with a site waiting |
|---|---|---|---|---|---|
| $355B, seed 0 | careful | 7, $15.9B | $3.1B, 19% | 6 weeks | 0 |
| the same, seed 1 | always the cheapest | 8, $18.2B | $3.6B, 20% | 6 weeks | 4 |
| $60B, seed 2 | careful | 8, $17.3B | $3.7B, 21% | 7 weeks | 0 |
| the same, seed 3 | always the cheapest | 8, $17.3B | $3.6B, 21% | 7 weeks | 7, up to five sites at once |

- The factories themselves then earn almost nothing: what they make goes to your own halls for 70% of the price. The money shows up as cheaper halls. So "your companies first" is worth it for whoever builds, and "all to the world" for whoever doesn't.
- In the first version the store room always filled up to sixteen weeks of work. Without anything to build that was $5.5B of steel and planes that nobody asked for, and a return of 10% instead of 15%. Now it keeps what your companies used lately, and at least four weeks (`storeRoom`).
- Five to nine questions in 85 weeks for four factories. A strike you let run costs four to seven weeks.
- Not measured: ten factories at the largest size. The world pays less for more than it needs, so the last ones bring much less.

### Oil in 0.71.0

A save of a very rich group, five years, up to $90B to spend. The return a year counts every dollar from the week it was spent; fields that still run count for what a buyer pays. All runs together, before tax.

| Way of playing | Build and pump as before | Now |
|---|---|---|
| Studies, stops in time, only drills what is worth it (16 runs) | 11.8% a year, 10 of 16 lost money | 14.8% a year, 5 of 16 lost money |
| Drills everything that is offered (8 runs) | – | 0.3% a year, 4 of 8 lost money |

One find of a billion barrels in deep water, a normal platform, with the price standing still:

| Price of oil | Before | Now |
|---|---|---|
| $50 | −10% a year | 6% |
| $62 | 4% | 19% |
| $70 | 11% | 27% |
| $90 | 26% | 45% |

- The table of 0.66.0 measured the same way of playing against all money put in on the first day. That says less, because most of it goes out in the third and fourth year.

### More planes for full routes in 0.72.0

Two saves with an airline, two years. "The boss" means nobody touches the airline; "the list" means ordering what the page ticks, for at most half of the money, and taking the ticket prices it proposes. The profit is that of the routes, a week, over the last eight weeks.

| Airline | Seed | Boss, before | Boss, now | With the list | Spent through the list |
|---|---|---|---|---|---|
| 22 routes, 41 planes | 0 | $53.2M | $51.8M | $63.6M | $5.8B |
| 22 routes, 41 planes | 1 | $59.1M | $57.4M | $70.6M | $5.1B |
| Small, 9 planes | 0 | $6.2M | $6.2M | $10.6M | $2.5B |

- So the list is worth the look, and it is no free money: about 9 to 13% a year on what it costs, a little less than a good hotel.
- The boss alone does about 3% less than before on the large airline: with cheap fuel, as in these runs, counting with the usual price means fewer planes. When fuel gets dear again that is the safer side.
- At the start of the large save fuel is 31% dearer than usual. 13 of 22 routes are full; at that price one more plane pays on one of them, at the usual price on four.
- Not measured: more than two seeds, and a whole price war on a route.

## One aim for all clubs in 0.73.0

An existing group with eighteen clubs (academy and training ground at their best), only the weeks of the clubs, six years, one run per line. "As it was": seventeen chairs who pick for themselves, mostly "Big". Money per year, average of year three to six; "said" is what the page says after tax.

| Aim | Profit before tax | Players sold minus bought, and building | After tax | Said |
|---|---|---|---|---|
| As it was | $248M | +$410M | $494M | $247M |
| Big for all | $246M | +$360M | $454M | $125M |
| Normal for all | $623M | +$433M | $792M | $554M |
| Careful for all | $931M | +$306M | $927M | $864M |

- Trophies in six years: 67 to 75 as it was, 70 on Normal, 56 on Careful. The page expects fewer first places on Careful than there really were.
- The forecast is now on the safe side at every aim; before it said −$142M a year where $494M came in. With an academy at level 1 the players cost 3 to 4% of the sales a year, at level 0 4.5%, at level 2 they bring 2%, at level 3 7 to 9%.
- "Careful" earns most and is worth no less after six years, so for money alone it is the best choice; what you give up are titles. The numbers of the clubs themselves did not change in this version.
- Not looked into: a group with one or two small clubs.

## Comfort tickets in 0.74.0

What all routes bring in an ordinary week at the best prices and usual fuel, by kind of airline and by name (0 to 1). "Large" has 35 routes and 85 planes, "small" 7 routes and 9 planes.

| | Large, name 0.83 | Large, name 0.5 | Small, name 0.83 | Small, name 0.5 |
|---|---|---|---|---|
| Comfort before | $63.0M | $42.1M | $4.7M | $3.0M |
| Comfort now | $68.5M | $29.0M | $5.1M | $1.9M |
| For everybody (unchanged; name 0.7 instead of 0.83) | $55.6M | $43.4M | $4.8M | $3.8M |

- Average ticket against other airlines: 1.49 times before, 1.85 times now (large, name 0.83). Passengers 202K before, 178K now; seats taken 95% and 93%.
- The whole game, same start and same luck: the large comfort airline made $49.2M and $74.4M a week in the first and second half year before, $52.9M and $79.3M now.
- A small ordinary airline that turns to comfort, 78 weeks, two runs: $3.7M, $4.9M, $5.1M a week per half year (before $4.5M, $5.3M, $5.4M; staying ordinary $5.1M, $5.8M, $5.7M), and $2.3M, $3.2M, $2.5M in a run with dear fuel (before $4.1M, $4.1M, $2.7M; staying ordinary $4.7M, $4.4M, $3.0M). So it is no free win: in the first year and a half it costs money, and it needs a good name, long routes and a well-paid crew.
- Low fares did not change. For long flights they earn least; not looked into: an airline with only short flights.

## A first game in 0.75.0

Somebody who does exactly what Rosa says: takes the best place on the list they can pay, a normal café with 20 seats, hires whom the button offers, changes no prices and answers no letters. Six games in each of the ten cities, 45 weeks.

| | Broke within 45 weeks | Money for a second café in time |
|---|---|---|
| Lisbon, Madrid, Brussels, Osaka, Dubai, no loan | 1 of 30 | 28 of 30 |
| The same, a medium loan when Rosa says so | 0 of 30 | 30 of 30 |
| Paris, Sydney, London, Los Angeles, New York, no loan | 13 of 29 | 4 of 29 |
| The same, a medium loan when Rosa says so | 0 of 29 | 7 of 29 |

- In one game in New York no place could be paid for with 20 seats; that one is left out.
- Rosa speaks up when less is left than four weeks of losses, or less than $6K. Three weeks with a profit came in week 8 to 16 in the first five cities and in week 10 to 23 in the dear ones.
- What a beginner sees when (five games in Lisbon, Brussels, New York and Osaka, 120 weeks): law firm in week 9 or 10, exchange 17 to 26, restaurants 26 to 54, roastery 46 to 60, hub 54 to 81, property 93 to 118. Money and worth are the same to the cent with and without the parts.
- Not looked into: somebody who changes prices at random, or who hires far too many people.

## Pro in the app in 0.76.0

Six labs, one year each, the same start with and without Pro ($99). "Ahead" is what the page promised on the first day; it takes about a year to fill up. One run each, and the luck differs once Pro runs, so the profit of a pair is a rough number. Amounts a week.

| Score, lead over the best rival | Ahead | Left from the app without | With Pro | Profit of the lab without | With Pro |
|---|---|---|---|---|---|
| 185, +8 | +$16M | $126M | $141M | $370M | $383M |
| 198, +9 | +$30M | $129M | $150M | $476M | $494M |
| 198, +8, all chips busy | +$7M | $79M | $88M | $276M | $285M |
| 212, +3 | +$18M | $80M | $95M | $358M | $372M |
| 230, +9 | +$32M | $128M | $157M | $1,179M | $1,206M |
| 249, +14, nearly all chips busy | +$18M | $190M | $244M | $1,757M | $1,810M |

- So Pro adds 11% to 28% to what the app leaves, and 2% to 4% to the profit of the lab.
- $199 in the same labs: $97M at 212 (+3), $162M at 230 (+9), $245M at 249 (+14) left from the app, about the same as $99. Its sales swing more: in the last lab $63M, $98M, $82M, $94M a week per quarter, against $50M, $75M, $84M, $90M.
- In the lab at 198 (+8) a rival went 4 points ahead for a while; there Pro stayed at $18M a week for half a year.
- What it asks: 0.5% to 2.3% of the chips of the five big labs, but 37% ($99) or 55% ($199) in the small one that is full. There Pro brings more than the customers it pushes out only while they pay little: at a price of 0.7 it is about even, above that the page shows a loss.
- Not looked into: a lab that stays below its rivals for years, and Pro with the $9 or $39 price for everybody else.

## Loans and credit in 0.77.0

A bot that opens every café that pays back within a year, follows good plans and founds the next companies. Four starts (Lisbon, Paris, New York, Lisbon again), three years. It borrows all it can every quarter, or nothing. Value of the group at the end, one run each, so differences below a third are luck.

| | Before | Now |
|---|---|---|
| Never borrows | $4.8M, $10.7M, $2.1M, $16.1M | the same |
| The long loan (5 years before, 10 now) | $61.6M, $174.7M, $44.2M, $165.0M | $71.0M, $124.2M, $62.5M, $141.8M |
| The medium loan (3 years before, 5 now) | $118.7M, $162.7M, $8.7M, $146.2M | $129.3M, $217.2M, $28.0M, $113.8M |
| Only the credit line (the first two starts) | $38.8M, $82.1M | $42.4M, $63.1M |

- For a small group that has good places to build, borrowing already paid off and still does, about as much as before. So the start of the game did not get easier.
- For a large group it did not pay off. Two large groups borrow the largest loan and spend it on something that brings nothing yet, 82 weeks. A week for every $1B borrowed:

| | Before | Now |
|---|---|---|
| Tens of billions | $4.5M; rating from A to CCC, agreement broken after 26 weeks | $2.5M; rating from A to AAA |
| Around a trillion | $4.6M, and $21M at the end; rating from B to D, agreement broken after 23 weeks | $2.6M, and $2.4M at the end; rating from B to AAA |

- $1M for a week, rated B with a central bank at 3.5%: on credit $1,920 before and $2,790 now, interest only; as the longest loan $4,590 before and $2,630 now, and that pays it off.
- Not looked into: borrowing to buy shares, and a beginner who follows Rosa with the new medium loan (the same amount, 38% less a week).

## Banks per country and the exchange in 0.78.0

A group of about a trillion, rated B, head office in New York. What a 10-year loan costs and the most every bank lends, as a part of what the bank at home lends:

| | Rate | At most |
|---|---|---|
| USA (home) | 7.5% | 100% |
| Euro | 6.3% | 36% |
| UK | 7.1% | 8% |
| UAE | 7.3% | 17% |
| Australia | 7.3% | 10% |
| Japan | 3.8% | 5% |

- All loans used to cost the 6.3% of the euro countries, and credit 14.5%. Credit is now 15.7%, the rate at home.
- Japan stays cheap because its central bank is low. It cannot carry a group: what you own there is the limit.
- Three starters with one to sixty weeks behind them: only the euro bank, the same amounts and rates to the cent.

The value on the exchange against what the companies are worth, one run each, 48 weeks without decisions:

| Group | Start | After 24 weeks | After 48 weeks |
|---|---|---|---|
| Around a trillion | 0.66 | 1.00 | 0.92 |
| Tens of billions | 1.46 | 0.86 | 1.01 |
| Half that | 0.94 | 0.93 | 1.25 |

- It now moves around the real value, up after a good quarter and down after a bad one, between 0.55 and 1.55. The far ends come in weeks in which the group itself changes a lot in value: the price follows 10% a week.
- For the largest group the net worth rises about 70% in half a year. That is not new money: the companies were worth it all along, and nothing can be bought with it unless shares are sold.
- Not looked into: what a year of selling own shares at the higher price does.
- Oil over 40 runs of 1,800 weeks: 1.19 times the quiet price on average, 1.11 in the middle, between 0.79 and 1.7 in eight of ten weeks. Plans for more planes in one airline went from 7 planes to 4, those that pay back with fuel at the usual price.

## v0.80.0: the outer quarter

Measured against 0.79.0 with a player who opens the best café they can pay every six weeks, 104 weeks, 14 games per city (median worth of the group).

| City | Broke, before | Broke, now | Worth before | Worth now | Cafés outside |
| --- | --- | --- | --- | --- | --- |
| Lisbon | 0 | 0 | $3.4M | $2.4M | 1.2 of 8 |
| Brussels | 0 | 1 | $3.0M | $3.9M | 1.4 of 8 |
| Madrid | 1 | 1 | $1.3M | $1.6M | 1.5 of 5 |
| Osaka | 1 | 0 | $3.9M | $5.2M | 2.1 of 10 |
| Paris | 2 | 0 | $1.9M | $1.9M | 1.4 of 5 |
| Dubai | 1 | 1 | $4.0M | $3.7M | 2.0 of 8 |
| New York | 7 | 6 | $0.6M | $1.0M | 1.3 of 2 |
| London | 9 | 8 | $0.1M | $0.1M | 0.4 of 1 |
| Sydney | 7 | 5 | $0.3M | $0.2M | 0.2 of 1 |
| Los Angeles | 8 | 3 | $0.1M | $0.6M | 0.7 of 2 |

The hard cities stay hard, but now have a cheaper first step. Fourteen games leave much to luck, so the two largest differences were played again with 44 games each: Lisbon $2.1M before and $2.2M now, Osaka $3.8M and $4.3M. A sixth quarter gives a chain that keeps growing about a tenth more at most.

A big group with ten cities earns the same to the cent for the first ten weeks when it does nothing outside. Years to earn the money back there (median): hotels for sale 3.6 inside and outside, buildings 6.8 against 7.9, land to build on 6.2 against 8.2, land for a hotel 7.5 against 10.7.

The largest group we have takes about 13% longer to work out a week (586 ms before, 664 ms now, on the test machine).

## v0.81.0: flying less in a crisis

One airline (38 routes, 170 planes, no airports), the same weeks with all flights and with fewer, two seeds, 90 weeks after the end counted too.

| Crisis | All flights, during it | Fewer: saved during it | Lost afterwards | Left over | Least that flew |
|---|---|---|---|---|---|
| Empty streets, 30 weeks | -$1.3B | $1.05B | $0.5B | +$0.55B | 31% |
| Empty streets, 50 weeks | -$2.3B | $1.55B | $0.55B | +$1.0B | 31% |
| Oil shock, 36 weeks | -$0.05B | $0.1B | $0.15B | about 0 | 74% |
| Standstill, bank crash, AI bubble | +$3.5B to +$4.6B | 0 | 0 | 0 | 99% |

- A first version let people forget the airline more than twice as fast (3.5% a week with nothing in the air). Then flying less cost more than it saved, even in the worst crisis, and the choice was a trap. Now it is 1.5%.
- Counting what a week on the ground costs later (half of what the route brings in good times) makes it cut less, and leaves more over.
- In a mild crisis whoever runs the airline doesn't touch the flights: the saving has to be a tenth of the sales.

## v0.82.0: what a bigger factory really brings

A large group with eight factories. The own companies go on building at the pace of last year, one order every 6, 10 or 16 weeks, 208 weeks, prices swing as usual, no strikes. "Measured" is profit of the factories plus what the own companies save, with the next size minus without.

| Next size | Old promise | New promise | Measured |
|---|---|---|---|
| Building material, own companies lack it | -$7.0M a week | +$8.6M | +$7.8M to +$8.2M |
| Planes, the world still wants some | -$34.4M | +$14.5M | +$9.3M to +$11.7M |
| Chips, far more than anybody needs | -$31.0M | -$31.7M | -$27.4M to -$35.5M |

A quarter plan costs $12M to $38M and brings $80K to $235K a week, back in 2.8 to 4.2 years, the same as the hotels the officer brings. In 14 weeks of saying yes to everything: one or two quarters, next to two to five hotel plans. In the empty streets the officer brought no plan for several cafés and one for three restaurants; in an ordinary game 24 of the 32 places in the plans of 14 weeks lay there.

**Oil**, the world alone, 16 worlds of 2500 weeks (60 of 4000 for the old way), in what `s.oil.price` says (1.12 is usual, $69):

| | 5% | half | 95% | Average | Weeks in a cheap spell of over a year | Longest cheap spell |
|---|---|---|---|---|---|---|
| Before | 0.73 | 1.12 | 1.90 | 1.19 | 17% | 342 weeks |
| Now, no crises | 0.85 | 1.15 | 1.65 | 1.18 | 1% | 79 weeks |
| Now, with crises | 0.85 | 1.15 | 1.79 | 1.20 | 1% | 78 weeks |

The guess of traders for the coming year (`oilYear`) is within 1% on average, and within 8% from $50, $68, $99 and $124. Fuel for a year costs 1% less than that guess, a buyer of oil pays 11% less. A field counts with $72 over the years instead of $74.

**Empty shelves**, twenty supermarket chains, a fifth of the goods from own factories, 30 weeks from the start:

| How much more people want at the worst moment | Nothing happens | First come | Two each | Pay more |
|---|---|---|---|---|
| +60% | $134M a week | $123M | $131M | $127M |
| +90% | $134M | $115M | $127M | $118M |

At the end shoppers like it 2.5 to 4 points less with "first come", 1.5 to 2.5 with "two each", 0.3 to 1.7 with "pay more". (Measured with suppliers at 4.5% more; it is 3.5% now, about $2M a week better.) With "first come" the worst week sells 30 to 40% less than without hoarding, and the first one 30 to 45% more.

## v0.83.0: does closing the tap pay?

One new field, the game's own oil price, 1500 worlds, no crises. Close below the first price, open again from the second; against a field that always pumps. "8% a year" = money now is worth more than money later; "3 years" = only what you have earned after three years.

| Desert field | $40 / $46 | $45 / $52 | $50 / $56 | $60 / $66 |
|---|---|---|---|---|
| From $43, 8% a year | +0.1% | +0.1% | -0.3% | -5.3% |
| From $43, no hurry at all | +0.4% | +2.5% | +3.6% | +6.7% |
| From $43, 3 years | -0.7% | -7.1% | -12.2% | -34.9% |
| From $68, 8% a year | +0.1% | +0.1% | +0.1% | -3.6% |
| From $68, no hurry at all | +0.1% | +0.4% | +1.2% | +3.7% |
| From $68, 3 years | -0.1% | -0.9% | -3.2% | -20.7% |

A field in the deep sea gives the same picture, within 0.5 points. So the boss works with $40 and $46: it hardly matters over the years, and it never hurts much on the way.

## v0.84.0: oil that remembers, and what the bank takes over

**The price of oil**, the world alone, no crises. Usual is $69.

| | 5% | 25% | half | 75% | 95% | Weeks in a stretch of over a year under $69 | Two years never above $69 |
|---|---|---|---|---|---|---|---|
| Before | $53 | $62 | $71 | $81 | $102 | 18% | 0.9% of all spells of two years |
| Now | $51 | $62 | $69 | $79 | $100 | 4% | 2 of 4440 |

After two cheap years, around $50 at the end (1500 worlds): above $69 within 8 weeks in half of them, 17 weeks in 90%, 28 in 99%. The table of 0.82.0 counted weeks more than 12% under the usual price in a row; one better week ended a stretch, so it looked better than it was.

The coming year costs 1.143 × price^0.156 × e^(-0.457 × lean), where lean is how far the past year was from usual. In an oil shock about 1.5 whatever the price is now, because it falls faster afterwards.

**Closing the tap**, one new field from $43, against a field that always pumps (350 worlds). "8% a year" = money now is worth more than money later.

| Close / open | $40 / $46 | $45 / $52 | $50 / $56 | $60 / $66 | $65 / $72 |
|---|---|---|---|---|---|
| 8% a year | +0.1% | +0.2% | +0.1% | -2.7% | -9.6% |
| No hurry at all | +0.2% | +0.8% | +1.7% | +3.8% | +3.4% |
| 3 years | -0.2% | -1.7% | -4.8% | -19.2% | -34.4% |

**Credit the bank takes over**, a very large group with the best rating: the whole credit line costs 13.75%, a loan at home 5.57%, what the bank takes over 8.57%. It takes over at most a sixth of what the same bank lends at once, after eight weeks of dear credit on twice the amount. So it is never a cheap way to borrow.

## v0.85.0: a late game with fewer questions, and number one

A very large group (worth about $2T, 40 weeks). Other dice in the runs.

**Small things.** New things on the desk in 40 weeks, nobody answers the rest:

| Limit | New on the desk | Done without you | It cost |
|---|---|---|---|
| Off | 50 | 0 | |
| $50M | 34 | 27 | $71M |
| $250M, with plans | 24 | 42 | $657M |
| $1B, with plans | 21 | 45 | $1.3B |

What stays is rivals, other AI labs, governments, offers, and the big questions of stores and industry.

**Play on.** Weeks in a row before it stops, limit $100M: "everything that asks me something" 1.6 to 1.9 (this game has something nearly every other week), "only the big moments" 4.8 to 6.0, and 3.6 with the last chapter running. That is why the second one is the usual choice.

**Rich list.** Three dice, 26 weeks: the three richest people between $1.7T and $2.8T, where they were $5T to $9T before. The growth of the largest company goes from 15% to 10% a year in half a year. Rivals stay within 10% above the richest person who is not one.

**Number one**, 60 duels for each way to play, five fronts, one of them the home of the opponent:

| | All fronts together at the end (−15 to 15) | Chance to win the vote | It costs, on a worth of $2T |
|---|---|---|---|
| Let your people decide | −5.6 | 23% | 0 |
| The best plan with what you can see | 2.4 | 77% | 0 |
| Look everywhere as well | 4.5 | 88% | $45B |
| One extra team every round | 4.8 | 87% | $20B |
| Everything money can buy | 9.8 | 98% | $235B |

The best plan was found by trying every one, so a person is below that. The three habits are within 5 points of each other, except that a careful opponent is weaker against somebody who does nothing (32%, others 17% and 19%).

## v0.85.1: rivals from an older game

A late game after a lost vote, four dice, nobody answers the rivals. Before: a rival above the richest other person in all 14 to 19 weeks measured, and still 48 weeks later. Now they are below that person after 8 to 18 weeks.

**Number one, with votes that follow the lead.** 120 duels for each way to play, five fronts.

| | Chance to win | It costs, on a worth of $2T |
|---|---|---|
| Let your people decide | 4% | 0 |
| Four teams where it counts double, the rest where it seems needed | 50% | 0 |
| The same with three extra teams every round | 96% | $190B |
| The best plan with what you can see | 85% | 0 |
| The best plan with one extra team every round | 96% | $20B |
| Everything money can buy, and the best plan | 100% | $235B |

These replace the table of 0.85.0: there the lead only raised the chance per front.

## v0.86.0: places by distance, and a market that never empties

**Filling the quarters.** One very late game (ten cities, about 250 cafés and 650 restaurants), 40 weeks.

| | Plans for a quarter |
|---|---|
| Before | none; 2 places in 30 weeks |
| Now, without asking | 5 or 6 |
| Now, with "Fill them for me" | about 29 |

All 30 emptiest quarters asked at once: 24 give a plan, 103 places together for $340M, which bring about $1.2M a week. In the others nothing pays back in time, and the officer says so.

**What the distance rule does to who already plays.** Cafés and restaurants of a large group earn 2 to 6% more. A beginner's first café: no difference (nothing of your own is near).

**A tenth for the others.** Share of the coffee in a city where you have dozens of cafés: 100% before, at most 95% now. Your own cafés sell what they sold; only the total of the city is counted right.

**Time and size**, the same very late game: a week takes about 1 second instead of 2.8, and the game 22 MB of memory instead of 35 after eight weeks (places remember 60 weeks).

## v0.87.0: oil and the economy in every company

**What oil does to one very large group, a week**, against the usual price:

| | Oil at $45 | Oil at $170 |
|---|---|---|
| Airline | +$44M | -$111M |
| Factories | +$12M | -$27M |
| Stores | +$9M | -$15M |
| Trains | -$9M | +$22M |
| Energy (most taps shut) | -$10M | +$24M |

**The game as a whole**, three seeds each, against 0.85.1. The links cancel each other out over the years, so nobody gets richer or poorer by them.

| | Before | Now |
|---|---|---|
| Beginner, 150 weeks: worth | x1.53, x1.31, x1.47 | x2.10, x1.25, x1.24 |
| Middle of the game: profit a week | $21.4M, $20.9M, $20.3M | $20.9M, $19.4M, $23.7M |
| Very late: profit a week, 3 to 12 weeks | $3.06B, $2.96B, $2.90B | $3.11B, $3.03B, $2.97B |

The very late runs are short, because a week takes long there. They only show that the new questions don't bring in or cost a lot of money.

**Café choices**, 30 weeks, three seeds: longer hours cost a small café money, better beans mostly pay, $100 to $250 of ads works best and $1,000 loses.

## Measured on 0.87.0: the first three years, and one full year very late

Nothing in the game changed; these are only measurements, played by a script.

**A beginner with one café**, 150 weeks, 16 games in each of the 10 cities. The café is opened once and then only kept staffed. Worth is against the $60K at the start, a bankrupt game counts as 0.

| | Café with the most passers-by for its rent | Café with the best forecast |
|---|---|---|
| Worth, middle game | x10.6 | x16.2 |
| Worth, 8 of 10 games | x1.6 to x23.7 | x6.4 to x32.4 |
| Bankrupt, all cities | 15 of 160 | 7 of 160 |
| Los Angeles | 7 of 16 | 2 of 16 |
| London | 5 of 16 | 2 of 16 |
| Sydney | 3 of 16 | 1 of 16 |
| New York | 0 of 16 | 2 of 16 |
| The other six | 0 of 96 | 0 of 96 |

**A very large group, 52 weeks.** Three groups built by a script, with money added to get there, then cut back to $50B in cash. They are worth $304B to $435B and are smaller than the very late game in the table of 0.87.0. Each was played with four sets of dice, 12 years for each way of playing.

| | Left to your people | Also builds and opens |
|---|---|---|
| Profit in the year, average | $25.7B | $27.3B |
| Worth after the year, average | +8% | +10% |
| Worth, worst and best | -14%, +30% | -12%, +35% |
| Weeks with a loss | 0 or 1 | 0 or 1 |
| Bankrupt | 0 of 12 | 0 of 12 |

"Also builds" is a simple player: good plans, oil fields, stores and air routes. It buys no companies and leaves politics alone.

## 0.88.0: directors and growth advisors cost more

**Café to group**, the sensible bot, 182 weeks, one game per city, worth in millions. One game each, so partly luck: a dearer advisor also changes when things are bought.

| | Before | Now | Pay of the advisor a week, before and now |
|---|---|---|---|
| Lisbon | 8.6 | 9.3 | $1.6K, $2.6K |
| Paris | 254 | 231 | $6.6K, $14.0K |
| New York | 2.5 | 5.3 | $1.9K, $1.4K |
| Osaka | 366 | 315 | $3.3K, $8.0K |
| Brussels | 204 | 199 | $5.9K, $12.4K |
| Madrid | 194 | 200 | $4.0K, $8.3K |

**When a growth advisor is comfortable**: at most a quarter of the profit, and after the search three weeks of costs are left. The same bot, 18 games in 6 cities, middle game.

| | Week |
|---|---|
| Junior, 1 plan a month | 65, with 2 or 3 cafés (from 14 to 141) |
| Junior, 2 plans a month | about 74 |
| Senior, 2 plans a month | about 115 |
| Chief, 4 plans a month | about 150; 5 of 18 games had not got there after 182 weeks |

With this ladder the bot ends higher than without an advisor in 17 of 18 games, so the help is worth its pay.

**The first director**, the middle candidate, pay a week against what the first thing in the sector earns.

| | Before | Now |
|---|---|---|
| Stores (one chain) | $14K, 14% | $18K, 18% |
| Air (one route) | $27K, 5% | $49K, 9% |
| Energy (one plant) | $33K, 4% | $58K, 6% |
| Industry (one factory) | $33K | $58K, still under 1% of the best factory |

On top comes 16 weeks of pay to find them (was 4).

**A very late game, 53 weeks**: profit $2,706M a week against $2,726M. The yearly raise for 27 directors is $243K a week together. The advisor goes from $7K to about $140K. At that size it is a cost you see, not one that hurts.
