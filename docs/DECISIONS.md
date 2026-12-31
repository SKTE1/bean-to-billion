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
- **2026-12-09 — HUD & events (user feedback):** bottom-left desk button removed; the right button is now Settings (light/dark/system theme, mentor tips, backup, quit). Events that need a decision are a blocking pop-up shown right after the week resolves, one at a time; the weekly report follows when all are answered. Places are reached through the map (map-first).
- **2026-12-09 — M3b: store managers & chain standards.** Hire a manager per café from a small candidate pool (skill, salary ≈ 1.25–1.9× barista wage, 40 h incl. 20 h at the bar). Managers raise stock safety and morale, keep auto-staffing on, auto-decide shop-level events (skilled ones act proactively) and — when "follow chain standards" is on — apply the company template every week: price strategy (budget −10% / market / premium +15%, nudged by utilisation), beans, menu, hours, marketing. Chain tab in the office (always available). Schema v7, migration fills candidates.
- **2026-12-10 — Feedback round (real playthrough):**
  - Investigated "café 2 and 3 never profitable": no calculation bug. Causes: the founder's unpaid hours only go to the first café; later cafés sat on quieter streets (half the foot traffic); awareness takes 12–18 weeks to build. Fixed one model error in the player's favour: own cafés in the same district now share customers (cannibalisation). Added a per-café "Why is this café losing money?" diagnosis (foot traffic, awareness, staff/rent ratios, founder hours, pricing, capacity, stock).
  - Loans: three products — 1 yr (30% of capacity, base+5.5%), 5 yr (60%, +4.5%), 10 yr (100%, +3.8%); capacity = equity − debt, i.e. borrowed money ≤ 50% of total assets. No more automatic loan when signing a lease: the player goes to the bank.
  - Spending is immediate: signing a lease, machine upgrades, letting people go and event answers are applied instantly (cash updates right away). Event answers are shown in a stable shuffled order; decision events no longer appear on the desk.
  - Bankruptcy: 10 consecutive weeks of negative cash (no instant cut-off), with a bank warning every week.
  - Lease page dashboard: foot traffic past the door, rent per month, rivals, visibility, size, who walks there.
  - Motion: sheets slide up, decision pop-ups spring in, pages zoom open from the tap point, report numbers count up from 0, buttons press in; respects reduced-motion.
- **2026-12-10 — M3c: named rival chains & market share.** Nine fictional chains (global giant, aggressive, budget, premium, specialty; some local to one city) are seeded per city. Each chain store replaces an independent café, so the starting competition per district is unchanged. A chain store pulls customers by segment from its quality, its price (including any price cut) and its city brand (logit weight; an independent = 1). Every week, `tickMarket` splits each district's coffee customers between you, the independents and the chain stores, which gives market share per city. Chains then trade: fixed costs are set at their first week, about 22% margin. They keep about 40% of profit. They close cafés after about 16 loss-making weeks and can go out of business. They expand slowly up to 1.2× the district's normal rival count; aggressive chains prefer your streets. They also buy independents and run brand campaigns. Aggressive chains (and rarely the giant) start a price war of −18% (−10% for the giant) for 8–14 weeks when your city share jumps. Your **brand per city** grows with known cafés and marketing; new cafés in that city start with up to 55% of it as awareness. UI: a "Rivals" tab in the office (share bar, trend, brand, chain cards); chain cafés appear on the map with coloured awnings; the lease and diagnosis cards name the chains and flag price wars. The bankruptcy rate per start city stayed about the same as before (sensible strategy, 20 runs). Schema v8; the migration seeds chains into existing saves.
- **2026-12-10 — M3d: credit rating, covenants and economic cycles.**
  - Economy: a world cycle moves through four phases (expansion, slowdown, recession, recovery), each with its own target output gap. Phases turn at random, with minimum lengths. Every country follows the world with its own sensitivity, plus a small local wobble.
  - Café demand moves with the economy by about ±7% per unit of output gap. Tourists feel it most (1.6×), then snobs, office workers and families; students least (0.5×). Rent asks on new listings move ±8% with the cycle.
  - Interest rates: six central banks (one for the euro countries) meet every 6 weeks and move their rate in 0.25% steps (0.5% in a deep recession) toward neutral + 2.2% × gap. Rate moves only make the news in your markets. New loans and the credit line use the current rate; existing loans keep their fixed rate.
  - Refinancing: you can swap a loan to today's rate for a 1% fee once it is at least 0.25% cheaper.
  - Credit rating: AAA to D from a scorecard. It weighs debt against yearly EBITDA (25 points), interest cover (10), EBITDA margin (15), cash buffer (10), revenue size (30) and track record (10, minus points for weeks overdrawn). The score is smoothed and checked every 4 weeks; the rating moves one notch at a time.
  - Rating limits: below $0.5M revenue a company can rate at most BBB, below $2M at most A, below $10M at most AA. In the first 26 weeks of results the bank won't rate you below B. Being overdrawn for 4 or more weeks means D.
  - What the rating gives: borrowing room from 0.5× equity (CCC) up to 2× (AAA), with B at 1×, which is the old "debt ≤ half of assets" rule. Rates go from +2% (CCC) to −2.2% (AAA). The credit line goes up to 8× the base $15k. At D the bank stops lending.
  - Covenant: net debt may be at most 4× yearly EBITDA. It is tested every quarter, starting a year after the first loan. The first breach costs a waiver fee of 0.25% and adds 1% to all loans. A second breach in a row halves the remaining terms (minimum 26 weeks) and stops new lending. Passing a test again removes the penalty.
  - UI: a Rating tab at the bank (grade, what it unlocks, scorecard bars, covenant status and next test, economy card with the central-bank rate and the café-demand effect), penalty and refinance buttons on loans, and the economy shown per city in the city picker.
  - Balance: per city it is the same as M3c (sensible strategy, 20 runs). Schema v9; the migration starts the economy and gives each company a fresh B rating.
- **2026-12-10 — M3e: Growth Officer, CEO Inbox, talent market and goals (M3 complete).**
  - **Growth Officer**, a "Growth" tab in the office, comes in three tiers. Salary is 2.5×, 5× or 9× of 40 hours at the local barista wage, plus a signing fee of two weeks' salary.
    | Tier | Cities scouted | Proposal every | Estimate error |
    |---|---|---|---|
    | Junior | HQ city only | 4 weeks | ±45% |
    | Senior | all your cities | 2 weeks | ±20% |
    | Partner | all your cities, first pick of prime spots | week | ±7% |
  - Each proposal runs the real `forecastShop` on every listing in reach with a standard fit-out. The advisor adds their own error, which stays the same for each advisor and site, so a junior can talk you into a bad street. The best-looking site is proposed. At most 3 proposals are open at a time. "Approve" signs the lease and the fit-out instantly.
  - **CEO Inbox**, at the top of the CEO Desk, shows at most 6 items.
    - Urgent: overdrawn, covenant broken, poaching offers, a café out of stock, overloaded, with unhappy staff, or eight weeks in the red.
    - Opportunities: expansion proposals, a loan that can be refinanced, a star manager for a café that has none, prime spots.
    - Info: goals reached, rating changes.
    - Poaching offers and proposals have buttons right in the inbox. Urgent items and proposals show as badges on the office pin and the Desk/Growth tabs.
  - **Talent market**: about 7% of manager candidates are stars (skill 0.85–0.97, about 0.5× higher pay, available for only 2 weeks, with a career line). Rival chains in the city try to hire away good managers (skill 0.6 or more, employed 12 weeks or more). The chance rises if the manager is paid below market or is a star. You have two weeks to match the raise (+12–25%) or the manager leaves.
  - **Goals**: Chapter 1 "The Founder" has 5 goals and Chapter 2 "The Chain" has 7, with progress bars. Goals are checked weekly and announced in the news. There are no cash rewards (realism).
  - Schema v10. Balance per city is the same as M3d (the simulation strategy doesn't hire advisors).
- **2026-12-10 — Offices in every city (v0.8.1, schema v11).** `state.office` became `state.offices` (one per city) plus `hqCity`. Your first office is the head office; you can move the head office to any city where you have an office. Marketing and HR floors only help the cafés of their own city (their perk is local). Finance works company-wide, so you need only one Finance team. Rent and salaries use that city's prices. Every city map has an office tower: "Offices to let", "Regional office" or "Head office". The junior Growth Officer scouts the HQ city.
- **2026-12-10 — M4a: C-suite (v0.9.0, schema v12).** There is a new office tab "C-suite" with four seats.
  - **Unlock**: you need a head office (any office floor) and at least 3 cafés.
  - **Candidates**: headhunters keep a shortlist of 3 per empty seat. Each candidate has skill 0.3–0.97, a career line, and is available for 4–9 weeks.
  - **Pay**: salary is HQ-city barista wage × 40 h × (3 + 5·skill) + employer charges, about $1.7–2.6k/week in Lisbon. Hiring costs a signing bonus of 4 weeks' salary; firing costs 8 weeks' severance.
  - **Effects**, scaled by skill and applied company-wide:
    - CFO: −0.25–0.75% on loan rates and −3–10% corporate tax through tax planning.
    - COO: −4–12% on ingredients and +2–8% service capacity.
    - CMO: marketing works +15–40% harder and city brands grow faster.
    - CHRO: happier staff (morale target +2–7%), better applicants, and rivals poach 25–60% less.
  - **Balance**: executives pay off from roughly 8–10 cafés. They are a scale decision, not an automatic win.
  - Implemented as direct hooks in finance, shop, rivals, talent and market.
- **2026-12-10 — Who does what (v0.9.1, schema v13), at the player's request.** Free automation is gone; tasks shift as you grow.
  - **Without a manager (you):**
    - You set marketing and hire staff. There is no more automatic hiring. A "Hire N to cover X h" button picks the best-value applicants, but only when you tap it. The inbox warns when a café is short-staffed.
    - Restocking is a simple standing order: "reorder when below N days, order up to M days". It is checked every evening and delivered the next morning, using day-by-day consumption with busier weekends. N = 0 means you order by hand with "Order now".
    - You work at most 70 h a week, split over your cafés as you like (was 60 h in one café).
  - **Manager:** takes over their café's restocking (reorders below 2 days, adds a safety margin based on skill), hiring, and marketing (6% of revenue while the café is little known, then 3%). The chain template no longer sets marketing.
  - **CHRO:** hires baristas for every café. Replaces a manager who quits (poached) with someone at least as good. Hires a manager for every new café just before it opens. Each hire costs 3 weeks of the manager's salary as a recruitment fee.
  - **CMO:** takes over marketing for each city. The budget is a share of revenue you set (default 4%, max 15%) and goes mostly to the least-known cafés.
  - Balance matrix unchanged (simulation strategies hire with `hiringPlan`).
- **2026-12-10 — CHRO hiring fix (v0.9.2).** The CHRO hired only at the end of a week and only from the public applicant pool (6 per city, 9 with an HR floor). With several cafés the pool ran dry and gaps stayed open. Fixed in three ways:
  - Recruiters now headhunt extra applicants when the pool is empty (up to 8 per café per round, +0.03 skill).
  - Staffing also happens at the start of the week, so new hires work that week.
  - Hiring a CHRO fills the gaps right away.
- **2026-12-10 — The C-suite takes over work instead of giving percentage bonuses (v0.9.3, schema v14).** At the player's request, every percentage bonus is gone. The player picked these duties for each executive. Skill decides how well an executive judges: event answers, how precisely the CMO prices, campaign strength, which managers the CHRO keeps.
  - **CFO**
    - Keeps a cash buffer of N weeks of fixed costs (you set N, default 4).
    - Opens and draws the credit line before cash runs low, and repays it when cash exceeds 1.5× the buffer.
    - Refinances loans once rates drop 0.5% or more, and pays the most expensive loan off early when cash exceeds 3× the buffer.
    - Guards the covenant: from 85% of the limit (net debt / EBITDA above 3.4×) there's an inbox warning, and no early repayments, COO equipment or CMO campaigns.
    - Answers money events.
  - **COO**
    - Upgrades the espresso machine after 2 weeks above 90% capacity, within a quarterly budget you set (default $25k).
    - Tightens the reorder rule at cafés without a manager after a stock-out.
    - Cuts an hour of opening time at cafés that lost money for 8 weeks while mostly empty.
    - Answers operational events.
  - **CMO**
    - Sets each café's marketing from your % of revenue.
    - Sets prices against the store-weighted price level of the city's rivals, adjusted for quality, and meets price wars halfway.
    - Runs a city campaign (25% of a week's city revenue, at most once every 12 weeks) when the brand drops 3 points from its peak or a rival opens a store. A campaign lifts brand and awareness by 3–7%.
    - Keeps the menu seasonal and local: cold brew in the warm months, sandwiches near offices, shops and universities.
    - Answers PR events.
  - **CHRO**
    - Hires staff and replaces managers (as before).
    - Answers poaching offers: keeps stars and anyone with skill ≥ 0.75 − 0.15 × the CHRO's skill.
    - Raises wages that fall below market.
    - Pays a one-week bonus when morale drops below 45%.
    - Answers staff events.
  - Every action shows up in the news as "💼/⚙️/📣/🤝 name (role) …".
- **2026-12-10 — M4b: R&D, roastery and coffee farms (v0.10.0, schema v15).** Kept small on purpose: each piece is one clear decision, and the details are visible in the office.
  - **R&D** (office → R&D tab) needs a head office. One project runs at a time. Its cost is paid evenly over the weeks it runs, and a finished project is yours for good.
    - Barista Academy: $12k, 6 weeks. New baristas start with +0.08 skill.
    - Loyalty app: $45k, 12 weeks. +5% guests in every café; costs $300/week to run.
    - Roasting know-how: $20k, 8 weeks. Unlocks building a roastery.
    - Direct trade: $30k, 10 weeks. Needs roasting. Green coffee 8% cheaper, and unlocks farms.
    - Bottled cold brew: $60k, 12 weeks. Needs a roastery. Supermarket sales in every city you're in, scaling with brand.
  - **Roastery** (one per company, office → Supply tab)
    - Size and cost: 400 kg/week; about $120k × √(the city's construction index).
    - Running cost: about $1k/week in Lisbon (rent, 1 roaster, energy).
    - What it saves: your own roast costs green × 1.18 + $1.20/kg, plus $0.60/kg shipped to other cities. That replaces bought specialty beans at about $18/kg, for whatever share of your cafés' beans its capacity covers.
    - Wholesale: an optional toggle sells spare capacity at 75% of the market price.
    - Payback: from roughly 8–10 cafés, so it's a mid-game decision.
  - **Green coffee market**: an index with a slow random walk between 0.7 and 1.6, multiplied by world harvest events (harvest failures and bumper crops).
  - **Farms** (30 ha) in Colombia, Ethiopia, Vietnam and Brazil. Each has its own price, yield, running cost and harvest month.
    - Harvest is once a year, at the earliest 26 weeks after buying. Weather sets it at 0.6–1.2× (Ethiopia has more risk); a world harvest failure cuts it to 60%.
    - With a roastery, up to a year of roasting goes into stock and the roastery uses it at only the $1.50/kg transport cost. The rest is sold at the farm gate (60% of market).
    - Selling a farm returns 85% of what you paid.
  - Not built yet: supply as a separate entity, which comes with M4c (entities).
- **2026-12-10 — Managers and executives pay for themselves (v0.10.1).** The player made no profit once every café had a manager and a CHRO was hired. Measured in Brussels: a manager turned a café's profit from about +$500/week into about −$800/week, and a full-time CHRO cost about $3–4k/week.
  - Managers now work 32 of their 40 hours behind the bar (was 20).
  - Manager pay is now (1.1 + 0.4 × skill) × the barista wage (was 1.25 + 0.6 × skill); a star adds 0.4 (was 0.5).
  - (Tried and reverted at the player's request: part-time pay for executives. The player wants the C-suite expensive and full-time, a late-game reward that pays for itself through its work.)
  - The CHRO now also puts a manager in every open café where the founder works no hours. Before, the CHRO only staffed new cafés and replaced managers who left, so older cafés, such as all of the player's Brussels cafés, never got one.
- **2026-12-10 — M4c: investors, dividends and the board (v0.11.0, schema v16).** Lives in the new office → Owners tab.
  - **Valuation**: a year's EBITDA × a multiple. The multiple is 6× by default, rises with quarterly revenue growth, and stays between 4× and 11×. It never goes below the assets, and debt is subtracted while cash is added.
  - **Investors**
    - They call from 3 cafés and half a year of results, once every 8–14 weeks; an offer stays open for 4 weeks.
    - Angel: 5–12%, no board seat.
    - Family office: 10–20% at a fair price, board seat, wants +3% revenue a quarter and dividends.
    - VC: only when you grow more than 5% a quarter; 15–30% at the best price, board seat, wants +10% a quarter.
    - The holding always keeps at least 51%.
    - You can buy an investor out at their stake's value + 20%.
  - **Dividends**: paid only from distributable profit and cash in the bank. The holding gets its share as income; investors get theirs. The holding cash is for later: CEO wealth (M4d) and investing (M6+).
  - **Board** (once an investor has a board seat)
    - Starts at confidence 60 and meets every quarter.
    - Revenue growth vs target: +8 if met, −5 if just missed, −12 if clearly missed. A dividend that quarter gives +4; a covenant breach gives −10.
    - Up to 3 agenda items, which also show as urgent in the inbox: dividend request (family office), paying down debt (from 2.5× EBITDA), a C-suite review after a missed target, and the plan for next quarter (promise more for +4).
    - An unanswered item lapses after 4 weeks: −5 and the board's default.
    - Below 30 the board blocks new loans and executive hires.
  - Separate operating companies per sector, and selling or IPO-ing them, come with M5/M6, once there are more sectors.
- **2026-12-09 — M5a (v0.12.0): boards for everything, net worth.** Your own company always has a 5-seat board that meets every 13 weeks with 1–3 decisions from a 16-item pool (dividend, price, new city, marketing push, pay/bonus, cut costs, raise money, pay down debt, star hire, team shares, research, delivery partnership, buy a rival, bean quality, opening hours, roastery). You can add one item yourself ("Set the agenda"); each item shows the reading it rests on. Seats follow your stake; other seats are named directors with a leaning (growth, cash, payout, people, loyal, numbers) and the vote is shown openly. A meeting waits 3 weeks, then the board decides without you (management's proposal); "Let the board vote without me" does that at once. Why: the player asked for dividends only through a board meeting, modelled on the genre reference's boards. The instant dividend button, board confidence and board vetoes from M4c are gone. Management's default for costly hires is "no hire", so ignoring meetings never buys an expensive C-suite. Net worth (avatar top-left): donut by holding, weekly history, a fictional top-300 rich list, your company card, wallet/debt/interest, and placeholders for listed and startup stakes (M5b/M5c). Full design and the bigger decision pool for startups and listed companies: docs/INVESTING_DESIGN.md.
- **2026-12-10 — M5b (v0.13.0): startup hub.** Demo day every 4 weeks brings 2–3 fictional startups with a seed round. Each has five meters (Team, Product, Market, Traction, Runway) that drift toward a hidden potential; the meter score and the stage set the value. Buy 5% or 10% packages from your wallet (holding cash), or "Keep my share" when a startup raises again (leads with 10%+ may take 2×). A round only fills if the score clears a bar that rises every stage (48, 53, 58…); a failed round means 13 weeks before the next try and often the end. Stakes are locked until a buyout (special board meeting: sell / ask 25% more / not yet) or a listing; exit bonus +20% for seed investors, +10%/+20% for 10%/20% stakes. From 10% you get board seats; startup boards reuse the board system with 16 startup items (pivot, star technical chief, the next million, bridge, cut the burn, bankers, free tier, grant…). Startups you skip vanish when their round closes, so saves stay small. Balance: random spraying over 5 years gives about 3–4× including paper value, with ~70% of startups failing; reading the meters does better. New ledger account "investments" on the holding (schema v18).
- **2026-12-10 — v0.13.1: "Why cash moved" in the week report.** The player saw a negative weekly result while cash went up. Cause: sales tax is collected with every sale but paid to the tax office only at quarter end, depreciation costs no cash, and stock bought differs from stock used. The report now bridges result → cash change and says how much of the cash is sales tax still owed.
- **2026-12-10 — v0.14.0: decisions that depend on the moment, a results screen and a newspaper.** Every board choice now gets a "fit" for the situation (about −1 to +1): growth works with demand and room in the cash, saving works when cash is tight, payouts hurt then, people-moves help a weak team; plus some luck. For startups the fit scales the meter effects (a good call up to +70%, a bad one shrinks gains and deepens losses); for your own company it moves investor mood (±5% per decision, max ±20%, fading 4% a week), which feeds the valuation. After each vote a full-screen card shows the headline, the meter changes, the votes, and the value before/after (Up/Flat/Down). The week report is rebuilt: revenue, net income vs last week, cash change, where the cash went, a breakdown, the week's board decisions, and "The Morning Ledger" with Top/Coffee/Markets/Startups/World tabs. Stories carry an importance score (exits and shutdowns 90+, buyout offers 85, failed rounds 72, your votes 55–80, new rounds 58, filler 18–22), so big news always leads and other companies fill the gaps. A "Skip to the next week?" check comes before every week (can be turned off; it warns about waiting meetings and open decisions). Startup packages now depend on size: Seed/Series A 5/10/15%, Series B/C 2.5/5/10%, later only 2.5/5%.
- **2026-12-10 — v0.14.1: verdict now, effect next week; package size by value.** Right after a vote you only see a verdict (Good call / Flat / Bad call, from the fit). The effect on the meters and the value is held back (`boardPending`) and lands, with its newspaper story, the week after; listed companies will take 1–2 weeks (hook ready for M5c). Package sizes no longer depend on the stage but on the value after the money: under $30M (most rounds) 5/10/15%, above it 2.5/5%.
- **2026-12-10 — v0.14.2: packages are always 5, 10 or 15%.** The 2.5% size is dropped; every round offers the same three packages.
- **2026-12-10 — v0.15.0: M5c part 1, the stock exchange (schema v19).** 30 fictional listed companies in 10 sectors (coffee, food, retail, hotels, tech, finance, energy, telecom, health, mobility), worth $300M–$30B. A price tends to its fair value: a year's profit times the sector P/E, adjusted for growth and lightly for the economy (+6% per point of output gap), plus a fading mood after results and news. Weekly moves: a market factor (~9% a year on average), a sector factor and noise. Every quarter each company reports: profit against what the market expected moves the mood; dividends (profit × payout) go straight to your wallet. Trading from the wallet with a 0.25% fee; big orders move the price (1.5× the share of the company traded), and the price ends at your average price, so your own order never shows a paper gain and a quick round trip loses money. Rule: at most 15% without a seat; from 5% the seat comes at the next board meeting, after which you can buy on to control (50% gives 4 of 7 seats). Listed boards have 7 seats and 10 decisions (buyback, new shares, dividend policy, guidance, a new country, cut costs, buy a rival, the chief executive, a spin-off, research); the effect hits the price 1–2 weeks after the vote. Only the highest stake line you cross (5/10/15/25/50%) makes the paper. Your shares count in net worth. Still to come in part 2: listing your own company and merging a company you control.
- **2026-12-10 — v0.15.1 (schema v20): company money, two packages, a focused paper.** Startup packages and shares are now paid from your company's cash, and dividends, exits and sales go back to the company (older saves: the holding's stakes move into the company as capital, no cash moves). Each startup round offers two packages, drawn from 5, 10 and 15%; you can buy one or both. The paper prints only board votes, sales (exits, buyout offers, your share sales) and market moves. Your own news comes first; when it's thin, the week's biggest movers and a vote at a board you don't sit on fill the page. Empty tabs are hidden.
- **2026-12-10 — v0.15.2: taxes are paid every week.** Sales tax goes to the tax office the week it's collected, and corporate tax is brought up to date every week with the quarter so far (rate × (profit this quarter − losses carried forward), minus what was already paid this quarter; a bad week gives some back). The quarterly total is the same as before, but there is no big drop in cash at every quarter end any more. Older saves pay the sales tax they still owe in their first week.
- **2026-12-10 — v0.15.3 (schema v21): store managers pay for themselves.** Playtest: a chain of ~12 managed cafés lost money every week; wages were 47% of sales. Causes: managers asked 1.1–1.5× a barista wage, and auto-hiring added fixed 38/20-hour blocks and never cut back, so managed cafés ran ~20 hours over what the traffic needed. Now managers ask 1.0–1.3× (stars more), work 36 hours behind the bar (was 32), hire for the hours actually missing (12–38, in steps of 4), and trim the rota when it is more than 5% above what the traffic needs (priciest hours per skill first, nobody is fired, small morale dip). Existing managers move to the new pay scale. Sim (one café, 10 weeks after hiring): managed profit Paris $206 → $839 a week, New York $220 → $1,072, Brussels $542 → $1,146, now clearly above a founder-run café.
- **2026-12-10 — v0.15.4 (schema v22): rent review.** Sim (14 cafés per city, managed, weeks 20–30): rent was 22% of sales in Paris and 38% in New York, and 50–100% for 100–140 m² units, where real cafés pay about 8–15%. Base rents lowered: Paris 75→60, London 110→85, Dubai 105→85, Sydney 70→60, LA 65→55, New York 140→95 $/m²/month (Lisbon, Madrid, Brussels and Osaka were fine). Units above 60 m² rent for less per m²: × (60/m²)^0.35, about −25% at 130 m². Existing leases and listings are re-priced once. Result: Lisbon 11%, Brussels 8%, Paris 16%, New York 23% of sales (New York stays the hardest city on purpose).
- **2026-12-10 — v0.16.0: M5c part 2, your own listing and taking companies over (schema v23).** Player rules: (1) your coffee company has no board until it is listed. While private you decide each item yourself ("Make a decision" in Office → Owners), at most once per item every 13 weeks; private investors take shares but no seats (existing ones lose their seat). (2) A listed company can only join your group at 100%. IPO: needs 8 open cafés, a year of results, a profit in each of the last two quarters and a value of $10M+. You sell 15, 25 or 35% as new shares at 10% under fair value, 6% fees; you always keep 51%+. The money goes to the company; a 5-seat board meets from 4 weeks later. Your share price moves toward the company's value per share, with a mood that rises or falls after quarterly results against expectations; net worth uses the market price once listed. Takeovers: from 50% of a listed company you can offer 25% over the market price for every other share; at 100% it leaves the exchange and joins your group, and its quarterly profit flows to your company.
- **2026-12-10 — v0.16.1: group companies live under Net worth.** A company you own outright is not on the exchange any more, so it is shown next to your coffee company under Net worth → Your companies (value, profit a quarter, what it has paid you), not under the exchange's Your shares.
- **2026-12-10 — v0.17.0: M5d, fund manager (schema v24).** Office → Funds. Once your company is worth $20M+ you can raise a fund from 3–4 outside investors (pension funds and trusts: Patient, Steady, Partner). Size: 1.5× your company's value ($25M–$200M); later funds grow or shrink with the last fund's multiple (Partner investors add 20% after a good one). Your company puts in 5, 10 or 20% and earns 2% a year to run it (of the whole fund while buying, of what's still invested after) plus 20% carry on everything paid back above the fund's size. Life: buys for 2 years, then sells listed shares over the next 3 and waits for startup exits; at the end leftover startups go to a secondary buyer at 70% of value. Settings: what it buys (startups/listed/both), risk (risky/balanced/safer), speed, share put to work (50–100%), buying on/off, stop buying early. It takes a slice of startup rounds as they close (15–35% of the open part by risk) and buys listed shares trading under fair value (max 10% of a company, within your no-seat cap). Fund stakes count toward your board seats; a full takeover pays the fund too. Net worth counts your company's share of the fund's value. A 5-year test fund returned about 1.9× with $11M fees and $34M carry on $200M.
- **2026-12-10 — v0.17.1: funds get their own pin (schema v25).** Per the player: less in the Office. Funds moved out of Office into a fixed "Fund house" pin on the map. Before your first fund an empty "Fund offices" pin stands in every city; the city where you raise your first fund becomes the fund house (`fundHouse.city`), and from then on the pin shows only there and later funds start there. Older saves with a fund get their HQ city. A full UI tidy-up comes once the game is complete.
- **2026-12-10 — v0.18.0: M4d, insurance, lawsuits and statistics (schema v26).** Per the player, nothing new in the Office. **Law & insurance** is a pin in the HQ city, with a badge when a case waits. *Insurance*: four policies you switch on or off: Property ($22 a café a week), Liability ($9), Business interruption ($14), all scaled by the city's price level, and Directors/D&O (0.15% of market value a year, only when listed). A low $250 excess costs ×1.3, a high $2,000 excess ×0.75. Property pays break-ins, leaks and broken machines or grinders; Liability pays slip claims and customer lawsuits including lawyers; Interruption pays the lost sales (recent weekly sales × lost share × weeks) after a leak, power cut or breakdown. Each paid claim adds 15% to premiums for a year, up to 60%. Premiums are booked under Utilities & insurance. *Lawsuits*: chance per week 0.4% × cafés^0.7 (+0.6% when listed), at most 3 open, from week 12. Kinds unlock with size: injury and food poisoning (insurable), dismissal (3+ cafés), supplier (5+), rival trademark (10+), regulator (20+), shareholders (listed, D&O). You settle (15–75% of the claim, depending on how strong their case is) or fight (8–16 weeks of court fees, then a verdict; losing costs 80–120% of the claim). Lawyers: none, a law firm ($900 a week: +12% odds, settlements 15% cheaper) or a top firm ($3,500 a week: +25%, 30% cheaper). With lawyers an unanswered case is handled for you after 3 weeks; without, the court rules by default and you pay the full claim. *Statistics*: Net worth → Statistics & timeline. Weekly charts for sales, profit, net worth, cafés, staff and cash (last year or all time, up to 10 years), totals per year, and a timeline of big moments (café counts, new cities, net worth marks, big own news). Older saves get the last year from the bank's records.
- **2026-12-10 — v0.19.0: restaurant sector, part 1 (schema v27).** The player chose: a separate company, concept-level depth, and an unlock at 5 cafés with a company worth $1M+.
  - **The company.** A "Restaurant group" pin in the HQ city. Founding creates a new company (`dining`) that the coffee company owns 100%, with its own books, taxes, loans and bank record. The start capital ($250K–$2M) moves from the coffee company. You can add money or take it back (capital first, then a dividend). Its value (a year's EBITDA × 6, at least its assets, minus debt, plus cash) counts inside the coffee company's value, so net worth and the share price include it. Once it exists, listings of 150–320 m² also come up.
  - **Restaurants.** You open one from the group pin (a list of spaces of 60 m² and up) or from any 🔑 listing ("Open a restaurant here instead"). Each restaurant is a pin on the map.
    - Concept: bistro, brasserie or fine dining. Each has its own prices (lunch and dinner), table turns, m² per seat, fit-out cost, staff per cover, food cost and appeal by customer group.
    - Cuisine: local, Italian, Asian, steakhouse or plant-based, with a bonus in fitting cities.
    - Kitchen tier ($60K/$140K/$300K × construction index), dining-room tier and seats. The fit-out takes 8 weeks; the deposit is 13 weeks of rent.
  - **Running it.**
    - Price level 70–160%. Ticket prices scale with the city's price level^0.8.
    - Menu size (short: less waste and better cooking; long: a few more guests) and ingredients (standard, fresh, premium).
    - Lunch and/or dinner; 5, 6 or 7 days.
    - Cooks and waiters as headcounts. Each head works 40 hours, so opening longer needs more people; you get advice on how many.
    - A head chef from a pool of 4 per city that refreshes every 4 weeks (skill, cuisine style, salary, fame), or a promoted cook.
    - An optional general manager who keeps the team at the advised size.
    - Marketing.
  - **Demand.** District foot traffic × customer mix × lunch or dinner rate × concept appeal. Guests choose against about 8 comparable restaurants on quality, ambiance, price, rating, guide stars and chef fame. Capacity is the lowest of seats × turns, the kitchen and the floor.
  - **Costs.** Food 30–33% of sales (by concept, ingredients, menu size and city); staff (cooks 1.3× and waiters 1.05× barista wage, ×1.25 for fine dining, plus payroll tax, chef and GM); rent; utilities; kitchen upkeep; 6% for card fees and supplies; depreciation over 10 years.
  - **Guide stars.** Fine dining gets an inspection every 26 weeks and can gain or lose a star (0–3) based on quality and rating.
  - **Closing.** The fit-out is written off and the deposit is lost.
  - **Calibration (60 weeks, with a GM).** Margins: Paris bistro 7%, brasserie 10%, fine dining 15%; New York 1% / 11% / 18%. Lisbon is thin (cheap prices, low purchasing power).
- **2026-12-10 — v0.19.1: restaurants run like the cafés.** The player's choices: group figures, the same C-suite, and managers picked from candidates.
  - **Restaurant managers.** Each city has 3 candidates, refreshed every 4 weeks, each with skill and pay. About 8% are stars at skill 85+.
    - A manager sets the team to the advised size each week; a weak one (skill under 45) keeps one extra waiter.
    - Without a CMO, the manager also nudges prices on how full the room is (±5% × skill, within 80–150%) and runs local marketing (1–4% of sales, depending on how well known the restaurant is).
    - Whatever the manager or the C-suite runs is locked on the restaurant page ("Run by …").
  - **The same C-suite runs the restaurants.**
    - CHRO: hires a manager for every restaurant (also one week before it opens), with a skill of at least 50 + 15 × the CHRO's skill and a fee of 3 weeks' pay. Hires a head chef where there is none or only a promoted cook (fine dining needs skill 65+).
    - CMO: sets prices from quality, guide stars, rating and how full the room is, and spreads a marketing budget of 2.5% of sales per city.
    - COO: puts in the next kitchen tier when more than 12% of guests are turned away two weeks running.
    - CFO: moves money from the coffee company when the restaurant company has less than 4 weeks of costs.
  - **Group figures.**
    - The cash at the top shows the group (coffee plus restaurants).
    - The week report shows group revenue and net income with a split per company, and the restaurants' cash change as a line under the cash bridge. The breakdown is the combined P&L.
    - Statistics record the group's revenue and profit.
    - At each quarter end, profit above the reserve (8 weeks of costs, at least $100K) goes to the coffee company as a dividend. This can be turned off on the group pin.
- **2026-12-10 — v0.20.0: real estate, part 1 (schema v28).** The player chose: a separate company, building on land plus buying let buildings plus buying your own premises, tier and options, and an unlock at a company value of $5M.
  - **The company.** A "Property" pin in the HQ city. It works like the restaurant group: 100% owned by the coffee company, its own books, part of the group figures (cash at the top, week report split, statistics). At each quarter end, profit above a reserve (8 weeks of costs, at least $250K) goes up as a dividend; this can be turned off. Its value (buildings at value + cash − debt) counts in the coffee company's value.
  - **Land.** The existing 🏗️ plots can now be bought, plus 6% transfer tax. Land prices now rise faster in expensive cities (× (retail rent/30)^0.8), so yields stay in line. Held land pays 0.3% a year property tax.
  - **Developing.**
    - Choose apartments, offices or a mall, with a fit per district.
    - Tier: Basic, Standard, Premium or Luxury (cost ×0.75/1/1.4/2, rent ×0.8/1/1.3/1.75).
    - Floors: apartments up to 12, offices 20, malls 4. Over 4 floors needs lifts.
    - Options: lifts, gym, parking, concierge, green roof, conference floor, food court, cinema. Each adds rent and some letting, and has its own upkeep.
    - Cost: floor area × build cost × construction index, plus 18% fees and permits. A fifth is paid up front, the rest week by week. If the money runs out the builders stop. It takes about 30 weeks + 3 per floor.
  - **Letting.** Occupancy moves toward what the market takes. That depends on the kind, rent level (70–140%), district fit, options and the economy (offices swing hardest). An optional managing agent (3% of rent) sets rents and lets space faster. Running costs: 18–28% of potential rent, maintenance 1% a year, property tax 0.4%, option upkeep, depreciation over 50 years.
  - **Value, built against flipping.** Before a building has been let for half a year, its value is its cost. After that, the last year's average NOI over the cap rate (5–6.5%, lower in rich cities), capped at 1.2× its cost, and never below its land cost. Buying costs 6% transfer tax. Selling takes 4–10 weeks at value ±5%, minus 2% fees, and pays off the building's share of the mortgage.
  - **Buildings for sale.** About 2 per city where you're active, 3–7 weeks on the market, priced at NOI over the cap rate ±. Older buildings have higher upkeep.
  - **Your own premises.** On a café or restaurant page: "Buy this building" (a year's rent × 0.92 over 6% × 1.05, plus tax). The rent then goes to the property company and is netted out of the group's revenue and rent. If the café closes, the unit is let to an outside tenant.
  - **Mortgages.** Up to 60% of the value of let buildings, over 20 years at about the 10-year rate − 1.5 points. Secured loans don't count toward the debt covenant.
  - **Renovating.** Go up a tier, or add an option. Paid week by week; while the works run, 30% less can be let.
  - **Calibration.** 1,000 m² of land, Standard apartments on 6 floors, after the build and 60 weeks of letting:

    | City | NOI yield | Value against cost |
    |---|---|---|
    | Lisbon | 6.2% | +9% |
    | Paris | 6.8% | +28% (cap) |
    | New York | 7.3% | +30% (cap) |
- **2026-12-10 — v0.20.1: demand and projected profit for property.** The player asked to see whether there is demand (homes, offices) or a crowd (malls), and what a composition would earn.
  - **Demand per district and kind** (`demandFor`), shown as Very high / High / Medium / Low with a reason.
    - Homes and offices: how well the district's people match the layout. Homes also do a little better on quieter streets.
    - Malls: the daily crowd passing by (footfall / 15k), and who it is.
    - All kinds: the economy (offices swing 1.5×) and how much of the same you already have there (each 20k m² × city size halves it).
    - Demand now drives rent (×0.7–1.12) and how full a building gets. This replaces the fixed district fit.
  - **District rents are damped:** homes ^0.3 and offices ^0.5 of the district rent multiplier, malls ^0.8. Each mall floor up earns 15% less.
  - **Layouts** (number of units): studios, flats or family homes; small suites or whole floors; boutiques or big stores. Each has its own unit size, rent per m², occupancy, running costs and the people who want it.
  - **Designer.** The demand card sits on top and picks the best kind and layout. Below it a projected-profit card: rent, running costs, NOI, depreciation, corporate tax, profit a year, yield, payback years, value against cost, and a 12-year cash curve including the build. It updates with every choice of kind, layout, style, floors and options.
  - **Plot page.** "What it could earn": for each kind, the best layout at Standard style and its profit and yield before you buy, plus the demand card.
  - **Calibration, Lisbon, 1,000 m², 6 floors.** Offices in the business district 8%; boutiques on the shopping street 7.6%; studios near the university 6.6%; flats in a residential area 5.2%. Poor matches (offices at the university, a mall in a residential area) yield 2–2.5%.
- **2026-12-10 — v0.20.2: full-screen layout, back and close buttons, two-way sliders.**
  - **Full screen on iPhone.** The status bar is now `black-translucent`, and the map and pages use `100lvh`. This removes the blurred band at the top and the empty white strip at the bottom. The HUD sits closer to the edges.
  - **Every page and sheet has the same bar:** a back arrow (‹) on the left and a close cross (✕) on the right. On pages, back goes one level up and the cross goes to the city. The week report has both too. Event pop-ups keep their choices and have no cross, because they must be answered.
  - **Week report.** Cash change now counts up from zero, like revenue and net income.
  - **Two-way slider for shares, loans and the credit line.** A mark shows what you hold now. Slide right to buy, borrow or draw; slide left to sell or pay back. Below it you see your stake or debt after the move, the cost or proceeds, and your cash after. Loans are paid back most expensive first.
- **2026-12-10 — v0.20.3: sliders everywhere money moves; iPhone edges.**
  - **Two-way slider on every money move.**
    - Bank loans: the slider is now at the top of the Loans tab.
    - Property company: putting money in or taking it back, and the mortgages.
    - Dining company: putting money in or taking it back.
    - New decision `repayMortgage`: pays mortgages back early from the property company's cash, most expensive first.
  - **100lvh reverted.** On iOS 26 the web view itself stops above a native white strip at the bottom. `100lvh` only pushed the HUD under that strip.
  - **Colouring the strip instead of removing it.** The bottom strip and the status bar area take the manifest and `theme-color` colour. That colour is now sky blue on the map and the page colour on pages. Removing the strip entirely depends on iOS (WebKit bugs 301994 and 300965).
- **2026-12-10 — v0.20.4: sliders only for the credit line and shares.** At the player's request. Bank loans, mortgages and moving money between companies are back to their buttons. The `repayMortgage` decision stays in the engine, unused by the UI.
- **2026-12-10 — v0.20.5:** sliders are back for moving money into or out of the property and dining companies. Loans and mortgages keep their buttons.
- **2026-12-10 — v0.21.0: hotels.** The player chose: its own hotel company, built on land, run like the restaurants, unlocked at $25M company value.
  - **Company.** `hotelGroup` is entity "hotels", owned 100% by the coffee company, like dining and property. It has its own pnl, credit record and valuation, and sends a quarterly dividend upstream. It appears in the group report, the top-bar group cash and the company value. Money moves in and out with the slider.
  - **Land and design.**
    - Plots come from the same land market as property. The plot page shows "As a hotel" (3★ and 4★ forecast) and a "Buy for a hotel" button.
    - The designer offers 2–5 stars, floors (up to 24) and a suite share. The building covers 60% of the plot and rooms take 70% of the floor area. Suites are twice the size at 2.2× the price.
    - Eight facilities: restaurant, rooftop bar, spa, pool, gym, meeting rooms, parking, and your own coffee bar. Each has a build cost, earnings per occupied room, and a pull on business or leisure guests. Each star level expects certain facilities; missing ones cost reviews.
    - The designer shows demand, a projected profit (rooms, extras, costs, operating profit, depreciation, tax, yield, payback) and a 12-year cash curve.
  - **Demand.** Leisure guests come from the district's tourists and well-off locals, scaled by city tourism and the season. Business guests come from office workers, scaled by the economy. Your own rooms nearby dampen demand.
  - **Running a hotel.** Price level and seasonal pricing (up to +25% in high season, −20% in low), staff against the advice, marketing, and a manager from candidates. The C-suite takes over as with restaurants: the CHRO hires managers, the CMO sets prices and marketing, the CFO tops up cash. Facilities can be added later (8 weeks of works).
  - **Calibration, Lisbon, 1,200 m², 7 floors.** Operating profit on land plus build: about 6.5–8.5% in the old town, business district and shopping street. Residential areas and the university quarter run at a loss.

## v0.22.0 — AI lab
- New group company (100% owned), unlocks at $250M company value, minimum $20M start capital. Own map pin "AI lab" (🤖).
- Compute: rent GPUs per week ($340 each) or build datacenters (2k/8k/25k GPUs, ~$38K per GPU, 30–52 weeks, a quarter up front, $55/GPU/week to run, written off over 4 years).
- Researchers (skill, specialty, salary) build research points; a Chief Scientist (salary ×1.5) sets focus, API price and training runs (locks those controls).
- Training runs (small → frontier, 5k–200k GPU-weeks): score = size + research since last model + generation bonus, ± luck. Research resets on release.
- Revenue: API market ($25M/week, +30%/yr) shared by score vs four rival labs and price, capped by serving GPUs; enterprise contracts reserve GPUs; licence to your own companies (up to 8% fewer staff hours, 2.5% more sales, lab charges 30% of the gain; eliminated in group totals).
- Rivals may bid to buy the lab (1.3–1.8× value); accepting removes the lab and pays your company.
- Value: revenue run-rate × multiple from leaderboard position (3–12×), at least its assets. Schema 30.

## v0.22.1 — Open bids & balance fixes
- Any number of buyers can bid for any group company (AI lab, restaurants, property, hotels) at once; a new bid tends to top the best open one. Selling removes the company; other bids lapse. Schema 31 (old AI takeover offer migrated).
- Balance fixes from the full-game bot run: see BALANCING.md.

## v0.23.0 — Faster late game
- Footfall grows 2%/yr (cafés and restaurants). AI lab unlocks at $150M, with a smaller API market and contracts so it doesn't run away. Targets: $250M ≈ year 10, $1B ≈ year 13–16 for a sensible player. See BALANCING.md.

## v0.24.0 — Playtest fixes
- **Map.** The city is 5×5 blocks instead of 4×4, so each district has more lots. Pins are drawn at 70% and you can zoom further out. Buildings have windows, doors, roofs and shop awnings. Lots are claimed by street address and remembered, so a listing you lease (or land you build on) stays in the same spot.
- **"Skip to the next week?"** The "don't ask again" box is gone from the popup; the switch lives only in Settings.
- **Leasing with group money.** The top bar shows the whole group's cash, but the coffee company pays leases. When it is short, the lease button moves the gap from the restaurant, hotel, property or AI company (keeping 10% there), or from the credit line, and signs in one tap.
- **Credit line.** The limit is set with a slider when opening and can be raised or lowered later. The 1% arrangement fee is charged only on the added limit.
- **Restaurants.** The manager picks the head chef, replaces one who leaves with someone at least as good (headhunted if the market has nobody), and sets the opening (lunch only when it fills, 5–7 days on how full dinner is). Head chefs now sometimes leave (about 20% a year; famous chefs more often). The CHRO picks chefs only where a restaurant has no manager. The restaurant page has tabs: Overview, Team, Menu & hours, Premises.
- **City menu.** Cafés, restaurants and hotels are counted apart, with each city's profit last week.
- **Boards.** The startup boards list is sorted by the next meeting, soonest first, with weeks to go. The meeting sheet shows the five meters on top. All outcomes of a vote come on one page.
- **C-suite: General Counsel (5th seat).** Answers every lawsuit at once (settles when cheaper than court), improves settlements and odds, and keeps property, liability and D&O insurance in place. With it, lawsuits stay off the CEO desk.
- **CEO desk.** Café problems that someone else fixes stay off the desk: stock-outs and queues with a manager or COO, low morale with a CHRO, a loss-making café with a COO, poaching offers with a CHRO.

## v0.25.0 — Growth officer across the group
- **Approving uses group money.** The growth page and the inbox checked only the coffee company's cash, while most money sat in the subsidiaries. A plan can now be approved when the whole group can cover it: the paying company uses its own cash first, then money moves from the other companies (keeping 10% there), then the credit line (`raiseCash` / `groupSpendable` in `groupCash.ts`).
- **Plans whose site is gone** are removed each week and before approval. The card shows "Someone else took this one" with only Remove.
- **One advisor for the whole group.** Every level now scouts everything: cafés in your cities, a new city (once you run three cafés; the best unit there plus the entry fee), restaurants (with a restaurant group), buildings for sale (with a property company) and hotel sites (with a hotel company). Now and then the advisor also points out a group company you could start. Each kind of plan has its own payback hurdle. Kinds take turns, so the inbox isn't all cafés. Approving does the whole thing in one step: enter city and lease, open the restaurant, buy the building, or buy the land and start building.
- **Advice is usually right, sometimes badly wrong.** Each estimate is the real forecast plus a small error. With a chance that depends on the advisor, it is far off instead, mostly too optimistic. That chance is 30% for a junior, 12% for a senior and 4% for a Chief Growth Officer, and it halves over two years in the job. The error is stable per advisor and plan, so asking again gives the same answer. The page shows the advisor's experience and how often they are badly wrong.

## v0.26.0 — The city in 3D, and every page redrawn
- **City view.** `packages/plan` lays out each of the ten cities (water, streets, districts, plots, three monuments); `packages/city` draws it in 3D with own low-poly models, traffic, and light by day and night. Each city has its own style. A page about a place shows that place live at the top. Without WebGL there is a fallback. Schema 32: every business keeps a lot of its own; older saves are converted.
- **Monuments.** They bring tourists: up to about 30% more people at the foot, less further away, and a little more rent. A property company can buy the long lease of a monument, set the ticket price, restore it and open a café there.
- **Café builder.** Outside and inside styles, six machines, building animation. The default styles cost nothing extra; styles shift which guests come by a few percent.
- **Week report.** A digest per week: result and why, The Daily Roast (was The Morning Ledger), market, a mark for managers and executives, agenda, places per city.
- **Bank.** Rates of six central banks over two years with an outlook. Owning 10%, 25% or 51% of Ashford Bank makes loans 0.3, 0.7 or 1.2 points cheaper.
- **Office teams.** Marketing, HR and finance teams with a number of people and a pay level; marketing brings guests and HR lowers wages in its own city.
- **Head office.** The drawn building is the way in: six floors with rooms instead of twelve tiles. A new game starts with three floors.
- **Light and dark** in all screens, own icons and portraits instead of emoji.
- **Lawsuits.** A business claim is at most 15% of what the company is worth. Before, one trademark letter could bankrupt a healthy young chain (2 of 12 bot games).
- **Balance.** Twelve bot games of five years: mean worth $105M (was $81M), median $103M (was $98M), none bankrupt.
- **Safety net.** A page that breaks shows a way back to the map instead of a white screen. `packages/app/tools/clicks.mjs` opens every page and presses every button.

## v0.26.1 — One amount of money, a simpler bank, clearer signs
- **One purse for the group.** The top bar showed the cash of all companies, while pages only looked at one of them. `groupMoney` is now the amount everywhere, and a purchase takes what is missing from the other companies by itself (`withGroupMoney`). A company below zero is topped up by the others before the credit line steps in. A test fails when a page uses the cash of one company again.
- **Bank.** Three fixed offers a week (1, 3 and 5 years) instead of a term and an amount to choose. Amounts follow the value of the whole group: all of it up to $100K, 15% above, times the rating, less the debt. The credit line needs no opening and has no fee when unused; its limit follows the value of the group, shrinks at most 5% a week, and is used with one slider. Rates abroad and the rating moved one tap further.
- **Balance.** Four bot games of five years (seeds 1, 2, 3, 9): mean worth $135M (v0.26.0: $93M), none bankrupt. Larger offers (25% of the worth) doubled the growth and were dropped.
- **Map signs.** Larger (your places 50 px, institutions 48, offers 40), with a colour for each institution, its name from closer by, and a gold edge on what you own. Institutions also show when far out. Pinching out no longer opens the list of cities.
- **Offices.** In a city without an office of yours you only see floors to rent there; the head office opens in its own city.
- **One way out.** A page has a cross; an arrow only when it leads to another page.

## v0.26.2 — Buttons back on the screen
- **Full height on iPhone.** 0.26.1 stretched the app to `screen.height` with JavaScript; iOS cuts off everything below its own (too short) window, so buttons fell half off the screen. Now the page is `100vh` high in the installed app, which makes iOS enlarge the window itself, and everything `fixed` follows that window. If iOS does not enlarge it, an empty strip stays but every button is visible.
- **Below the haze.** iOS 26 blurs the top 100 points or so of an installed app. `--sat` is 1.4 times the clock bar there, so the top buttons sit under it. Another status bar style would avoid the haze, but needs the icon to be installed again, which can wipe the saved game.
- **Check.** `packages/app/tools/height.mjs` tests all edge buttons in a window that starts too short and then grows.

## v0.26.3 — Your new café stays on the map
- **Filters.** With "To rent & buy" on, a place you had just rented lost its sign, because it was no longer on offer. What is yours now shows with every filter, and the filter goes off when you get a new place.

## v0.26.4 — Plans that fit your money, better cafés, chiefs who run their team, a map you can search
- **Growth advisor.** Judged a plan only by its return, so a group worth $6M was told to buy an office building of $8.4M. Now a plan costs at most what the group has in cash, or with the credit line and a loan at most 35% of its worth (`growthReach`). A plan of more than 1.5 times that is taken back. If nothing fits, the advisor says so and looks again next week.
- **Short of money.** When a loan of this week would cover the rest, the button leads to the bank instead of being dead.
- **Chiefs run their office team.** The CFO keeps the finance team at the right size, the CMO marketing, the CHRO HR: they hire at most two people a week when the group can pay them, let someone go when there is clearly too little work, never pay below the market, and make the team a little better. "Do it myself" takes a team back; changing it by hand does the same. In older saves a larger or better paid team than needed stays yours.
- **Upgrades for cafés you have.** The advisor also looks at up to eight open cafés in one of your cities and proposes a better machine, a finer finish or more seats for the ones (up to four) where it pays: each step is run through the real shop model for half a year, against the same café without it, and has to earn itself back in 78 weeks. A finish or seats take a week with half the guests. The same works can be ordered on the café's own page (`refit.ts`).
- **Seats count.** A room with many guests for each seat gets less pleasant step by step. Before, that stopped at a level nearly every café had reached, so more seats did nothing.
- **Find any building on the map.** The filter button opens a panel with every kind of place: each fixed building of the town (bank, exchange, law, the seats of your companies, the roastery), your cafés, restaurants, hotels and buildings, and what is around (to rent, for sale, land, rivals, sights). A choice flies there; your other places stay as dots.
- **Far out the town, close by your places.** Below zoom 0.8 the map shows the fixed buildings with their names, your places as dots (signs while you have four or fewer) and nothing that is on offer. Fixed buildings are now chosen inside the part of the city a phone shows at once, so all of them are on the screen with "Show the whole city"; a sign climbs higher rather than disappear. Whatever stood on such a lot in an older save moves to another one.
- **The roastery stands on the map**, in the city where you built it, or in your home city as long as you have none. It opens the Supply page.

## v0.26.5 — Plans you can pay from your cash
- **The advisor looks at cash only.** v0.26.4 let a plan cost up to 35% of what the group is worth when the credit line and a loan could cover it. A group worth $49M with $1.7M in cash was still told to buy a building of $8.5M. A plan now costs at most the cash of the group; one that costs more than 1.2 times that is taken back, also ideas for a new company, and at once when a saved game is opened.
- **Fixed buildings stay clear of the top buttons.** On an iPhone with a Dynamic Island those buttons end at about 148 points, so the part of the city that holds the fixed buildings starts lower.
- **Your companies sit with your head office.** The buildings of the restaurant group, properties, hotels, the AI lab, the fund house and law stand in the city of the head office and move along with it. Before, a company stayed on the map of the city where it was founded. On paper it is still registered there, so its taxes do not change.

## v0.26.6 — Builders are paid by the whole group

- **The bug.** Buying a building takes the first 20% from the whole group and moves only what is missing, so the property company often starts with an empty account. After that it had to pay the builders alone, could not, and the works stood still while the group had plenty of cash. Hotels and datacenters had the same fault.
- **Now** the group helps with the weekly bill (`groupCovers`), without touching the credit line. Works only stop when all companies together cannot pay, and then the building, the overview and your desk say so.
- **Hold − or + to keep going.** One tap is still one step; holding repeats it, faster and faster (`ui/Step.tsx`). It works for every − and + in the game: seats, opening hours, prices, budgets, staff. `packages/app/tools/hold.mjs` checks it with simulated touches.

## v0.26.7 — A new app icon

- **A cup with a town growing out of it**, each house higher than the last: from one café to the billion. It is drawn by the game's own 3D engine (`packages/city/tools/icon.mjs`), so it has the same colours, roofs and light as the map.
- The files have new names, because an iPhone may keep an old picture for a name it knows. An icon that is already on a home screen never changes by itself; it has to be added again.
- **A loaded backup is saved at once.** Before, it was only kept after your first action, so closing the app right after loading lost it.
- **The cash overview of the week is about the whole group.** The money for the builders goes through the property company, so the report called it "Shares and startups", as if it was lost on shares. Money between your own companies no longer shows, and what goes into property, hotels and datacenters has its own line: "Buildings you build or buy".

## v0.27.0 — Sue people, a calmer desk, no debt for a buffer

- **You can sue.** Now and then (four to six times a year) someone does you wrong: 34 scenarios with suppliers, rivals, guests, your own people, builders, the press, landlords, the city, the bank and clients of your other companies. Each has two texts, several names, its own amount, odds and length, and only comes up when it fits (`engine/src/data/cases.ts`). The last fourteen do not come back while others still wait their turn. The rules are in `engine/src/cases.ts`; what others want from you stays in `legal.ts`.
- **A real choice.** The card shows the chance, what you get, what it costs in any case and what you pay if you lose. Let it go (sometimes good for your name), send a letter (cheap, quiet, less money), look for proof (two weeks, better odds) or go to court. Suing a guest costs guests in that city from the first day, also when you are right; suing someone who worked for you costs mood; a supplier gets dearer; a rival may sue you back.
- **Half way something happens**: an offer to stop, a witness, a paper that takes sides, a sick judge. So the same scenario does not run the same way twice.
- **Lawyers matter.** A firm or a General Counsel raises the odds and gives advice that also counts the sales you would lose. The choice stays yours, also with a full C-suite; forget it, and they only send a letter.
- **Not a way to get rich.** An amount is at most 12% of what the company is worth. Two years of following the advice bring about $36,000 with one café and $458,000 with 82.
- **Fewer plans from the growth advisor.** The best one brought a plan every week, so every dollar was spent the week it came in. Now one a month (senior every six weeks, junior every eight), counted again from the moment you say yes. Finding nothing good is not a plan: then the search goes on after two weeks.
- **Prime spots leave the desk** and the news once you have twenty cafés and restaurants together. They stay on the map and in the list of places to rent.
- **The CFO no longer borrows to have cash in the account.** With less than four weeks of costs in cash, the CFO drew on the credit line every week. It cost interest and had no use, because the bank covers an account below zero by itself. Worse, the advisor saw the borrowed money as cash and planned with it. It is now a switch, "Borrow to keep it", which is off. Costs that come after the bank's round of the week are covered by the credit line too, so a few dollars short no longer gives a bank warning.

## v0.28.0 — A roastery you can see working

**Newspaper**

- In the week report the newspaper stands right under your result, above "What stood out". Its news moves the shares, so you want to see it before you buy or sell.

**Court cases**
- An offer in a case you started has two real buttons: take it, or say no and go on. Going on used to be plain text that looked like a button.

**Roastery** (`engine/src/roastery.ts`, page Supply)
- The player felt it did little, and that was right: it roasted 400 kg a week for ever, and with bottled cold brew all of it went into bottles, so a chain of 80 cafés got none of its own beans.
- It grows in three ways. Size: 400, 1,000, 2,500, 5,000, 10,000 kg a week. Taste: better coffee in every café that gets your beans, so more guests. Sacks: more buyers and a better price for what is left.
- One function, `roasteryWeek`, works out a week for any set of levels. The real week and every promise on the page come from it, so they always agree. Compared with real games: a bigger drum said +$19,041 a week and gave +$19,257. The guests that come for better taste are an estimate, on the careful side.
- The page says what it brought last week, how much of your money is back, where the beans go, and what each part brings. After an upgrade it shows the week before next to the week now.
- "Best step" is the one that pays for itself soonest, within three years. A step that costs more than it brings says so, and why.
- Selling what is left is no longer a switch: it only sells when that makes money.
- Beans go to cold brew first, then your cafés, then sacks: from the most to the least money per kilo.
- Old saves: the roastery gets the size its cold brew already used, so nobody loses sales.

## v0.28.1 — Land for hotels, land to build on

- Every plot is for one thing: a hotel, or homes, offices and shops. Before, any plot could be both, so the hotel page showed studios and boutiques and had two buy buttons.
- Hotels only list hotel land, Properties only list land to build on, and a plot page shows only what fits. On the map hotel land has a violet pin.
- Every city has about 2 hotel plots (in the three districts with most travellers) and 3 to build on. Old saves get both kinds.

## v0.29.0 — An exchange where things happen

**The newspaper**
- The paper opens with news about other companies. Your own results are already at the top of the week report, and your own share price only gets a small story when it moves 9% or more. Really big news of your own (a sale, a bid, going public) can still lead.
- Each story about a share shows what it did to the price, and the lead story has the price line of that company.

**The exchange** (`engine/src/exchange.ts`, `marketNews.ts`, texts in `data/listed.ts` and `data/marketNews.ts`)
- 63 companies in 15 sectors (was 30 in 10). Companies are sold, go under and come to the exchange, so the list changes over the years but stays about as long.
- About a hundred kinds of company news, each only for companies it fits. Stories that take weeks (a strike, a court case, a medicine test, an open letter of an investor, doubts about the books) say when they end, never how. News about the whole economy, central banks and votes moves sectors or all shares.
- **News is in the price the same week.** No slow climb afterwards that you could ride along with. What a company earns comes back in its results; the rest is what investors think of it (`lift`). Only hype sinks back.
- Takeovers: a rumour, a bid, now and then a second bidder, or a no from the competition office. If it goes ahead you get the price for your shares. Nobody bids for a company you have a quarter of, and Ashford Bank stays because it can be your own bank.
- Measured over 40 games of 8 years: all shares together rise about 8% a year, swing 16% around that, and fall 22% to 37% at the worst moment. One share swings about 40% a year. Buying after good or bad news, or holding through a story, brings a few percent at most either way; cheap shares do slightly better, as in real life.
- The exchange has its own luck and its own numbers for meetings, so it no longer shifts the rest of the game. That is why `nextId` changed in the golden test; cash, visits, staff and rating did not.
- The page has a News tab with the headlines and what is coming, sectors as coloured tiles, and the mood of the market. A company page shows its news and what everyone waits for.

**Selling a company**
- A player sold the property company for $32M and had $9.4M a week later: profit tax, the cash inside the company, and the CFO paying back the credit line, none of which the game said. Now a bid shows the tax, the cash that goes along and what is left. The tax is paid at the sale, also for shares and startups, and the week report lists big sums that moved without being profit.

**Growth advisor**
- One plan a month was too few now that prime spots are gone. It looks every week and brings nothing, one, two or three plans, drawn anew each week, together never more than your cash.

**Renovations**
- The list of properties only said "ready in 8 weeks" for one building, and nothing for the others. Now every building or hotel with works on says so in its own row, with the weeks to go. The card on top tells a renovation from a new building.
- A building that is being renovated no longer asks you to look at the rent because it is partly empty: the builders are the reason.

## v0.30.0 — You spend what you have

- **The balance in the top bar is what you can spend, no more and no less.** A plan of the advisor and a monument counted what was left on the credit line as money, so a group could spend millions it did not have. The lease page added credit in one tap. All of that is gone: `raiseCash` only moves money between your own companies.
- **Nothing is ever borrowed by itself.** An account below zero was covered by the credit line without a word. Now it stays below zero, in red, with the overdraft interest that already existed and ten weeks to solve it. The week report, your desk and the question before the next week say so and lead to the bank. The option to let the CFO borrow is gone too.
- **What you borrow stays.** The CFO used the cash above the buffer to pay back credit and loans, so money drawn for a purchase next week could be gone by then. Paying back early is now a switch, off unless you turn it on.
- **One last check for everything.** `overspent` looks at every decision after it ran: when the group ends below zero because of it, the decision does not happen. Letting people go or closing something is always allowed, because that is how you get out of trouble. Answers to an event you cannot pay are greyed out, but one always stays open.
- A monument asked for 2% on top of the price to keep in hand. It still moves that along when it is there, but no longer refuses you for it.

**Startups**
- A round sells 18 to 28% of a company and offers two packages, together up to 25%. When the second did not fit any more, its button went grey without a word. Now you buy what is left ("Buy the last 14.1%"), and a full round says so.

**Your own shares**
- A listed company could not buy its shares back. Owners now has "Buy shares back" under your share price, reachable from the exchange too. Your company pays, the shares are cancelled, so your part grows; a big order costs more per share, as with any other company. With the last one the company leaves the exchange and the board goes.
- Shares your team holds are not for sale on the exchange and now have their own name in the ring.
- Several companies below zero give one warning with one amount, because it is one group with one balance.

## v0.30.1 — Startup boards without you

- The startup hub has one switch, "Meetings go on without me", for all startups at once. It is also the start setting for startups that come later. The switch per startup stays, for the one where you do want to vote.
- Your seats then follow management, also when a buyer wants the whole company. Open meetings go ahead at the end of the week and not at once, so a tap by mistake decides nothing.
- Meetings that go without you no longer count as waiting: not on the map, not on your desk and not in the hub.

**One balance, also when you start a company**
- Start capital only moved money between two companies of the same group, while everything is paid from one balance. So starting is a name and a button. What you need on your balance (`START_NEED`) stays as a threshold; it is not spent.
- The money card on the pages of restaurants, hotels, property and the AI lab is gone, with "send profit home". Profit still goes up every quarter in the books, without a message. The CFO no longer moves money between companies: `settleGroup` does it for everyone, and before overdraft interest is counted.
- Your people spend by themselves when the whole group can pay and four weeks of costs of all companies stay on the balance (`mayManagersSpend`; two weeks for machines and campaigns of the cafés, as before). They used to look only at the account of their own company.

**On the exchange**
- No private investors any more: whoever wants a part buys shares there. Open offers lapse on the first day. Investors who came in earlier stay, and you can still buy them out.
- The board item "Raise money" no longer invites investors; it is about a bank loan. It could take that loan when you did not answer; without an answer nothing is borrowed now.

## v0.30.2 — Your own beans

- The page Supply showed farms in tonnes a harvest and the roastery in kilos a week, so nobody could see if the farms were enough. A card above the farms now compares both per year: what your farms bring, what is bought, what is left in stock and for how long, and when the next harvest comes (`farmOutlook`).
- `harvestDue` holds the rule for a harvest once; the week itself and the forecast both use it, so the date on the card is the date it happens. The amount is for normal weather.

## v0.30.3 — The big test: a fairer late game

Bots played the whole game, a robot pressed about 4,700 buttons in eight saves, and a set of scripts tried to get free money out of every part of the game. Two things made the late game too easy:

- **Restaurants did not compete with your own restaurants.** You could open ten in one street and each earned as if it were alone. Now your open restaurants in the same district share its guests: one of the same kind counts fully, another kind for half (`ownNearby` in `restaurant.ts`). A second brasserie costs each about a fifth of its profit; with eight others hardly anything is left. The page for a new restaurant shows what it should bring, with your own restaurants counted, and says how many you already have there. The Growth Officer uses the same estimate.
- **The world's AI market grew 30% a year forever.** It still starts that way, but calms down as it gets big, to 12 times the start (`aiMarket`). A game that already has a lab keeps the market it has until the calmer growth catches up (`aiMarketFloor`, save version 36).

- **An AI lab with far too many chips was worth billions.** Its worth was only a number of times its sales. Now it is at most 20 years of profit after tax, or twice its sales (`aiValue`).

Tried and left alone, because it gives no free money: buying and selling buildings, picking shares, going public and buying back, funds, startups, and court cases.

## v0.31.0 — Up to a billion

**Goals**
- The goals stopped at $500k. There are now six chapters, 32 goals, up to $1 billion net worth and a last chapter for after that. A goal you can work on opens the page for it.
- Passing $1M, $10M or $100M net worth gives a card to look back; the billion gets the whole screen and the front page (`tickParty`, `Party.tsx`). Each mark once: `topMark` keeps the highest one.
- An older game counts what it already did at once and without news (`ensureGoals`, week −1). It still gets the party for its billion, because nobody has seen that one.

**Rich list**
- The list was 300 fixed names that never moved. Now 500 people whose fortunes follow slow waves and a little monthly noise from the seed, so nothing has to be saved but your own place. The founders of companies on the exchange are as rich as their shares, so news about a company moves its founder.
- Once a month the paper prints it, mostly about others; about you only when you pass 500, 250, 100, 50, 10 or 1 for the first time.

**Franchise** (`franchise.ts`)
- Partners open cafés under your name in 24 cities you can't enter yourself. So they never take guests from your own cafés, and the map stays yours.
- They pay to start and then a part of their sales. A higher part gives fewer callers and unhappy partners who stop growing or leave; first drawing people with a low fee and raising it later brings no more than an honest fee.
- Trouble needs an answer within four weeks. Without one the partner goes, and your name suffers in every city. A COO can pick partners and solve trouble.

**Supermarkets** (`shelves.ts`)
- One chain in every city, for the kilos the roastery has left after cold brew, your cafés and sacks. They pay less than cafés do, so it only makes sense with a roastery that is bigger than you need yourself. A sixth size, the coffee factory, gives room for all ten.
- Each city likes one kind of coffee best. The page shows per kind what it would bring, worked out with the same function as the week itself (`shelfOffer` uses `roasteryWeek`), so the promise is what comes in.
- Half-empty shelves for six weeks, and the supermarket stops.
- Save version 37.

## v0.31.1 — New purchases also pay from the one balance

- Starting a franchise, helping a partner and filling a supermarket said "Not enough cash" while the top bar showed millions. The page looked at the money of the whole group, the engine only at the coffee company: the three new decisions were missing in `buyerOf` (`groupCash.ts`).
- So it can't be forgotten again: a new kind of decision does not compile until it stands in `buyerOf` or in the list `Unpaid`.
- The board looked at the coffee company alone too. "Cash lasts N weeks", a dividend, paying down debt and buying a rival now look at the balance and the weekly costs of the whole group. The same for a COO who helps partners, and for giving back a monument with a loan.
- The button robot (`clicks.mjs`) now reports a button you can press that then says there is no money.

## v0.32.0 — Coffee farms are a choice again

**Farms** (`farms.ts`, out of `supply.ts`)
- All green beans lay on one heap, so the cheapest kilo (Vietnam) filled every cup, also a single origin one, and you could buy the same farm without end. It paid itself back in a year.
- Nine countries now each grow one kind: blend, specialty or single origin. Cold brew and House blend need blend beans, sacks and Fine roast specialty, a café the beans you chose for it (`use` in `roasteryWeek`). Beans of your own only help their own kind.
- Green beans stay good for nine months and a country harvests once a year. So one country never fills a whole year; two that harvest in different months do. The page shows this as twelve months that are yours or bought (`farmYear`).
- Farms come from a list of about five that changes, each with its own size, price and one good or bad side. A bigger roastery gets offered bigger farms.
- The weather belongs to a country and a year, not to a farm: a dry year hits all your farms there. You see it twelve weeks before the harvest. Frost in Brazil makes coffee dear everywhere, but only farms in Brazil lose their harvest.
- Every offer says what it brings a year next to what you have (`farmPromise`, from the same year as the page). What you can't roast is sold at the farm for half the price.
- Older games: beans in stock are divided over the kinds you roast now, and farms from before can be sold for what they cost for half a year. Save version 38.

**Selling is always yours to decide**
- "Meetings go on without me" also let management answer when someone wanted to buy a whole startup. That vote now always comes to you (`waitsForYou`); after two weeks without an answer the board decides.
- A bid for one of your own companies was only in the paper and on the page of that company. It now lies on your desk too.
- Your hotels, properties, restaurants and AI lab each have a switch "Sell this company" on their own page, off by default (`onSale`, `SaleCard`). Nobody makes an offer while it is off, and switching it off takes open offers off the table. Selling the company switches it off too.
- You go to the buyers, so offers are around the value: 90 to 112% to start with, at most 125% when buyers outbid each other (a lab 95 to 130%, at most 150%). Buyers want to see a full year of the company and a value of $5M; the switch says so.

**The CFO can take credit when you run short**
- Gone since v0.30.0, back as a switch that is off. It only covers a balance below zero after the bills of the week, says so in the paper, and never pays a purchase. So what you can spend stays the balance.

## v0.32.1 — One button less for the CFO, no tax on your own money

- "Cash to keep" is gone. Since v0.30.0 it only mattered while "Pay debt back early" was on, and to the board for a dividend. The CFO now always leaves four weeks of costs (`safeCash`), the same as your managers do.
- Those four weeks counted only the cafés. Now they count every company, because all of them pay from the one balance. The CFO also pays back from the whole balance, not only from the coffee company's part.
- When a purchase needed money another company of yours had earned, moving it was booked as income of the coffee company and taxed a second time. Like the quarterly dividend, it now goes straight to retained earnings.
- Every amount you earn or pay is now shown per week: a building or hotel you draw, land, buildings for sale, sights, farms, the fund fee, the rent of a new café. The game is played in weeks, so a year or a month said nothing next to your weekly profit. The engine still works out a whole year (`weekly()` divides it for the page). Interest stays a rate a year, yield a part of the price.

## v0.32.2 — A growth advisor who counts your own places, and one clean-up

- **What was wrong.** Since restaurants of one owner share the guests of a district, the advisor counted that for the new restaurant only. They forgot what your existing ones lose by it, did not see places still being built, and did not look at plans still on the table. Several bistros in one street could follow each other that way.
- **Now** a plan is judged on what the whole group earns by it: own profit minus what your places there lose (`restaurantEstimate().takes`, as `cannibal` for cafés). Places being built count as open. One plan at a time for a district. An advisor may still misjudge a street, but never on this point. A plan goes back when you opened enough there yourself in the meantime. The page of a new restaurant shows the loss of the others too.
- **One clean-up** (`tidy.ts`, `GameState.tidy`). When a game from before 0.32.2 is opened for the first time (schema 39), the advisor lists the places that had better close: per street the worst one goes first, then the rest is worked out again, until closing brings less than $250 a week. You choose per place. Your answer, or half a year, ends it for good; new games never get it.
- **Closing from this list is free**: the deposit and the book value of the fit-out come back, because the advice was the game's own mistake. Closing a restaurant from its own page still costs both.
- A café that closes leaves `state.shops` altogether (stock written off, its events, effects and job offers gone); there was no way to close one before, and still is none outside this list.

## v0.32.3 — The startup hub calls you

- The red number on the startup hub (map and list of places) now counts startups with a share package you have not taken, next to board meetings that wait for you. One of two packages taken still counts; it goes when you have both, when the round is full or when it closes. It also counts later rounds of startups you hold.
- It calls whether the group has the money now or not (the player's choice): you may still want to borrow or sell something for it.
- In the hub, startups with shares left stand on top and the tab says how many there are.
- On the map no sign may cover the red number of another any more (`badgeOn` in `markers.ts`), and from afar a red number no longer pushes the signs around it away. In Lisbon the Funds sign stood over the number of the hub.

## v0.88.0: a chief who handles the contracts, the right titles, and directors as a luxury

**Contracts of the AI lab** (`aiwork.ts`, `yoursToAnswer`). The chief left rescue work and its renewals on the desk. Now they answer everything without consequences for the rest: sign it, or turn it down when the lab can't do it at all. Exclusive and disputed clients (they cost other customers) and work that does not fit in the idle chips or a quarter of the team (it slows down the next model) stay with the player, on purpose. A first version let the chief refuse those too; the player wants to decide them.

**Titles** (`JOBS` in `sisters.ts`). One title per role, after the sector and the tasks. Use `JOBS` and `aJob` in new texts, never "boss", "manager" or "chair" by hand.

**Pay** (`pay.ts`, `grown` in `sisters.ts`). People who run a part of the group are a luxury, not the first thing to buy after a sector opens. Pay follows the sales of what they run, about twice for ten times the sales, as in the real world. Finding one costs `FIND_WEEKS` (16) of pay. `reviewPay` raises everybody once a year, all in one week and one message, at most 1.5 times, never down; so older games move there slowly. Growth advisors follow the sales of the group and cost 8 weeks to find (`GROWTH_FIND`).

**A growth advisor in steps** (`GROWTH_PACES`, `growthFee` in `growth.ts`). Two choices: how good (Junior, Senior, Chief) and about how many plans a month (1 to 4). Every next plan costs a bit less than the one before. Asking your own advisor for more costs eight weeks of the extra pay, so nobody hires small and raises for free; asking for less is free. A first version with only dearer levels put the Junior out of reach until about week 90, too late for a first help. Older games keep the number that was usual for the level.

**Fix.** The price of a director is now known before the purchase (`priceOf`), so candidates no longer change while you hire one. Before, the money of the group was lent to the company for a moment, which made it look richer.

## v0.87.0: details that hang together, names that fit the city, and twice as many questions

**One price reaches everybody** (`links.ts`). Oil already moved what an airline pays for fuel. Now it also moves the tickets and passengers of all airlines, trains (more people take them when flying is dear), beans, goods in the stores, what factories need, and power for halls, hotels and clubs. Your own power plant keeps power in its city from getting dearer than usual, for all your companies there. The economy moves factories, the AI lab, startups, sponsors and wages; the interest of a country moves what its buildings and hotels fetch.

**You can see it.** The world page shows per company what oil and the economy do this week, the energy page shows what the oil price does to the rest of the group, and the week report says so when oil jumps. Every company writes down what it felt (`feel`), so the page never guesses.

**No choice with one answer that is always best.** We measured every choice that stays: menu, ingredients, airport prices, train tickets, care for oil fields, opening hours, beans, ads. The first five had one best answer. Now a longer menu slows the kitchen, better ingredients only pay where people ask for them, dear airports lose airlines, and dear trains and airports cost seats in parliament. The buttons say what they do to the bill.

**Names.** Everybody you hire or meet has a name that fits the city: 10 cities with their own lists, and nobody comes back while they still work for you.

**Questions.** More of them in every part of the game, and a memory (`notLately`): what never came up goes first, then what was asked longest ago.

| | Before | Now |
|---|---|---|
| Phone calls | 20 | 38 |
| Airline and airports | 10 | 19 |
| Energy | 11 | 19 |
| Factories | 9 | 19 |
| AI contracts | 12 | 20 |
| Chains you took over | 16 | 22 |
| Your own chain | 8 | 15 |
| Big works | 16 | 23 |
| Parliament | 20 | 28 |
| Bad times | 18 | 24 |
| Votes at listed companies | 10 | 18 |
| Votes at startups | 16 | 22 |
| Startup ideas | 24 | 48 |
| Witnesses and questions at a hearing | 6 + 14 | 11 + 18 |
| Trouble at a partner | 4 | 10 |
| Stories in the paper of a rival | 5 | 13 |

`scenarios.test.ts` opens every question, checks that its icon exists and its text fits, and gives every answer with the books right. It found one old mistake: the question about a new competitor could stop the game when a chain had no rival yet.

## v0.86.0: full quarters, features that explain themselves, and a check of every page

**Empty quarters.** Your own places took guests from each other in the whole quarter, so a large group saw every free unit in a quarter as a bad one, and the growth officer never went there.

- Places of your own now take guests from each other by distance on the map (`lots.ts`): next door a lot, at the other end of the quarter hardly anything. A quarter where you have little hears of more free units, land and buildings.
- **Room for more** (Office, Plans): the emptiest quarters of all your cities with a button to ask for a plan, and a switch **Fill them for me**: every week one plan for a quarter. Existing places earn 2 to 6% more by the distance rule; a first café earns the same.

**Popups.** The countdown of a rocket opens by itself every time, with a button to leave it to your people from now on. **Play on** comes at a group worth of $100B (it was after the first year) and stays once you had it: before that every week asks for you. Every part of the game and every feature that appears later explains itself once, in a popup of three points and a button that goes there. *Whoever adds a part or a feature that shows later writes its entry in `tips.ts` (`TIPS`) or `PART_HOW`.*

**Map.** Airline, airport, energy, factories, big works, island, stores and sports each have a colour of their own; five of them were the same blue.

**The books of the group.** The page Finance showed only the coffee company, with the head office in it, while the group earned most of its money elsewhere.

- `yearBooks` adds up all companies, without what they pay each other, and the page shows sales, costs and net per company. Interest, lawyers, politics and the fight for number one are a line of their own, "Head office" (`yearSoFar`, counted from the first week of this version on; until New Year they stay in the coffee line, and the page says so).
- "What you own and owe" and the loans are those of the whole group too. What was earned in the weeks and what one decision brought or cost (a sale, a case, a fight) are two lines, so the page and the statistics no longer seem to disagree.

**Smaller and faster.**

- Cafés, restaurants, hotels and buildings remember 60 weeks (`PLACE_WEEKS`) instead of several years: no page shows more than a year. A very large game takes a third less memory and saves twice as fast.
- What the big works, the crises and the monuments do for a place is worked out once a week per street instead of once per place.

**The others stay in the market.** With hundreds of cafés your share of the coffee in a city was exactly 100%, and all small cafés sold nothing. They now keep a tenth of every quarter between them (`OTHERS_KEEP`).

**Names.** A restaurant without a name of its own is called after its street, "Brasserie Rue Haute", and the next one there gets its number. 553 of them were all called "Local Brasserie"; those are renamed, names you typed stay.

**Every page looked at**, on 402 and 375 points wide, light and dark, with a new, a middle and a very late game (`packages/app/tools/audit.mjs` opens them all, with letters a little wider than on the phone, and lists what overlaps, is cut off or is hard to read). What was wrong and is right now:

- Pages said "W27" or "week 1,204" where a date is what you want.
- Large amounts to the cent, or cut off, on small screens.
- Chains you took over were offered to be rebuilt into your own at a loss. Only what is back within 15 years is offered now.
- Two of the same investor in one fund, medals of your net worth in the wrong order, "You are now in 1 cities", growth of −934% where last year was a loss, "You have no stores yet" for who has some.
- The same insurance claim listed forty times is one line with a count.
- The page for a new route starts at a city where a route is still free.

## v0.85.1: how to challenge the number one again

- After a lost last chapter you could try again after a year, but nothing told you the year was over, and the button sat three screens deep: your face, the rich list, the row about the two of you. Now it comes on the desk after that year (for half a year) and in the calendar, "Play on" stops for it once, and the row on the rich list says how many weeks are left or that you can start. If you are not close enough by then, the page says what is needed instead of showing nothing.
- Rivals from an older game came down far too slowly (0.4% a week), so someone could win the vote and still stand third on the rich list. Whoever is above what a rival can have now comes down up to 5% a week, and what they won from you no longer lifts them over that. Winning the vote also puts everybody who was above you below you: they had put their money on the other side.
- **Whoever leads on a front has its votes.** Before, every front threw its own dice at the end, also where you led: a player who led on four of five and was level on the fifth had an 85% chance, and lost 2–3 after 25 weeks and a lot of money. Now the lead decides, and only a level front is a throw of the dice, where your own words count (75% instead of 50%; one step behind 30%). The page shows how many fronts each of you leads instead of a percentage.
- Because luck no longer helps the other side, they work harder: one team more for each front you lead more than they do (two at most), and more people to the front that counts double after you filled it.
- Who led on most fronts and lost under the old rule gets the votes counted again in the next week, with the costs back.

## v0.85.0: small things, playing on, and a last chapter (a test)

Asked for as a test: the player is at the end of the game, and every week is the same few questions. Nothing here ends a game, and three of the four can be left alone.

- **Small things** (`small.ts`). You choose an amount; whoever runs a part answers its questions up to that amount: your lawyer (cases), the boss of the stores and of each own chain, the airline, the AI lab, energy (also drill deeper, stop, clean up), industry and the big projects. They give the answer they always gave when you said nothing, or the cheapest one if that is too dear. What stays with you: anything dearer, parts without a boss, big cases, somebody who wants your own boss, rivals, governments, crises, bids. With a second switch your growth officer also does one plan a week, but never a new company or a new city. Off until you choose; from a net worth of $25M. The list of what was done is on the desk and in the week report, and its messages are gone from the news of that week.
- **Play on** (`playon.ts`). A second button under "Next week", after the first year. The weeks run until something happens, at most half a year. You choose what may stop them: only the big moments (finals, rivals, a crisis, bids, a vote of your board, court orders, no money, three weeks of loss, the last chapter, the review of the year), or everything that asks you something. What was on the desk when you pressed does not stop you again. Afterwards one page: why it stopped, the result week by week, what was done without you and what the paper wrote. The game is saved every eight weeks and at the end; the screen only draws the new state at the end, which keeps it fast.
- **Giants grow slower** (`exchange.ts`). From $400B of sales a year (rising 3% a year) the growth of a listed company goes towards 2.5%, fully from four times that. It goes slowly, so the share does not crash. **Rivals** were always 1.4 to 4 times as rich as you, whatever you did, which made "number one of the rich list" impossible. They now stay around the richest person who is not a rival.
- **Number one** (`crown.ts`), the last chapter. About six weeks after you are one of the five richest, with $100B or more and at least 30% of the first, the richest person of the world calls. You can say no; they ask again in half a year. Five rounds of five weeks on three or five fronts (the biggest of what you do, and what people say). Each round you spread six teams, at most four in one place; they do too, and you see two of their places. More teams than they have moves a front one step of three, three more two steps, and one front counts double. Extra teams (0.2%, 0.5%, 1.2% of your worth) and looking at a front (0.15%) cost money, which is a use for a full account. Every opponent has a habit that can be learnt. Fronts bring or cost customers every week, up to 3% of what you sell there. Two weeks after the last round the shareholders of every front vote; you can speak to one of them. Winning: they step back and sell, you get shares worth 6% of your own worth, and a crown in the trophy room. Losing: 2.5% of your worth, at most 35% of your cash, and another try after a year.
- Why not a choice card: the complaint was that everything is a question with three answers. Here one plan holds for five weeks and there is no right answer on the card.

## v0.84.1: a copy of the game you can send

- **The file with your game is packed.** After 38 years with hundreds of places it was 30 MB of text, too large to send. Nearly all of it repeats itself, so packed it is a fifth: 6 MB. It stays a .json file with the company and the week readable on top, because phones and chat apps know what to do with that and not with a zip. Plain files from before still load.
- It is packed in one go and not in the background, because a phone only lets a page save a file right after a tap. That takes a second or so on a very large game.

## v0.84.0: oil has its ups and downs, and credit has a dear way out

**Oil**

A player saw oil under the usual $69 for two years: not one week above it. The repair of 0.82 counted the weeks of a cheap spell in a row, and a few better weeks put that counter back to nothing.

- **The price remembers the past year.** After a cheap year many wells are closed, so the price does not only come back, it goes past the usual one. After a dear year it is the other way round. So cheap and dear follow each other, but never on a date you can know. Highs and lows are as large as before.
- **When it was cheap for long the countries that sell it agree to pump less,** and when it was dear for long everybody pumps at once. That is the jump players wait for, and the page with the price says that it may come.
- **News about oil and the price of oil are one thing now.** The exchange had its own news ("Oil shoots up", "Oil countries will pump less") that moved shares but not the price. Now that news comes when the price jumps, and a meeting of the oil countries really moves it.
- **A note on your desk when oil is back at its usual price and your taps are still closed,** with what opening them brings.
- Waiting for a better price pays about as little as before (BALANCING), so the boss still closes only below $40.
- A fixed price for a year, fuel and the worth of a field look at the past year as well.

**Credit**

A player drew credit, moved it into a loan with one tap, called that too easy, and wondered why the loan came from Japan.

- **No new loan while you use credit,** from any bank. "Make it a loan" (0.77) undid what credit is for: it is dear so that you only use it for a bad week, but one tap made it a 10-year loan at a seventh of the interest. Taking a loan first to pay the credit with it does not work either.
- **The bank can take over a part, on its own terms.** With no way out at all, somebody who draws credit and keeps losing money is stuck. So: at most half, only what you used for eight weeks in a row (the least of those weeks counts), once a year, 3 points dearer than a loan you take at once, and refinancing does not take those points away. The other half you pay back yourself.
- **A loan only comes from a bank you chose.** The old button picked the cheapest bank in the world by itself (0.78). What the bank takes over is lent at home, and the button to borrow names the country when it is not your home.
- What the bank pays along with a building, and a mortgage, still work while you use credit: a building stands against them. The board does not ask for a loan in that time. Loans that run stay as they are.

## v0.83.0: one switch for all your oil

The player asked for one button to turn all oil on or off: it had to be done field by field.

- **All on, all off, or the boss decides**, above the list of fields, as soon as two fields pump. Each choice shows what the fields bring in a week at today's price, and what the planes pay extra when they lose their own oil.
- **All off counts for new fields too**: a platform that gets ready waits like the others. Touching one field by hand gives you back the choice per field.
- **The game was too kind about waiting.** It said "close the tap while oil is cheap", but a barrel you keep is not sold next month: it comes up when the rest of the field is empty, years later. Measured, waiting only pays below about $40 a barrel (see BALANCING). Both pages say so now. No amounts were changed.
- **The boss** closes below $40 and opens again from $46, so nobody forgets a closed field for a year. It is a comfort, not a way to earn more.

## v0.82.0: a plan that says why, and a whole quarter at once

The player: building material is scarce, so why would a bigger works lose money? And: why does the growth officer never bring anything in the new quarters?

- **The plan of a factory counted the wrong use of your own.** For building material it only saw hotels and houses being built that very week. AI halls, megaprojects and factories were left out, so a group that takes every ton it makes read "You use now: almost nothing". `ownNeed` now counts everything that asked the factories for a part in the last year. In the player's game the promise went from -$7M to +$8.6M a week; measured over four years with the same building pace it is +$8M.
- **An ordinary week is now really one.** The plan used what the world buys in the middle of a crisis. It now looks at the world without it (`calm`). Sites take all there is until they have enough, so the world gets the rest in waves and pays a little less for it; the plan counts that too.
- **Scarce means that the world takes more, not only that it pays more.** And less when there is plenty. Over the years it evens out.
- **The page shows who takes the extra**: your companies or the world, and what part of the price the world still pays. One sentence says why, and that a price of today does not count because it passes sooner than the builders are done.
- **"Into Mirdif": one plan for a whole new quarter.** A café there brings a few thousand a week, and a plan for a large group has to bring a hundred thousand, so single ones never came. The officer now puts a café, a restaurant and what is for sale there in one plan. At most one café and one restaurant, because two of a kind take each other's guests. It may bring less than other plans (40% of the usual bar), has to pay back in four and a half years like a hotel, and a "not now" keeps the quarter away for a year.
- **While few people go out the officer says so.** The new quarters came in the middle of the empty streets, when a new café or restaurant earns almost nothing anywhere. In ordinary weeks the plans with several cafés or restaurants pick most of theirs there by themselves.
- **Empty shelves.** With twenty supermarket chains the empty streets were almost good news. Now people buy food for three weeks in one afternoon: the supermarkets sell more than ever for a week or two, then there is nearly nothing left, and after that everybody first eats what is at home. It starts somewhere in the crisis, once or twice, and the week is not told in advance. You choose who gets the last packet, or your boss does: first come first served, two each (the most money), or suppliers who drive at night (dearer, but shoppers stay happy). Goods from your own factories still arrive. The page shows the shelf itself.
- **Oil finds its way back to the usual price.** The player: oil has been cheap for very long, is that right? It was half right. The price drifted back to $62 while the game calls $69 usual, and so slowly that cheap could last for years (one week in six was part of a spell of more than a year). Now the pull goes to the usual price and gets stronger the longer it lasts: wells that earn nothing close, and new ones open when it is dear. A shock is still a shock.
- **The world burns less oil in some crises**: the empty streets, the great standstill, the bank crash. In the empty streets oil costs about a fifth less than usual until it is over. Both pages with the price say in one line why it is what it is.
- **A fixed price for a year follows from that.** Buyer and seller know that very cheap and very dear do not last, so the offers lie closer to the usual price.
- Two plans of the same week no longer share a place.
- **What bad times do, on the page of each part of the group.** The player saw full supermarkets in the middle of the empty streets and thought the event had missed them. It had not: people who stay at home buy more food and things for the house (+20% and +15%) and less perfume (-40%), and the weeks before New Year hid the last one. Stores, restaurants, hotels, clubs, buildings and cafés now show it in one card, only while it lasts, and say so when a busy season hides it. No amounts were changed.

## v0.81.0: an airline can fly less in bad times

In a crisis that keeps everybody at home an airline flew every flight with one seat in eight taken. The player only watched the money go. Real airlines park their planes.

- **One choice for the whole airline, not per route:** "All flights" or "Fewer flights", with what both bring next week. Behind "fewer" every route gets the part of its flights that is best for it, between a fifth and all of them (`bestPart`). A fifth always leaves, or you would lose your take-off places.
- **It is not free.** Crew that waits gets half its pay and sulks. The longer planes wait, the more people get used to another airline (`known` drops), and when it is over only a quarter of the planes comes back each week. On the way it looks at what a week on the ground costs afterwards (`LATER`), so in a mild crisis nearly everything keeps flying.
- **Whoever runs the airline decides, unless you do.** Good ones see it sooner. Without anybody it is a question on your desk. The next crisis starts with a clean slate.
- **No new planes while others wait,** neither bought by the boss nor asked for.
- **It ends by itself.** When people come back, so do the flights.
- The card is only there when it makes a difference. In a recession or a bank crash nearly every flight still pays for itself.
- Also: on "All debts" the plus and minus next to an amount of billions stuck out of the card on a narrow phone.

## v0.80.1: an airport shows the week as it was

The player, in the middle of a crisis that keeps everybody at home: my flights lose money, but my airports still earn. Is that logical?

- **It was not true, only shown.** Airports lose the same share of their passengers as airlines, and three of them together went from about +$70M to -$20M a week. But the list on the airline's page showed an ordinary week, without the crisis, in green, while the page behind it showed the real one in red. Now both show what the airport really brought last week (`airportLast`).
- **"Is there room?" now counts who really comes.** In the same crisis it said "Too small" about halls that were 15% full.
- **The reason stands on top** of the airline, the airports and each airport: the name of the crisis and how many passengers are left. One route that loses money is no longer pointed at when nearly all of them do.
- **Plans keep the amounts of an ordinary week.** A runway stands for forty years, a crisis for one. The page says so while a crisis runs.

## v0.80.0: the outer quarters are part of the game

The player: the new quarters look good but are empty, let cafés, restaurants, hotels and buildings come there too.

- **A sixth district per city (`suburb`), not more room in the old ones.** Guests are shared per district. Had the new streets belonged to, say, the residential quarter, every new café there would have fished in the same pond, and ten quarters would have looked full without being worth anything. So each city got a real place with a name (Canarsie, Saint-Denis, Olivais ...), its own passers-by, rents, small rivals and two stores of the big chains.
- **What it is like:** cheap and quiet. About half the rent, few tourists, mostly families and people on their way to work. Hotels live on people with an early flight, in every season. Land is cheap and always big. In return almost everything is earned back a little more slowly than inside the city, so it is a choice and not the new best answer.
- **What is on offer:** four units, a plot for homes, offices or shops, a plot for a hotel, and once you have those companies a building and a hotel; two plots and two buildings when the big brokers call. All of it on top of what there was.
- **Own luck.** Everything outside uses its own random streams, so nothing else in a running game changes. Existing games get the quarter, filled, the first time they are loaded, with one line in the news. A game from before land or hotels were unlocked only hears about guests and places to rent.
- **Places (`Lot.out`).** 72 to 138 per city: a corner shop in every block of houses, and up to four small centres of five blocks (big plots, shopping street, mall, homes) of which the first lies next to the airport. No existing place moved and none disappeared. The outer quarter has two or three hearts of its own (church, mosque or temple, school, market).
- The name on the map, the list of districts and the café styles know the sixth quarter; its streets have names of their own.

## v0.79.0: cities without a seam

The airport, the factories, the energy field and the field for big plans were added around finished cities, and it showed: a strip of loose houses and concrete decks behind the last street. They also stopped under the buttons, and whole quarters far from the monuments had nothing but rows of houses.

- **The street plan of a city goes on past its old edge** (`outskirts.ts`, `edgetown.ts`): first blocks of the city itself, then houses with gardens and works around the fields, then farmland to the horizon. Fields lie in the street plan, as big blocks. Nothing inside the old edge moved: every lot of the game kept its name and its place, only lots that were already off the map are now scenery.
- **An empty field is land, not a deck** (`models/meadow.ts`): crops, an orchard, a pond; dunes and camels in the desert. The deck comes with what you build.
- **The map ends where the buttons end.** The camera knows how many pixels the bars cover (`IsoCamera.pad`) and lets the last bit of land come free from them, at every zoom. `plan.bounds` is all that is drawn, `plan.roam` is what you can reach; the land goes on behind it.
- **Every quarter has a heart** (`hearts.ts`, `quarter.ts`): a church in the style of the city (a mosque in Dubai, a temple with a gate in Osaka), a school with a yard, a market hall, and a clinic, fire station or cinema. New buildings are only scenery. The others stand on lots of the game that keep their id and can still be used; `findLot` takes them last. Not in big parks, not on beaches, not against hills.
- **Offers spread over their district.** `findLot` counts who stands within nine units already. Two offers now stand about 9 to 12 units apart instead of 3 to 4.5 in the big districts. A running game looks once for new spots for everything on offer (`state.spread`); what anybody owns stays where it is.
- Names of quarters only stand on land, and the same name never shows twice on one phone screen.
- The map draws 9 to 15% more triangles and a city opens at most a quarter of a second later (measured on four cities).
- **The coffee award says which café it is about**, and the button no longer names a price before inflation: it said $600 and took $651.

## v0.78.0: a bank in every country

- **A loan has the rate of the country where you borrow.** All loans followed the country where the game began, whatever you owned and wherever the head office stood. Now the bank of the city on the map lends at the rate of its own central bank, and the bank page shows all your banks side by side: the rate of a long loan and the most you can borrow. A tap goes there.
- **At home the bank lends against the whole group, elsewhere at most what you own there** (`owned.ts`), minus what you already owe there. Home is the country of the head office. The player asked for this: with only what stands in one country nobody could borrow enough. All banks together still lend no more than before, so a second bank is another price, not more money.
- **What you own where:** hotels, restaurants, property, stores, clubs, factories and megaprojects count in their city; AI halls, airports and power plants too, for what they are worth themselves. Models, planes and oil at sea stand nowhere, so they count at home. Cafés count by their sales. Cash counts at home. The city where a company was founded does not matter: nobody can see or change it, and a lab founded in Brussels made a group with its head office in New York look European.
- **After a move of the head office it takes a year before the new country is home.** Otherwise everybody would move to the country with the lowest rate for a day, borrow, and move back. The office page says so before you move.
- **The credit line follows the home country.** When the bank pays 60% of a building, the rate of the city where you build counts. A mortgage follows the average of the countries where the let buildings stand. Loans that run keep their rate and their country.
- "Make it a loan" takes the cheapest bank that lends the whole amount, and names it. (Gone since 0.84.0.)
- With one country nothing changes: same amounts, same rates, no list of banks.
- **The exchange looks at the whole group** (`groupProfit`). Every quarter it compared the profit of the company of the cafés and the head office with what it expected. In a group with many companies that one only pays the bills, so every quarter was a disaster and the share stood about a third too low, for good. The bank had the same mistake until 0.77. A running game starts with a clean slate and moves up 10% of the way a week.
- **Net worth says why it differs from the bank.** Your part counts at the price of the share, the bank looks at what the companies are worth. When they are more than 8% apart, the page names both.
- **The game says so when the phone does not save.** A save that failed was silent, so somebody could play on for hours and lose it all. It now counts as saved only when the phone has really kept it, tries three times, and then shows a warning with a button to save a copy.

- **Oil and the fuel of planes speak the same language.** The price was always the same, but the energy page called $71 a barrel usual and the airline $62, so cheap oil looked 28% cheap on one page and 18% on the other. Usual is now $69 on both, the price in the middle: half of all weeks are cheaper, half are dearer. The airline shows dollars a barrel and the same chart. Plans for new planes count with that price too, so they are a little stricter.
- **The representative buys the last small part of a round as well.** They left everything under $25,000, and that stayed in the hub for four weeks with a notice, so somebody with billions had to buy it by hand.
- **On the map all fixed buildings have a name, or none** (`NAMES` in `markers.ts`). A name stood wherever there happened to be room, so a few signs had one among many without. A beginner with a few buildings still sees names; in a full town there are only icons from afar, and names come back close by.
- **Nothing sticks out of its card.** With amounts of nine figures "Who gets it" at the factories pushed the card open. The button robot now looks for this on every page, with letters as wide as those of an iPhone.

## v0.77.0: a loan is for building, credit is for a bad week

- **The bank looks at the whole group** (`bankView.ts`). It lent to the company of the cafés and the head office and judged only that one. In a large group that company just pays the bills, so on paper it lost money: a poor rating, dear loans, and a year after every loan a broken agreement, with 1% extra and later a loan that had to be paid back in half the time. The rating, the agreement, the warnings, the CFO and the board now use the results, the debts and the cash of all companies together. A group with one company notices nothing.
- **Loans run as long as what they pay for:** 2, 5 and 10 years instead of 1, 3 and 5. With five years at most, the payments were higher than what a good hotel brings in, so no loan could carry its own hotel. Loans that run already keep their end date.
- **The rate rises with the length,** 2.3, 2.7 and 3.1 points above the central bank for a company rated B (was 5.5, 4.5 and 3.8, the longest the cheapest). So a short loan costs the least interest in all, a long one the least a week. The bank always keeps at least a quarter of a point.
- **The credit line is for emergencies:** 11 points above the central bank (was 6.5), at most 17.5%, just under what a balance below zero costs. It used to ask interest only at nearly the price of a loan, so it was always the better choice. Now a 10-year loan costs less a week than the interest on the same credit, and it ends. What is used already becomes dearer from the first week; the credit page moves it into a loan with one tap.
- **The amounts did not change:** the bank still lends against the value of the group, times the rating. A group whose rating rises because all companies count can borrow more.
- **Every offer says when it pays for itself:** "if you buy something that is paid back within 7.4 years", the same number a plan of the growth officer shows.
- What the bank pays when you build (60%) and mortgages follow the long loan, one point above and one below it.
- **Your own hours and new baristas count at once.** Both waited for the next week. Who took 40 hours from one café still had none for the other, and a barista you hired did not show in the hours of the team. The card now says how many of the hours are filled, and where your 70 hours go. A barista who did not start yet can leave for free.

## v0.76.1: the pictures of the airline, energy, megaprojects and factories

- On the net worth page these four companies had no colour of their own since they were added: their pictures were white on white and their part of the ring stayed empty. They are sky blue, yellow, plum and olive now, in light and dark; neighbours in the ring stay apart for colour-blind eyes too.
- A test now fails when a part of the wealth has no colour in one of the two themes.
- **Coffee no longer carries the costs of the head office.** In the list of companies the row of the cafés showed the result of the whole main company, so interest, insurance, lawyers and people in politics looked like a loss of the cafés. The cafés show what the cafés earned; the head office has a row of its own, as in the week report.

## v0.76.0: Pro, and an app page that says why

- **The app page shows the past year.** A line with the sales per week. The weeks in which the app was free for everybody (an answer to a lab that gives its app away) are shaded, and while it lasts a line says how many weeks are left and what it costs. Before, sales just fell by 30% and nothing on the page said why. The question itself now names the price in money too.
- **Pro is where a better model pays for the app itself.** From score 160 the app can have a dearer plan, $99 or $199 a month, for $50M once. More people take it the better the model is. Until now a better model mostly brought customers, and an app that nearly everybody had could not grow.
- **It is no free money.** One person with Pro asks as much of the chips as 40 others ($199: 100 others). When all chips are busy, customers go without, and the page says what that costs. They also want the best model: at $99 nobody is left when the best rival is 7.5 points ahead, at $199 already when it is 2 points ahead, and all of them only come with a lead of 5 ($99) or 8 ($199) points. They come slowly and leave twice as fast; the news says so once per half year.
- **The page adds up:** sales, minus the shops and the chips, minus what customers miss, is what is left. Below score 160 it is one line with the score it needs.
- **People with Pro keep paying in the weeks the app is free.** Free is for the ordinary app.
- An app without Pro plays exactly as before, and so does a running game until the player starts it (`aipro.ts`).

## v0.75.0: for somebody who never played it

- **Parts of the game appear one after the other.** A new game shows cafés, a bank and your office. The exchange comes at a worth of $500K, restaurants at $1M, the hub at $2M, property at $5M, and so on up to the big projects at $10B; the roastery with three cafés, the law firm with the first case (`unlock.ts`). At most one new part a week, with a popup that says what it is and what you need to begin. What appeared stays, also when you get poorer. What you own or start yourself is there at once.
- **It is about what you see, not about the rules.** The amounts for starting a company did not change, and a game with and without this has the same money to the cent. A running game has no list of parts (`parts` is empty) and shows everything as before.
- **What waits with it.** Signs on the map, kinds in the list next to the map, land in the list of cities, news about startups and the rich list. The newspaper comes with the exchange; until then the coffee news stands in the week report. The head office grows from three floors to seven with your first three cafés.
- **Rosa walks along on the map.** One step at a time: rent, hire, play a week, look inside, get known, save for a second café. The step follows from the game itself (`guideStep`), so whoever goes ahead alone just skips. Long steps shrink to a chip after their first week. She also says a few words where a beginner chooses: the list of places, the lease, the café, the first week reports.
- **What cannot wait goes first** (`alarm`): a letter from a lawyer, money that runs out, a café without stock or with too few people. She tells you to borrow in time; she never does it for you.
- **How to play** is one page: from the title, the settings and the list next to the map. It also shows what still comes and how far you are.
- **New game asks first** when there is a saved game, because there is only one per phone, and offers to save a copy.
- **A young café is not blamed for its rent and wages** in the first eight weeks: every café has too much of both then. Its page said "fewer hours" right after Rosa had told you to hire.
- **One guest with a broken chair cannot end a young company.** Claims by a person now stay under 5% of what the company is worth, as claims by companies stayed under 15% already. Before, one café could get a letter for $96K. Above a worth of about four million nothing changes.
- **Opens in 2 weeks** says the same on the map, on the page and in the lease; the page used to say 3.
- **Hard cities say so.** New game marks the easy ones as good for a first game, and points to Lisbon from London, Los Angeles and New York.

## v0.74.0: a comfort airline asks comfort prices

- **It already asked more, but nobody could see it.** Comfort tickets were 36% dearer than usual, and the page of a route only said "10% above the usual price", meaning usual for comfort. The boss often went under that price to fill the seats. Now the page of a route says what other airlines ask and how much more or less you ask, and the page of the company shows your average ticket next to theirs.
- **Comfort is really dear now: 60% above the others.** Fewer seats (72% instead of 80%), nearly twice as much for food and care, a somewhat dearer crew. People who fly for comfort look less at the price (`feel`), so the boss asks more on top, and never less than 1.28 times what others ask, also when nobody knows the airline yet.
- **You have to earn it.** Your name counts more for a comfort airline (`trust`). With a good name it brings more than before; with an unknown name an ordinary airline earns more.
- **Changing moves every ticket at once.** The boss sets all prices again on the same day. A price you set yourself is a part above or under the usual one, so it moves along.
- **What the others would bring.** Each of the three kinds shows its ticket price and the profit a week against now, once people know you for it (`styleAhead`). A name changes slowly, about two years.

## v0.73.0: what the clubs really earn

- **A club without its prize money looked like a loss.** The page of the clubs and that of one club showed sales minus costs "over a whole year", but left the prize money out, while its bonuses for the players and the wages it allows were in the costs. In a group with eighteen clubs the page said −$3.8M a week; the clubs really made +$7.8M. Now all pages show the real result of the past year with prize money (`clubBooks`, `clubResult`); in the first year with you it is what to expect.
- **Week report.** The line of the clubs says what they usually bring, because tickets come in the season and prizes at the end of it: most single weeks are a loss.
- **Where $100 goes.** One bar for all clubs: players, staff, stadiums, and what is left. The warning about a club that costs money now gives the biggest reason (the players' part, or your own name on the shirts).
- **One aim for all clubs.** Auto, Careful, Normal or Big for every club where the chair runs the team (`setSports.budget`), with what it does to the profit and to the number of clubs that usually end first. Before, that was a visit to every club. "All in" stays a choice per club.
- **The forecast per aim** was too dark for a club with a good academy: it sells talents for more than it pays for new players. Now that depends on the academy.

## v0.72.0: all full routes in one go

- **Why it stayed silent.** The airline page said "this route is full" for one route at a time, and not at all once the boss was allowed to buy planes. But what the boss may spend is a part of the profit, and a large plane costs far more than that. So the full routes of a big airline were nobody's job.
- **One list, one button.** The Routes tab now looks at every route at once (`airPlan`): how many planes more, what they cost, what they bring and how soon they are paid back. The ones that pay well and fit in the money are ticked beforehand. One button orders them all, or nothing when it doesn't fit (`addPlanes`). Two routes from the same airport share the room there, so everything on the list can really be done together.
- **Full is not the same as worth it.** The first plane takes the best passengers, the next one the rest. So the page also says how many full routes should stay as they are, how many wait for planes that are being built, and where the airport has no room left.
- **With fuel at its usual price.** A new plane comes after months and flies for 25 years, so the price of fuel in this week says little. The page says what it would bring today as well. The boss counts the same way.
- **Your own ticket prices.** Who sets a price keeps it, also when the world changes. The page shows which ones are far off, and puts them right for free with one button (`bestTickets`).
- **The boss asks.** Now and then (every 9 to 18 weeks) the boss puts the full routes on your desk, only when they pay and the group can afford them.
- **A size you can't choose is not shown.** The page of a new factory showed all three sizes, two of them grey. That looked like locked buttons, while a factory simply starts small and grows. Now you see what you are going to build, and later what stands there with the one next step beside it.
- **No factory on a lonely island.** In Los Angeles and Osaka the field for a factory found no room on land and got an island in the sea, without any way to reach it. In Los Angeles it now lies on the coast, with a road from the motorway to the gate. Osaka is a city of islands in a bay, so there a road and a bridge come from the island of the airport. Whoever has a factory there already keeps it, it only stands somewhere better. A test walks from every field to the city, over land and bridges.

## v0.71.0: factories of your own

- **Why.** One more company that only brings money would be boring: a large group has enough of it. So the factories make exactly what the other companies buy elsewhere now: building material, goods for stores, chips and planes. That makes a group of loose companies one machine, with everything that can go wrong with a machine.
- **What it gives.** Your companies pay a third less for the part your factories can make, and it is ready up to 30% sooner. Every page where you build or order says so before you press the button (`ownDeal`): hotels, houses, AI halls, big projects, planes and new factories. What a factory cannot make in that time is not promised, so one steel works does not build a spaceport.
- **What it costs.** They count on it. When a factory stands still and its store room is empty, the building sites wait, planes land later and shelves stay empty (`waitsFor`, `shelfShort`). A store room holds weeks of work, so a short stop hurts nobody and a long strike hurts everybody.
- **Nine questions.** A strike with a drum and soup, a grain of dust in the clean room, a mine under water, robots, an idea on a lunch box. Doing nothing is allowed and is often the expensive answer.
- **The rest goes to the world, or to nobody you like.** The price of each product swings, and the world pays less for more than it needs. Rivals may buy only if you say so: they pay well and get stronger with it. Those who may not have to wait at somebody else's door, and that slows them down.
- **Big orders with a last day.** They pay better than the world, but come before your own companies. Too late means a quarter back. The page says whether you can make it.
- **One factory in every city, three sizes.** Each city is good at something: chips in Osaka, planes in Paris, steel in Sydney. So it is worth looking at more than one city, and nobody covers the world with the same factory.
- **On the map.** A field outside every city, apart from the airport and the power. Each size adds a part that you see: ovens, then a furnace, then a long glowing hall; two rows of docks, then a store room as high as a church. No smoke when it stands still.
- **Not a trick for money.** A buyer pays at most 5% more than what is still in the books. It was 15%, and then building and selling at once was better than running it.
- **Every final, not only the ones with an oval ball.** The final you play yourself came only when one match decides it, so never in basketball and baseball, and at most once in eight weeks, while most seasons end in the same month. Now every final of every club of yours stands ready. Are there more on one night, then you choose where to go, and after it you may go to the next one.
- **A series has its own nights.** In a final of seven matches you are there from the first match in which somebody can win the cup. Loses the one who is ahead, then you can go straight on to the next match. That match is chosen before anybody knows how it ends, otherwise watching would change your chances.
- **Nobody has to watch.** Who puts it away gets the result as always, with the same chance, and now the report also tells about a final that was lost without you.
- **Finding oil has to feel like winning.** A field in deep water cost $19 a barrel to build on and only made money above $69, while real ones off the same coast cost about $15 and make money from $25 to $35. So after a gamble of one in three came a second one. Building and pumping are cheaper now, about a quarter: a find earns some 25 to 30% a year at $70, and nothing when oil stays below $45. The rights to drill are priced by what a find is worth, so they went up with it, and most holes are still dry.
- **A platform you can't pay alone.** Half of a find can go to a partner, who also pays half of the platform. And the page says what you make in the end and after how many years you have your money back, instead of only what comes out of the ground.

## v0.70.1: the chips you have are the chips you see

- **One way of counting.** The lab counts everything in chips of the first kind, because a hall with new chips does several times the work of an old one. The pages showed that number: a million real chips looked like 4.8 million, next to a list of datacenters that added up to one million. Now every page, contract and warning shows chips that really stand there (`chipCount`). Contracts simply need fewer of them once you have better ones, which is what a player expects. Inside the engine nothing changed.
- **The app takes what it needs.** The number of chips for the app was a limit, but read like a reservation: 2.1 million set aside, 370 thousand used, and the rest went to training and rent. Now there is one switch, "As many chips as it needs", and only whoever turns it off sets a limit. It never takes chips from customers who pay. Older saves with far more set aside than used get the switch.
- **Why people leave.** The page of the app says so when it shrinks: a rival who is nearly as good, or a crisis. During an AI bubble the lab says on top how many customers still buy.
- **Too many chips.** When more than half of them only bring rent, the page says how many you need and that building more makes no sense yet.

## v0.70.0: the land outside the city, and what you still have to pay

- **The map scrolls all the way out.** Since 0.65.0 a finger stopped too early on the side of the airport: the drag was held around the middle of the coordinates, not around the middle of the map, which is no longer the same with land outside the city. The camera now has one rule for what is inside (`inside`), and every field outside the city comes completely free from the bars at the top and bottom. A finger robot swipes to every field in all ten cities and taps its ground (`touch.mjs --only fields`).
- **A small town around the airport and the fields.** A grid of streets, small houses in the style of the city, and some works: a factory, a warehouse with trucks, a tank park, silos. It is scenery: nobody can buy it, and nothing in the game counts it (`Lot.edge`). Osaka gets new land in the bay for it.
- **A field is a button.** A tap anywhere on the ground of the airport, the energy field, the big plans or your airline opens its page, not only a tap on the pin.
- **What you still have to pay.** A big order takes a fifth at once and the rest week by week, also after it is ready. One order is easy to follow, seven at the same time are not. Your money and All debts now show one card: what comes in, what the builders take, what your balance does, and when it would be empty (`billsAhead`). The desk warns when that is within half a year. In the money of a week this payment has its own line; it was hidden in "Smaller things".
- **The bank takes over all at once.** Who owns enough of a bank had to visit every site. Now there is one button for all of them, with what it saves now and what it costs later. Still only when you press it: nothing is borrowed by itself.
- **A warning before you order.** The page of every building says when your balance would be empty if you order this on top of the rest, and whether the bank would solve it. New chips in old halls say how many customers can't be served while the halls stand still, and ask once more.
- **Left alone on purpose:** the prices, the weeks and the standing still of the halls. It was not too expensive, it was not told.

## v0.69.0: bad times

- **Why crises.** Money only ever went up. Now something happens to everybody now and then: a great standstill, an oil shock, a bank crash, an AI bubble or empty streets. The first one comes within a year of being worth a billion, after that every two to four years. Never the same one twice in a row, and a bubble only for whoever has a lab.
- **You see the weather.** A sun, a cloud or a warning on the edge of the map. The page behind it has five dials, and each of them says what it would do to your companies tomorrow, one by one. One storm in three blows over.
- **It has to hurt on the first day.** In the first version sales fell a little and nobody noticed. Now customers who go under leave bills behind, and in a bank crash 60% of the money you don't need this month is locked away. It comes back to the cent. Whoever spread it over eleven banks loses sight of much less.
- **Not every company feels the same.** Hotels and restaurants empty while supermarkets sell more. An oil shock is good for an energy company and bad for an airline. That makes a mixed group worth something.
- **Three ways through it.** Keep everybody, save money, or take the place of others who give up. The first is free, the second brings cash now and costs customers for a year, the third is the other way round. You can change your mind after eight weeks.
- **Bad times are when you buy.** Buildings, hotels, store chains, clubs and shares are up to 40% cheaper, and brokers call more often. Your own are worth less too for as long as it lasts. After it, prices go back to exactly where they would have been.
- **Eighteen questions.** A hotel full of nurses, a bank director who calls at ten past seven, a robot nobody needs. Three answers each, and saying nothing is the cautious one.
- **Long plans look past it.** Forecasts for buildings and hotels, wage caps of clubs and what a boss closes or builds are all counted in normal times. Otherwise a bad year would close half of the chains.
- **Small companies are left alone.** They have troubles of their own. A giant feels a quarter more than a medium group, because it has more to lose.

## v0.68.0: too big for three parliaments

- **Why governments.** Above twenty billion nothing pushed back any more. Now Europe, America and Asia-Pacific each have a parliament of sixty seats, and every seat is for you, against you or doesn't know. How rich you are and how much of a market you own costs seats. Jobs, coffee, favours and a good name win them.
- **You see it coming.** The page shows the seats as they are, where they go when nothing changes, and why. An investigation only starts when far more seats are against you than for you, and never within eight weeks of the warning.
- **An investigation is a story, not a bill.** A letter with three ways to answer (open every door, forty lawyers, a deal), then something that comes up, then a hearing, and then the vote. Half a year in all.
- **At the hearing you look at who asks.** Three members, one question each, three answers. One loves numbers, another can't stand them, a third laughs at every joke. The doubters listen, and the page says what would happen if they voted today.
- **The vote is counted on the screen.** The doubters stand up one after the other. More than half against you is a fine, a lot more is a tax for giants for two years, and three quarters means that a part of a company has to go. You choose which part, or they do when you wait too long.
- **A fine is never a wall.** Pay it today with 10% off, pay in 52 weeks, or go to a judge who may make it smaller, or dearer. What you can't pay waits and grows a little. Nothing is borrowed.
- **Influence is bought openly or earned.** Your own people in a capital cost money every week and win seats slowly. Capitals also ask you for things: a bridge, a school, a statue, a job for a nephew. Whoever helps can ask something back: a year of trouble for a rival, a tax deal, a contract, a thicker cable, or an end to an investigation. Every favour can end up in a newspaper.
- **A deal is the easy way out, and it gets dearer every time.** In the first version always making a deal was the cheapest plan of all.
- **Popups wait for each other.** A challenge of a rival and a letter from a parliament could lie on top of each other. The second one now shows after the first is gone.

## v0.67.0: three things no company builds in a normal life

- **Why megaprojects.** A group that earns half a billion a week could buy everything and never had to choose. A railway, an island and a spaceport cost 21 to 45 billion each, take one to three years and are paid week by week. Two at the same time is more than most groups earn, and that is the point.
- **Every part opens and earns by itself.** You pay a tenth on the first day and the rest while they build. A railway is four stretches, and every city that joins makes the others worth more. An island starts with sand. A spaceport ends with a rocket as tall as a cathedral. You can stop after any part.
- **Nobody knows the real price.** Three builders: cheap, solid and best. Halfway they count again, and then you know. The cheapest is dearer in the end more often than not, and calls more often with bones, frogs and strikes. The page shows a bad day next to the promise.
- **No money, no work.** When the group can't pay the builders and a week of its other bills, they go home and come back later. Nothing is borrowed. The page says how many weeks your cash lasts at this speed.
- **You press the button.** Every rocket waits for you with its weather, its forty screens and its chance. Launch, wait, or pay to look for the fault. The first ones and the ones people talk about come as a popup, the others wait on the page, and your people can take over.
- **They change the rest of the game.** Trains take a third of the passengers of planes between the same two cities, and bring guests to every place along the line. An island and a spaceport bring visitors to their city.
- **You see them grow on the map.** A station with a glass roof outside every city on the line, launch pads with a rocket that steams when it is ready, and an island that starts as a hill of sand in the sea and ends with a tower. In your own city there are sticks and strings until you decide.
- **The growth officer stays away from this.** It needs choices about place, use and builder. There is one hint when the company is worth ten billion.

## v0.66.0: an energy company

- **Drilling is a bet with three layers.** You buy the right to a place, may study it first, and drill. After every dry layer the choice comes back: deeper costs more, the chance is known, and the mud gives a hint that is right more often than not. More than half of the places are dry all the way down. A partner pays half and gets half.
- **The moment you find out is a scene.** The pipe goes down through the ground, and then there is oil or there is stone. The page of a place shows the same picture: how deep you are, what is left in the field, and what stands on it.
- **Oil has a price that lives.** It drifts, jumps with wars and storms, and comes back slowly. The same price is what planes pay for fuel. A place that pays at $75 a barrel does not pay at $50, and the page says "not at this price" instead of calling it a bad place. A buyer agrees on a price for a year.
- **Oil costs you your good name.** Cafés, restaurants and your own stores lose up to 7% of their guests when people hate the company, and win up to 4% when they love it. Ice is worst, wind and sun make up for it, and leaks are remembered for years.
- **Wind, sun and atoms per city.** Lisbon and Dubai have sun, London and Brussels have wind. A nuclear plant earns well for 45 years, but the city has to vote yes, and it is never ready in time.
- **Your own power makes room for AI chips.** The grid of a city carries only so many chips. A plant next to that city adds room, and its power costs the lab a third less. That was the reason to build this: the grid of the cheapest city was full, and the only answer was another city.
- **You see what you build.** Every city has a field along the motorway with rows of panels, windmills that turn and cooling towers, and a building site while the work goes on. A field in a city without your plants only has pylons.
- **A boss, like the other companies.** They keep leaks down, answer when you don't, and with one switch build wind and sun from what the company earns. Oil stays with the player: that is the game.

## v0.65.0: an airline, and airports outside the city

- **Why an airline.** A rich player could buy everything at once, and nothing was scarce any more. Planes cost a fortune, margins are thin, the factory makes three a week, and places to take off come free only now and then. An airport can't be bought at all until its city wants to sell.
- **You draw routes, people decide.** A route is two cities, a kind of plane, how many and a price. Who flies follows from how many people travel between the two, the distance, your price, your name and the others who fly there. Cheap seats do best on short flights, comfort on long ones.
- **Four things go wrong.** Fuel drifts and jumps, and at twice the usual price there is nothing left; a price for a year can be agreed, a little dearer. A crew that is paid badly goes on strike. A new route starts half empty. An airline from one of the two cities can throw with prices.
- **A boss like the other companies have.** They set the prices, answer questions you leave, and with one switch put what the airline earns into more planes on full routes. New routes stay with the player: that is the game.
- **An airport is a bidding war.** The city says it weeks ahead, experts give a range, and three others bid with a limit nobody knows. The winner pays 1% costs. Your own planes land cheaper there and find places more easily, and visitors fill your cafés, hotels and sights.
- **Airports lie outside the city.** They stood between the houses first. Now there are fields, a motorway and an airport beyond the last street, on an island in the bay in Osaka, and the map goes on that far. No house or shop of a running game moves: only houses beyond the old edge made room.
- **No two are the same.** Every city has a layout, a roof and a tower of its own. New York, London, Paris, Los Angeles and Dubai start with three or four halls and two or three runways and cost 17 to 25 billion. Lisbon and Brussels have one of each and cost three to five billion. The passengers of the big ones bring more too.
- **What you build is what you see.** A hall, a runway, a new tower, your own shops and a train each have a place on the field, and a building site while the work goes on. What is too small counts most: a second hall is wasted while the runway is full, and the page says so.
- **The roastery explains itself.** When the own special beans run out it says so, and what that costs a week. There is a third size of roastery, for groups that sell to more supermarkets than it can roast for.

## v0.64.0: the money of real sport, and bids for chiefs in proportion

- **Every competition has money of its own**, after real figures of 2024 and 2025: how much a normal club takes in, which part of that is tickets, television, sponsors and shirts, and how much richer a giant is than a small club. In England half comes from television, in Japan and the Gulf from sponsors, and in Portugal and Spain a few clubs have most of it. A ticket costs what follows from that, so stadiums stay the size they were.
- **Prizes are the same for a big and a small club.** In a table every place pays; in competitions with play-offs only who gets there. The national cup is about the honour. The cups between countries pay in fixed amounts: for taking part, for every win in the group and for every round, and more for a country with a big television market. In Portugal the Champions Cup pays fourteen times what the title does, just for taking part.
- **The players get 35% of all prize money**, as they do in real life. Without that every club in the Champions Cup was a money machine.
- **What a buyer pays.** Half of the prize money counts in what a club is worth, and who sells a club that can play in Europe asks at least seven and a half years of what it can earn. Who is in the chair no longer changes the value: a buyer brings somebody of their own.
- **Teams stay as strong as they were.** Wages, and what players cost, move along with what a club takes in. A club that is above the limit after the change gets 26 weeks without a fine.
- **Saving on wages goes slowly.** The chair only swaps for somebody at most five points weaker, and stops for the month when the team would lose more than one point.
- **A bid for a chief goes by who they are.** It went by what the whole group is worth, so a very rich player paid hundreds of millions for the chair of a small club. Now it is at least a year's pay, and more for who runs more: four times as big a company costs twice as much. The best of the largest group cost 60 to 100 million. Rivals only come for somebody who matters. A bid that was already running is brought back to this.

## v0.63.1: a chair who gets under the wage limit

- **What was wrong.** A chair who runs the team only sold players when there were some to spare, and never one bought in the past year. A small squad full of stars therefore stayed above the limit for good, with a fine every week, whoever was chair.
- **Swapping.** The chair can now let somebody on a high wage make place for a cheaper player on the same line, up to three a month, with the least harm to the team for the money. The squad does not get smaller. Players you want to keep stay out of it.
- **A little below.** Once above the limit the chair goes on until there is some room, and a new player never brings the club far above it again. "All in" still goes above it: that is what it is for.
- **Prize money in sight.** The Matches tab shows what the first three places and the cups pay, and what came in over the past year. It was paid all along, but only the news said so.

## v0.63.0: what the AI does for the group

- **Money for research outside the lab stays on.** It was paid before the sales of the week came in, and with too little on the balance the choice was thrown away. Whoever spent their money before "Next week" had to switch it on again every week. Now the sales of the week pay for it. When there really is nothing, it waits a week, says so once, and goes on by itself.
- **Every five points of score the AI learns one thing for the group, and you choose what.** The last new thing a model could do came at 159, so a better one brought nothing new. Now there are 18 things with five levels each: the cafés, the hotels, the stores, the clubs, the power bill, the builders, the ideas of the lab and more. A better model has more of them to choose from, up to 240. A choice is for good, because a choice you can take back every week is a chore and not a choice. There are 90 levels, and a model of 300 brings 41.
- **Two ideas fell out.** Cheaper buying for the cafés and cheaper pay at the head office brought a big group next to nothing, so nobody would ever choose them. The rest got numbers that fit the size of what they work on.
- **Eight more things AI can do**, from 171 (teach every child) to 264, each with customers of its own. The list shows the last three you can do and the next two; the rest folds out.
- **You choose your face when a game starts**, and no longer in the settings. Who never chose one still can, once.

## v0.62.0 — Finals you play, a stage, a ribbon, your year, and your own face

- **Why:** the moments of 0.61.0 were liked, and the player asked for all five ideas that were left. Each of them is kept for the biggest things only. A popup for every hotel would soon be a popup nobody reads.
- **The final is yours (`bigmatch.ts`).** You see the first half, hear what the bench saw, and say what the team does after the break. Every plan has nights on which it is right: "everybody forward" helps against tired legs and hurts against a team that waits for it. Saying nothing wins as often as before, the right answer adds five to eight points in a hundred. What you saw is what the season writes down. Only for a cup of the continent, one-match play-off finals and national cups that are not decided beforehand, one at a time.
- **A new model on a stage (`stage.ts`), only when it is a real step.** A film is safe and small, a live demo is bigger, questions from the audience are the biggest and the most likely to go wrong. How good the model is decides the odds.
- **A ribbon for your biggest hotel, building, stadium or AI campus.** You, a child from the street, or a star who costs money and sometimes doesn't turn up. At least three quarters of the size of your biggest one, and it has to cost something the group can feel.
- **Your year (`yearbook.ts`)** at New Year: a name for the year, a normal week in it, what your company is made of, what people remember, and one wish out of three for the next year. The wishes are made from where you stand now, so they are never done already. Reaching one gives a little fame and a place in the trophy room.
- **The trophy room (`trophies.ts`)** is a floor in the head office. It also finds the cups, monuments, rivals and milestones from before it existed. A club you sold keeps its own cups.
- **Your own face (`avatar.ts`, `AvatarEditor.tsx`).** Hair, face, beard, clothes and what is behind you, chosen at the start. In this version also in Settings, because running games never had the choice. It is seen wherever you are: the map, the office, the board, a duel, the stage.
- **A rival's challenge opens the week (`Duel.tsx`).** It used to be a line on the desk that was easy to miss. The cross puts it away as a button on the map, and it comes back in the last week you can answer. In a week with another big moment it waits on the map: one is enough. How often rivals come has not changed.
- **A rival who wants one of your people starts a bidding.** Paying the same amount kept them for sure, so it was a bill and not a choice, and a big one. Now it opens lower, you both go up, and the red line stands at 1.3 times the normal price. Who pays more than that gets the person and loses the point, you as well as they. Hotels, clubs and chains that you both bid on follow the same rule: until now only the rival could pay too much. A person who has been with you for long, and a good people officer, make the rival stop a little sooner.
- **The week report counts per company.** The lines were still those of one café (ingredients, spoilage, rent), so a group with seven businesses could not see where its money came from. Now: sales, costs and what is left for every company, a tap for its own lines, and "What changed most" by company. Lawyers, insurance, chiefs and loans for the whole group stand apart as "Head office", because they made the cafés look like a loss. What companies pay each other is taken out once, below the list.
- **Not done on purpose:** a face for who has not chosen one yet stays open for the next version, where the choice goes back to the start of a game.

## v0.61.0 — Six big moments, and lawyers who want their part

- **Why the moments:** winning a cup with a club was the one time the game stopped and gave you something to look at. The player asked for more of that, also outside sports.
- **Six of them (`shows.ts`, `Moment.tsx`):** somebody calls and you answer (20 calls, three answers each), the last word before a verdict, the bell on the exchange, a startup sold for many times your money, somebody you pass on the rich list, and the cover of a magazine that fits how you play.
- **About once in two months, never exactly.** Seven to eleven weeks between two calls, at least fifteen between two of the others, and half a year or more before the same kind comes back. One thing at a time, and never in the first half year. The same call does not come back within 40 weeks, so a small company gets fewer of them instead of the same ones.
- **You see at once what your answer did.** The chances stand on the button. Amounts are counted in weeks of what that company earns, so a call matters as much to one café as to a big group, and none can ruin you.
- **Nothing has to be answered.** The cross puts it away; a button on the map brings it back that same week. After that it goes on without you: the phone gets its quiet answer, the judge rules, the shares are sold as you had planned.
- **The verdict: a sum for sure, or the judge.** The last offer is three quarters of what the case is worth on paper, or anything up to a little more, so neither choice is always right. Cases that the insurance pays have nothing to choose and stay away.
- **The bell delays a listing by one week**, only when your part of it matters. The price moves on the first day before you choose, so waiting is a real risk.
- **Lawyers: a fixed amount that grows with your sales, and a part of every win or settlement** (20% for a firm, 30% for a top firm). They cost $3,500 a week whatever they won, also for a group that sells for hundreds of millions. No lawyers means paying by the hour, dear in court, but all you win is yours.
- **The firm that starts a case finishes it**, for its price and with its odds. Otherwise you would send them away the week before the money comes.
- **Big cases, about one in 30 to 52 weeks** and as often against you as for you, from a group that earns $300K a week. They are about half to one and a half weeks of the whole group. Small claims stayed the same, but they no longer meant anything to a big company.

## v0.60.0 — Labs that fight back, and all your debts on one page

- **Why:** a player with the best AI lab stayed first for good, without doing anything: more than three quarters of the market after four years. The other labs moved up a little by chance, and that was all.
- **Every lab has its own way (`airace.ts`).** One wants the best model, one is good and cheap, one hunts big clients, one is on every phone. They bring out models with a name and a date, and the page tells when one is coming. Labs behind you hurry, and the bigger your share the bigger their steps. Labs that are ahead of a young lab take it easy, so a new lab is not harder than before.
- **Now and then one goes after a part of what you sell:** half the price, your clients, your app, or first place. You get four weeks and three answers. Nobody answers for you, and silence is the third answer. Which answer is best depends on how far your model is ahead: with a big lead you can trust your model, with a small one you pay.
- **Only for labs that sell for $5M a week or more** and have 15% of the market. A small lab is not worth a fight.
- **Research outside the lab** is the way to stay in front: a part of your sales for more ideas, so every model is a bigger step. It costs profit first and pays back later.
- **Not done on purpose: other labs that lure away your people.** That needs its own say from the player.
- **One page for everything you owe (`debts.ts`, tab "All debts" of the bank).** Loans on buildings only stood on the page of each building, so nobody could see the total. Now: the total, what it costs a week, how much of that is interest, the same per company, and every loan with a button to pay it off. What the bank or the builders still wait for stands apart as "Comes when it opens", because it is not a debt yet but it will be.
- **What was sold shows the money it brought.** The cash overview took a sold hall at what it once cost, and hid the difference in "Depreciation" and "Other". A move of chips read "Buildings sold +$2.1B" while $0.7B came in. Now the sale has its own line with its own name, and wear and book losses stay out of it (`MoneyNote.worn` and `loss`).

## v0.59.0 — Years you can add, chips you can swap, stadiums that grow

- **A monument says how long you still have it**, "92 years left" instead of a year on the calendar, with one line on how it works: the city stays the owner.
- **In the last ten years the city offers a new term**, as long as the first. It costs the normal price less 2% for every year that is left: who waits keeps the money longer, who says yes early pays less. The café and the restoration stay. It can be paid in parts, like the first term. The desk tells it when the talks open, a year before the end and in the last eight weeks. Do nothing and it goes back.
- **New chips can go into halls that are not paid off.** Before, a loan on a hall blocked it, and the button said "all up to date", which was wrong. Now what the old chips bring goes to that loan first, and the rest of the loan moves along to the new hall. A hall can have more than one debt because of that (`siteDebts`); each has its own button. Halls without a debt go first. Selling or moving a hall with a loan still has to wait, and the button now says why.
- **Waiting for the next chip is only advised when it pays**, also next to a chip of your own.
- **Chairs of clubs build stadiums.** They never did, for three reasons. They could only pay from the account of the sports company, also when the group had the money. Only the profit of one year counted, and a stadium costs more. And the higher worth of the club did not count. Now they save for three years, a stadium has to pay off in twelve years after what the club gets worth more, and the group pays the builder when the sports company is short.
- **One switch for all clubs: the group helps to build**, up to a tenth of its cash for one building. Off by default: money of the group only goes there when the player says so.
- **The head of upgrades has a team that grows with the number of places.** Five jobs at once was fine for ten hotels and far too little for ninety.

## v0.58.0 — Out of the city, and a newspaper that reads faster

- **Why:** chains stood still for two years. Every city has room for so many stores, and a big group had filled them all. There was nothing left to decide.
- **Thirty regions, three around every city (`data/regions.ts`, `regions.ts`)**. Each has its own size, spending, costs, the prices people like and how good the stores are that are there already.
- **You open the region, the boss and the CEOs fill it.** A depot is the choice: $16M to $60M, 16 weeks of building, and trucks and people that cost money every week, also when hardly a store needs them. All chains of that city share it, so a city with several chains earns it back sooner.
- **Prices matter there too.** A cheap chain does less well in a region that likes dear stores, and the page says so before you build.
- **Builders can work in several regions at the same time**, one job per chain per region. With one job per chain the regions filled far too slowly.
- **The country is a small drawing**: the city in the middle, three circles around it, and a ring that shows how full a region is.
- **CEOs of your own chains refit sooner.** They let stores get old while the money was there. A good CEO now starts at a look of 0.74 instead of 0.6, one city at a time.
- **The boss judged new stores too gloomily**: always with a strong rival. Now with the rival that is there.
- **The week report is shorter on top.** Sales and the change of your cash stand under the profit, the bars are lower, and everything else is behind "All the numbers": what changed most, where the cash went and the way to your money week by week.
- **A new newspaper.** A front page with one big story and two next to each other, then a board of your own shares (what moved your money most comes first, a tap tells why), then your companies, then the exchange. Votes in your boards are one line that opens.
- **A share that jumps without news is no longer a story**, only a number on that board. It used to fill the paper.
- **The part "The market" below the paper lost your own shares**, because they are in the paper now.
- **Kept out**: rivals for each region, choosing the place of each store, and depots that open by themselves.

## v0.57.0 — Play-offs, finals you can see, and chips that may go

- **Why:** outside football a season was one table of twelve and then nothing. And the great final of Europe is in the last week, the same week in which the season was thrown away: the player never saw it.
- **Play-offs for every sport but football (`playoffs.ts`)**. The big American competitions have 30 or 32 teams in an East and a West, the number of matches that sport really plays, and play-offs in four or three rounds. Basketball: the best six of each half go through, the four behind them play for two more places, and then four rounds of best of seven. Smaller competitions end with the best four or eight of the table.
- **East meets West only in the final.** The first plays the eighth, and the way through the picture is fixed from the start, so you can see who may come next.
- **Your place is how far you came**: champion is 1, the other finalist 2, then by round, then by table. The money per place stayed what it was. Football keeps its divisions and cups.
- **The finished season stays (`Club.past`)** until the next one is over: table, cups and play-offs. The page of the club shows it all summer, and later behind a button.
- **Finals come first.** In a week with a final or the end of a season one screen with the results comes before the week report. A lost final is news too.
- **The picture of the play-offs is upright**, East from above and West from below, with three letters per team. Sideways does not fit a phone. A tap on a pair gives the full names and, for your own, every match.
- **Winning a bidding is buying.** The buttons now say what you pay if they stop, and then a screen says that it is yours, from whom and for how much. The page of the club keeps the week and the name.
- **Halls can go (`clearChips`)**: sold with the chips in them, or moved to another city. A move costs new halls and trucks, and the chips work on until those are ready. A first version let them stand still for 14 weeks, and that cost a full lab a part of its contracts. A hall with a debt waits. The page says when customers still need them, because a full lab loses by selling.
- **One cup between countries for all clubs of yours.** Every club played its own copy of the Champions Cup, so two of them could win it in the same week. Now they are kept apart in the groups, the draw can put them against each other in every later round, and two in the last two means a final against each other. That match is played once and both pages show it. A team that is out through one of them does not come back against the other. Trophies that were won twice before stay: nobody takes a cup away afterwards.
- **Kept out**: trophies for half a competition, drafts, and ties you can influence during the play-offs.

## v0.56.0 — Chips worth choosing: kinds, places and a chip of your own

- **Why:** a big lab grew by one trick: 25,000 more of the same chips in the cheapest city, time after time. Nothing to weigh, and a list of fourteen equal cards. Now there are four questions: these chips or wait, new halls or new chips in old ones, which city, and do you make your own?
- **Five kinds (`aichips.ts`)**: Copper, Jade, Cobalt, Amber, Ruby. A newer one does 1.6 to 6.5 times the work for the same place and power, and costs more too. A new kind comes every 80 to 110 weeks and is known half a year before, so waiting is a real choice. Everywhere else in the game a chip is still a chip of the first kind; a faster one counts for more (`workOf`), so no other rule had to change.
- **A power grid per city.** Lisbon carries 100,000 chips, Dubai 220,000, London 50,000, and power has its own price in every city. What stands already may stay, also far above the limit. A sun or wind park of your own adds half and takes 60% off the bill for power.
- **New chips in old halls**: the grid is full, and still you grow. Small halls become one. The hall stands still for 7 to 14 weeks. One kind better is dearer than a new hall; two or three kinds better is not, and it takes no room. The page puts both prices next to each other, because that is the whole question.
- **Chips near your customers**: every new part of the world with 5% of your chips brings 5% more customers. A reason to build somewhere else than in the cheapest place.
- **A chip of your own** for labs with 40,000 chips: fast, thrifty, or for everybody. It costs money, 40 weeks and 500 ideas that the next model misses. The chief and some luck decide how good it is. It is cheaper for yourself and others buy it, until a newer kind makes it old.
- **A bigger training, Colossal**, gives half a million free chips something to do. It only starts when it takes about twelve weeks: a first version started much earlier, kept the customers waiting for half a year and cost a third of the profit.
- **The other labs get the new chips too**: their steps grow with every kind.
- **"Better not: you have enough" was wrong** for a lab that rents chips every few months, and for one whose app is full: the page Sales asked for chips while the page Chips said no. The advice before you build now counts both.
- **One line per city** instead of a card per hall, with a bar in the colours of the chips. A city has its own page with the three things you can do. Loans on halls that run are one short list.
- **Kept out**: chips that wear out and must be replaced, and power cuts. Both are work without a choice.

## v0.55.0 — Rivals: three rich people who want what you have

- **Why:** a big group ran by itself. In a large game left alone for two years the cash went from $0.3B to $7.4B, and nobody was in the way. The rich list had 500 names and not one of them did anything.
- **Three at a time (`moguls.ts`)**, out of nine invented people. The first comes at $20M net worth, the second at $250M, the third at $1.5B, never two at once. One is colder, one prouder, one slyer, and that is not decoration: the cold one stops bidding when it gets dear and sells peace, the proud one pays far too much and only makes peace with who is two ahead, the sly one often bluffs and may break a promise. The page says so.
- **Nothing happens without a warning.** The biggest danger of this idea was losing something without being able to help it. So everything they plan is known four weeks before, with what happens if you do nothing, on the desk, on the button for the next week and once more in the last week. One fight at a time, about every two months. Nobody in the group answers for you: that is the point.
- **Seven kinds**: they want one of your chiefs, a star of your club, something for sale that you could buy too (a bidding with rounds, where letting them win can be the best move), your shares, the customers of a city or of the AI lab, a nasty story in the paper, or a bet on your own growth. They never bid on companies of yours.
- **Real money on both sides.** What they do costs them their war chest. An empty one makes them quiet and weak: that is the moment for your own moves. A club they win gets stronger and costs 1.6 times the normal price.
- **First to five.** You win: money, something of theirs for a third of the price, or a friend. They leave, and the next one is richer and tougher. They win: 10% fewer guests for half a year, the share drops 8%, and it starts again. The page says so when they need only one more. Who is behind fights harder.
- **With shares of yours a rival is a judge**: every bad quarter counts for them, every good one for you. While they have some, the company can't leave the exchange.
- **After somebody was lured away the desk reminds you of the empty chair** until somebody sits in it.
- **Kept out**: rivals who attack without a warning, who take what you own, or a chief who answers for you. The first two annoy, the last makes it disappear again.

## v0.54.0 — The chair can run the whole team, AI that learns to do more, one look at all sales

- **One switch per club: who runs the team.** Before, you picked players and a chair bought and sold next to you, with the players you signed as an exception. Now it is one of the two. Off: nobody comes or goes without you, also not "the office". On: the chair takes over the whole team, looks at positions, wages and quality, and tells what they did last. The goal (Auto, Careful, Normal, Big, All in) only shows then, because it means nothing when you pick everybody yourself. A lock on a player says "never sell".
- **Building is a switch of its own**: the chair may build from what the club earned, also when you run the team.
- **Bringing back a player looked only at the money of the sports company.** Now it is paid from the group's balance, like every other purchase.
- **A new AI model is never worse than the one it builds on.** The score came from training, ideas and earlier models, and that formula was flat for a top lab, while luck could take two points off. A record training with a thousand ideas could end below the old best. Now a run is a step on top of your best model: bigger with more training and ideas, and luck is as big as the step. The page says between what scores it will end, and afterwards what training, ideas and luck gave. A last model that came out worse in an older game gets its step.
- **What AI can do (`aijobs.ts`).** The lab was stuck at $30M a week because the whole market for talking and writing is about $90M a week, and there are five labs. A better model now opens new markets: software, office work, films, medicines, robots, running a company. A market opens when the first lab gets there and grows over a few years. Only labs that can do it take part. So a better model is worth something again, and falling behind costs something.
- **The sales page starts with one look**: all sales, a bar with every source, and a row for each. A tap opens that source on a page of its own. "How to sell more" names the biggest chances with an amount. Prices, contracts and the app no longer stand under each other on one long page.
- **The board representative can sell too**: answers buyers of startups, picks per startup what to keep when it goes to the exchange, and if you want sells shares that look too dear. With what was sold, for how much and why. They never sell a stake of 25% or more, what you bought in the last half year, or a company you started yourself. A strong startup now also becomes a better-run listed company, so keeping the good ones makes sense.

## v0.53.0 — Store chains need choices, more kinds of work for the lab, startups that earn less

- **Why chains felt too easy:** every chain was alone in its city, and the boss took every decision. Three things came in, and none is a chore that you have to repeat every week (`chainlife.ts`).
- **A rival in every city, per kind of store.** It starts small and grows in about a year to where your stores let it: up where people don't love you, or where you have a store on every corner. It takes up to a third of the shoppers. What a chain "earns in good hands" counts with a normal rival, so the page never promises too much.
- **Something extra, two at most per chain**: home delivery, a loyalty card, a fresh kitchen and so on. Shoppers in every city want something else, and the page says how much and what it brings. The boss does not choose this. "In all your supermarkets" does it in one tap, only where people want it.
- **What counts most for the boss**: steady, grow, earn or be loved, each with a price. "Be loved" keeps the rival small, "earn" lets it in.
- **Questions**, sixteen kinds, one every one to two months for all chains together: a price war, a strike, a rival for sale, a fire in the warehouse, a secret price deal. Four weeks to answer. Silence is no disaster: the boss takes the careful way, never the dear one.
- Left out on purpose: managers per region. That is a button to press once, not a choice.
- **Six more kinds of work for the AI lab**: in everything they make (grows every week), paid by results, in a hurry, only for them, work that not everybody likes, and first a try. Work with a catch is never signed by the chief. **Twelve kinds of questions** come up while contracts run; the chief answers what you leave open.
- **Startups no longer jump in worth when a round closes.** Investors had only just paid the lower price, and the same week it was worth about twice as much. Now it is worth what they paid, and grows into the next stage in two years. Later stages are worth less, the bonus at a sale is a quarter of what it was. What you owned before keeps its worth (schema 46).
- **A stake of 10% always gives its seat.** Rounding sometimes left 9.999998%, and no seat.

## v0.52.0 — Real clubs, stadiums on the map, and people who do the work for you

- **Clubs have a squad.** Every line has its own players with an age, a wage and a price. The league allows 70% of what the club takes in as wages; above it the club pays a fine, and nobody signs above 125%. So money alone does not buy a team of stars: the very best also want a club with fans, a high place and Europe. New owners get half a year without a fine.
- **Football has divisions, a cup and Europe.** Clubs go up and down, also those of others. How many places give a ticket for the two cups between countries differs per country. Names, crests and competitions are our own, and feel like the real thing.
- **One stadium for each sport in each city**, instead of a small house for each club: a city can have thirty clubs, and thirty stadiums would leave no city. Each stands on a whole block of its own, in the shape of its sport. With a club of yours it wears its colours and grows with its seats; the others lead to the clubs that play there. The plan keeps these blocks free, so no café ever stands on the grass; a few places of older games move once.
- **A training ground** next to the academy: the young learn faster, the old last longer, fewer injuries. Small on purpose.
- **Head of upgrades** for hotels and for property. Only does what is earned back within five years, from a share of the profit you choose, and never borrows.
- **Growth officer**: brings a plan only when it matters for a group of your size and pays back fast; several places in one plan from $1B on; "Not now" counts for a year.
- **Land and buildings from all your cities** in one list, best payback first, with a switch to one city.
- **The board representative buys shares** at the startup hub: nothing, the most promising or everything. The funds go first, always. At most 5, 10 or 20% of the balance in four weeks, and never with borrowed money. How well "promising" is judged depends on their skill.

## v0.51.0 — Work for companies, and an app for everybody

- **More work from companies (`aiwork.ts`).** One kind of contract became six: a helper for the staff, an AI of their own (your people and chips build it first, then it runs on your chips), a model behind their own door (only with a safe model), a licence on their own computers, research together (paid for a part, the rest only when it works) and public orders where you bid a price and see the chance to win. 28 clients and 8 public ones, each with a wish of their own. Up to four offers at a time.
- **How much there is follows the lab.** The room for contracts is a quarter of what customers in the world want from you, less when the model is behind the top, more with a safe one. Happy clients ask to stay when a contract ends.
- **People who build for a client have no ideas for your next model.** At most 40% of the team can work for clients at the same time.
- **One-off payments stand apart in the books,** so they don't make the lab look worth more than it is.
- **The chief can sign contracts,** only when you switch it on, and only with idle chips and people who can be missed.
- **An app for ordinary people (`aiapp.ts`).** The best lab in the world sold only to companies and had 93,000 chips it rented out for little. With an app it reaches everybody: it costs $20M and 8 weeks, starts with nobody, and grows with advertising and word of mouth. You choose the price, the advertising and how many chips it may use. Shops keep 20%. What it uses is not free for training, and a model that falls behind loses people.
- **The roastery follows your own supermarkets.** Coffee on the shelves was counted for a fixed number of shops, so a chain you own could sell 30% more without selling one bag more of your coffee, and stores with a name of your own sold none. Now both follow the sales of the stores (`ownFood`, `ownCoffeeKg`), and the store page shows the kilos.
- **A buyer pays 1.5 years of the app's sales,** not the many years a lab gets for its other sales: people leave any day.

## v0.50.0 — The lab's books, and your own say in the club

**Why does my AI lab lose money?** Two new datacenters came online: their wear and power counted from the first week, the customers did not grow. The books only showed one number.

- **What came in and what is wear are two things** (`labBooks`). Customers, contracts, own companies and rented-out chips, minus people, power and rented chips, is the cash of the week. The wear of the datacenters (their price over 208 weeks) comes after that. A week with cash but no profit says "a loss on paper only". Income of the own companies was never counted in the lab's history: it is now.
- **A datacenter says beforehand what it will do** (`datacenterUse`): power, wear a week, how many of the new chips would have work, and what the next training would gain. "Better not" when more than half would stand still.
- **Idle chips are rented out by the chief** at $65 a week (`SUBLET_WEEK`), a switch on the Chips tab. That covers power and part of the wear, never the whole chip: building to rent out loses money, and a rented chip is never rented on. Customers, contracts and training go first. It is not counted in what the lab is worth. $90 was tried first and brought too much.

**Where did my stars go?** The button "Sell for $10.5M" sold at the first tap, without a question.

- **One button for what you can't take back** (`SureButton`): the first tap asks, the second does it, a quick double tap counts once, and after six seconds it asks again. Used for stars, clubs, chains, brands, letting people go in the lab, chairs, bosses and CEOs, and stopping a training.
- **Sold by mistake: back for the same money** (`returnStar`), for eight weeks. A game from before finds them in what the club bought and sold, for forty weeks.
- **A chair never sells a star you signed yourself**, only the ones the chair signed (`byChair`). What you pay for yourself no longer counts as spent by the chair.
- **You choose the players' budget and the ticket price, also with a chair.** Careful, Normal, Big and All in each say the strength, the usual place and the profit a week after a year or two (`budgetAhead`). A switch gives it back to the chair.
- **The button robot presses every tab now** (`packages/app/tools/clicks.mjs`): on pages with tabs it only reached the last one. It also confirms "are you sure", and `--part 1/2` splits a run.

## v0.49.0 — A chain that fits every city

Player feedback: Madrid asked for another look, the player changed it, and then New York was unhappy; and an own chain stayed in three cities.

**Why.** A style went for the whole chain, while every city has its own taste. The CEO only looked at the cities the player switched on, and filled the best ones for more than a year before going anywhere else.

- **One main style, and a city may differ from it** (`local`, `styleIn`). At most two things (`MOST_LOCAL`), prices aside, or it is another chain. Each difference costs 8% more to run there (`LOCAL_COST`). Changing one city costs only the stores there.
- **The CEO fits the stores to each city** (`adaptOne`): one change every two weeks at most, only when it pays itself back in three years, from the money that stands ready. What the player chose for a city is left alone for a year (`mine`). A switch turns it off; then "Madrid wants something else" is a question with three answers: only there, everywhere (it says how many cities would like that), or stay who we are.
- **The CEO chooses the cities** (`free`): every city of the group where a store pays itself back in five years. A first store in a new city comes before more of the same, in the style that fits there. Switching a city on or off yourself means you choose them all.
- **A new city costs double for the first store**, for the warehouse. With little money the CEO first puts about three stores in every city, and then saves for the next.
- **Quality has a floor** (`keep`): the CEO opens fewer at a time, or waits, when the stores would get worse than that. Before, "Fast" had none.
- **The page**: every city of the chain in the picker, "only here" next to what differs, "About n stores in a year" with the reason when more money would not help, and per city the years to pay back instead of "The CEO sees no profit here".

- **An icon that does not exist never shows as a word.** The question about pay asked for "people", which has no drawing. `Icon` now falls back to a neutral one, and a test checks every icon name in the game.
- **The name on the store front stays sharp on an iPhone.** The phone puts a haze over the top edge; the drawing starts a bit lower there.

Without a CEO nothing happens by itself, and the player can still give a city its own style.

## v0.48.3 — Your people use the money that is there (2026-12-26)

- **The reserve depends on how the group is doing.** Everyone who works for you (AI chief, COO, CHRO, the people of the restaurants) left four weeks of costs on the balance. For a big group that is about $97M, so with $39M on the balance the AI chief hired nobody and started no model. `peopleLeave` now asks for the full four weeks only when the group loses money. A group that keeps 10% of its costs or more every week (`weeklySurplus`: results of two months, less loans and builders) pays its bills from its sales, and an eighth is enough. In between it slides. A young company counts from its first week, and without two months of results nothing changes. The CFO still keeps the full weeks before paying loans back.
- **A model waits only for the rent of its chips** (six weeks), not for all costs of the lab: people and chips of your own cost the same without a run.
- **The page says how much is needed**, not just "too little money".
- **The boss of the chains you took over has a savings pot, like the CEO of an own chain.** Before, the boss could spend the profit of the past year less all works, also those the player had paid for, so with a chain just bought nothing happened, and the page did not say why. Now the profit of those chains goes into `kitty` every week, the group can add a fixed amount, and a new boss starts with the profit of the past three months. Tired stores come first, then new ones where they pay back soonest, always within `GOOD_YEARS`. The money stays on the balance until a store is built, one plan never takes more than 40% of it, and nothing is borrowed.
- **On the page of a chain** there is a switch "opens new stores" with a bar: what the boss saves for and how many weeks to go. Building yourself is still possible, behind a button.

## v0.48.2 — See what your wealth is made of

- **Asked**: "AI lab, hotels and others are not in this list" and "make a split between hotels, restaurants, coffee and so on". The value of all companies did count, but the page showed the whole group as one block called Coffee, and only property and restaurants had a card.
- **The ring shows every part of the group**: coffee, restaurants, hotels, property, AI lab, stores, clubs and cash, then what you hold outside it. Your share of the group is divided by what each part is worth (`groupParts`, `worthSplit`), so it always adds up to your net worth, also when the market price differs from the value.
- **Tap a part** in the ring or the list to see it in the middle. Big parts carry their picture, so it does not depend on colour alone. What you hold outside the group are shades of one colour.
- **Your companies** is one list with all of them, the biggest first, with last week's profit as on their own page, and a tap opens that page.

## v0.48.1 — The chief scientist really builds the team

- **What was wrong** (asked: "I don't feel my chief hires and fires people"). Two rules locked the chief up. The pay limit was a tenth of the sales, and a team above it could not even swap someone. And the chief always stopped at 16 ideas a week, however big the lab. In a lab with 100,000 chips the team hardly moved for years, and the page did not say why.
- **A bigger fleet has work for more people**: 16 ideas a week up to 4,000 chips, 40 with 100,000 (`ideasWanted`). The pay limit grows along with the fleet.
- **Swaps go on over the limit**, when the new one costs no more or the pay stays within a tenth above it. Someone extra must fit in the limit and be good enough. At most one swap and one new person a week.
- **"Well below the lab" is stricter**: also someone more than 7 points under the people who want to come now, not only under the least of them.
- **The page says what the chief is doing**, or why nothing happens, with the last changes under it.
- **Measured** in a lab with 100,000 chips, 130 weeks: 28 people came and 10 left (it was 4 and 4), the best model scores 119.6 against 118.1, and the lab is worth $5.1B against $4.0B. A young lab grows as fast as before.

### New stores for a chain (also 0.48.1)

- **What was wrong** (asked: "$18M for stores that bring 60K more a week is a very bad return"). Opening went by five at a time, also where the city only had room for three, so the last ones took shoppers from the first. A new store cost about half a year of its sales or more. The forecast looked at today only, not at the new look that was being built. And the boss accepted anything that paid back within six years.
- **You choose how many** (1 to 10). The page starts with the number that is a good plan, shows profit and years, and a bar with the point where the city is full.
- **A new store costs a third less** (`open`), for chains you took over and for your own. What a chain costs or brings when you buy or sell it stays the same.
- **The forecast looks a year ahead**: builders done, own brand grown, shoppers used to it. Measured: promised $81K a week, really $80K.
- **Managers are stricter**: the boss of the stores opens only while the last new store pays itself back within 4 years (`GOOD_YEARS`), the CEO of your own chain within 5 (`CEO_YEARS`, was 8).
- **Balance**: a group with own chains ends 2 to 15% ahead of the same game without stores after two and a half years (it was 0 to 6%), one that takes over chains 13%.

## v0.48.0 — A chain of your own: you think it up, a CEO makes it big

- **Why.** Taking over chains was buying a number and waiting. Now the first question is "what kind of store would people love?", and the answer is yours (`labels.ts`).
- **Think up a store.** What it sells, where it starts, the name, the colour, the look, the shelves, the service and the prices. The drawing of the front (`StoreFront.tsx`) changes with every choice: wood, glass or marble, full or chosen shelves, a clerk, an expert or baskets, SALE or a crown.
- **The test comes first.** Every city likes other things (`taste`), and nobody tells you beforehand. In the first weeks shoppers say what they love and miss, one thing after the other. Changing costs little with one store and a lot with fifty. A store nobody likes loses money.
- **Then a CEO.** Alone you can watch three stores. A CEO opens the rest, with a way of their own (grows, watches quality, watches money), in the cities you allow, at your pace, with the money you give. They never spend more than that and never borrow.
- **Growing fast costs quality**, in every store at once, and quality is sales. It comes back slowly.
- **Eight questions** come up now and then: a price war, empty shops, a famous face, staff who want better pay, a city that changes its mind. Every answer shows its price. Say nothing for four weeks and the CEO decides in their own way.
- **Taking over still has a point.** A chain you took over can become part of your own. In a city that likes your store it earns far more, in one that doesn't it earns less; the page says which, a year ahead.
- **One chain of your own per kind.** Three in total: enough to compare, not enough to repeat.
- **A store company can start at a worth of $10M** (was $50M): a first store costs $0.7M to $9.5M, a whole chain $30M or more.
- **Measured** with a player who listens to shoppers, hires the best CEO and allows every city. A company worth $356M was worth 9% less after two years than one that did nothing, and 13% more after three and a half ($1,785M against $1,573M); a second try gave 5% and 17% more. A company worth $97M: the same after two years, 8% more after three. With the same city, CEO and money, a middling store earned about 60% of what a good one did after three years, from half to two thirds as many stores. Rebuilding a chain of 32 stores in a city that fits: $199K a week before, $412K a year later.
- **Two mistakes found by measuring.** A supermarket of your own never paid back within eight years, so no CEO ever opened a second one: it is now a smaller, cheaper shop. And a young name was sold for almost twice what was put in: a name without a past now brings 30% less.
- **Not done:** clothing with trends (asked for as "maybe later"), and the growth officer does not suggest chains of your own.

## v0.47.0 — Sports clubs: take one over, and let a chair run it

- **Three clubs in every city, in the sports people love there.** Two football clubs and a basketball or rugby club in Europe, basketball, American football and baseball in the US, baseball, football and basketball in Osaka, cricket in Dubai, Australian football, rugby and cricket in Sydney. All clubs, rivals and competitions are made up (`clubs.ts`).
- **One club per competition.** Nobody may own two clubs that play each other. It is a real rule, and it keeps you from buying the same thing thirty times: every next club is another city or another sport.
- **A season that is played.** One match a week with a score, a table of twelve teams, prize money for the top five, and months without matches. Tickets only come in during the season; the page shows an ordinary week over the whole year, so the number you steer on is steady.
- **A chair per club, with a way of their own.** One wants trophies (big budget, stars), one builds (academy, stadium, young talent), one watches the money (small budget, sells stars at their best). They never spend more than what the club earned, and nothing at all when you say no.
- **Stars, academy, stadium, tickets, budget** are yours to decide without a chair. Stars get older: talents grow until 23, from 29 they are worth less every season, and sometimes one is hurt.
- **Your own name on the shirts** costs almost half of the sponsors and makes the city know your company better: more bags and bottles sold, and new cafés start fuller.
- **Honest numbers.** A club pays back slower than a hotel or a chain (4 to 10% a year), but one that wins gets worth more. Four years, five clubs, three games each: with a building chair the clubs earned 0.76 to 1.3 times what their page had said (13% more together), and were worth 10 to 31% more than all the money put in. Without anyone in charge they were worth 10 to 39% less than the price. Putting all your money in clubs for two years ended as rich as leaving it on the bank; it is the fun way to spend it, not the fast way. That was one middle-sized game. In a very big game with an AI lab, a year and a half of putting everything in chains or clubs ended 30 to 35% poorer than buying nothing, because the lab had no money left for its next big model; without the lab's worth, chains were 7% ahead and clubs 2%. Keep money for the lab first.

## v0.46.0 — Whole chains of stores

- **You take over a chain, not a shop.** Every city has a supermarket, a beauty and a home chain (`stores.ts`). One page per chain with three choices: prices, your own brand, and money for fresh or new stores. Running stores one by one would have been the cafés again.
- **Three kinds that feel different.** Supermarkets: huge sales, a thin margin, steady in bad times. Beauty: small stores with the best margin and a peak at Christmas. Home: good margin, but people wait in bad times.
- **A boss runs all of them** and may spend only what the stores earned in the past year.
- **Your own supermarket** gives your coffee the best shelf for free, also before the city knows you well.
- **Owners who want to sell** ask the normal price; the others 20% more. Prices from about $35M to $630M, back in 5 to 9 years in good hands. Two years of buying chains ended about as rich as two years of buying hotels.
- **The growth officer** proposes a chain when its owner wants to sell and it pays itself back in five and a half years; approving buys it and makes tired stores new. Clubs are never proposed: they earn less, and buying one is a wish, not a plan.
- Both new companies share their base (`sisters.ts`): starting, moving money, worth, and people who want the job.

## v0.45.0 — More for sale the more you own, running hotels, packages, and a lighter tap

- **Brokers know your name.** `brokers.ts` has four levels by what your land, buildings and hotels are worth ($25M, $150M, $750M). Each level puts more land, hotel land, buildings and hotels up for sale in every city, and bigger ones next to the small ones. A level is only lost well below its mark, so one bad week does not empty the market. All of it uses its own random stream, so nothing else in a game changes.
- **Hotels that already run are for sale.** You buy one with its staff, guests and reviews; it is open the day you sign. Buyers pay 6 to 7.4 times a year's profit (never under a third or over 135% of building it new). Tired ones (bad reviews, no bar) are the bargain: the page shows what it earns today and what it earns in good hands. Bought in a run of 80 weeks, 15 hotels earned on average what the page had said.
- **Packages.** From the third level one seller now and then offers three to six hotels or buildings together, 5 to 9% cheaper and about as big as you can pay. They stand on the map, but can only be bought as a whole.
- **Bought is not built.** A hotel or building that was already there adds no rooms or space to the city, so it takes no guests from your others. What you build still does.
- **A young hotel counts for what it cost.** The hotel company was valued on last year's profit, so every hotel you built or bought first made you poorer on paper. Now it counts for what you paid, less every week, until it has a year of its own.
- **Measured, not easier.** Four games with every plan accepted for 52 to 104 weeks, before and after: two ended equally rich, one richer, one poorer, and the luck of the AI lab made most of that difference. The money now lies in hotels that pay back in five to eight years instead of on the bank.
- The growth officer looks at running hotels too, and at hotel land in all your cities instead of the first six plots.
- **A tap is about seven times lighter in a big game.** Past weeks of shops, restaurants, hotels and buildings are shared between two states instead of copied (`copy.ts`), and saving waits half a second for the last tap (`saveStore.ts`), or happens at once when the app goes to the background.

## v0.44.0 — A big AI lab can reach the top again

A player with 100,000 chips was stuck at a model of 95 while the rivals stood at 105 to 117, and the chief started nothing. Two mistakes of the game:

- **There was a hidden ceiling.** The biggest run took 200,000 GPU-weeks, ideas counted for 14 points at most and earlier models for 9: about 95 in all. The rivals had no ceiling. After about ten years nobody could become number one, whatever they bought.
- **And the page said "build a datacenter".** With 9,300 chips in use of 100,000. The Chips page called the rest "serving customers".
- **Two bigger runs:** Giant (700,000) and Record (2,000,000 GPU-weeks, half a year for 80,000 chips). A very big run may take a year on chips of your own, and then the chief rents nothing for it.
- **Knowledge keeps growing.** After six models only one that beats all those before it counts, for one point, so small quick runs teach nothing. Above 14 points, four times as many ideas add three more. Waiting makes the next model better, so a lab never stands still for good.
- **Staying on top takes work.** A rival behind you brings out a better model three times as often.
- **The page says what is going on:** the model to beat, what the next one would score with these chips and ideas, and what it waits for (`nextModel`). Chips without work show as "Nothing to do" (`idleChips`), and the card for a datacenter says when more chips bring nothing.
- **Not a gold mine.** With only the ceiling gone the lab went from $1.4B to $15 to $20B in a year. So a low price brings a big lab less and less, because the rivals lower theirs too (small labs keep it all), and the worth of a lab counts the wear of its own chips. Measured on that game, three runs of 91 weeks: a first model of 107 to 108 within half a year, 114 to 120 later on, number one in none of them yet, the lab worth $2.6B to $4.9B. A lab of 6,000 chips in another game: nearly the same as before.

## v0.43.0 — Datacenters are paid like every other building

A datacenter took 30 to 52 weeks and the whole bill had to be paid before the first chip worked: $1.8M a week for 30 weeks for the smallest one.

- **Half the weeks, the same amount a week.** 16, 22 and 28 weeks. A fifth now, a part while it goes up, and the rest once it runs, without interest (`buildPay`). Datacenters that were going up get half the weeks that were left (save version 44).
- **The bank pays 60% for owners of 1% of the bank**, as for hotels and buildings, also for one that is going up already. But over five years, not ten: chips grow old faster than walls. $0.9M a week while it goes up and $0.2M a week after, for the smallest one. It counts for the same limit of half the group's worth.
- **The card helps to choose.** Size, city, what the same chips cost to rent, and how many chips the customers need now. A player who owns enough reads that more chips only help to train better models.
- **The bill of the builders counts as a weekly cost of the group**, so your people keep enough cash for it. It was missing. And when the works stop because the group cannot pay, you hear it.
- **Measured** on a big game, one run each, two years: 8,000 chips with the bank ends at $5.5B against $4.9B before, 25,000 chips at $5.3B against $6.2B. The runs differ in which model came out when, so read them as "no jump", not as a ranking.
- **The Startup hub starts at the top after a meeting.** Going back jumped to the line of the startup you came from. A startup that was just sold stands far down, under "How the others ended". Now it only goes back to a line in a long list when the startup still stands in that list.

## v0.42.0 — The growth officer sees every restaurant for what it is

A player had restaurants everywhere but in London and Sydney: the officer never proposed one there. The cities were fine, the officer was not.

- **The estimate was two to three times too low.** It kept the opening prices and hours. With a CMO or a CHRO in the team it now settles the way they run your other places: their price, their marketing, lunch and a seventh day where there are guests (`settle` in `restaurant.ts`, with the same rules they use every week). Over 14 new brasseries: $5.1K a week estimated, $5.8K earned (it was $2.6K before for a place that earned $7.5K). The page where you open a restaurant yourself shows the same number.
- **Fine dining is a plan too.** Before he only looked at bistros and brasseries, the weakest kinds where wages are high.
- **But it stays special.** He looks at it in two weeks out of five, and never proposes a second one in a neighbourhood. In a big space it earns itself back in 20 to 45 weeks almost everywhere (a small one takes one to two years), so without a limit nothing else would come by. You can still open more yourself.
- **Wages and taxes in London and Sydney did not change.** It is good that one kind of restaurant does not work in every city.
- **More plans, not an easier game.** The rhythm of weeks with none, one, two or three plans is the same, but he finds something far more often. Saying yes to every café and restaurant plan for 45 weeks, one run per game: 49 plans instead of 10 in the biggest game, 10 instead of 6 and 7 instead of 5 in two others. The restaurants then earn 15 to 28% more a week. The groups were worth $3.76B (was $3.84B), $1.65B (was $1.95B) and $395M (was $386M), so not richer. Why the second one ended lower was not looked into.

## v0.41.0 — Building goes twice as fast, and a bank that pays with you

A player's big hotels took over a hundred weeks and cost one to two million a week all that time. Realistic, but no fun.

- **Half the weeks.** Hotels take 20 to 75 weeks (40 to 150 before), buildings 17 to 49. Renovations and datacenters are unchanged.
- **Not more a week.** Half the time would have doubled the weekly bill, so half of what is left is paid after the opening: the same amount a week, to the builders, without interest (`buildPay.ts`). The price stays the same.
- **A luxury: the bank pays 60%.** For owners of 1% of the listed bank. A fifth at the start, a fifth while it goes up, and the bank pays the rest on the day it opens; you pay it back in ten years. The rate is a point above the five-year loan. It lends at most half of what the group is worth, for all buildings together.
- **Why 1% and not 0.3%.** For a rich group 0.3% costs less than a few weeks of its building sites. 1% is at least $8M in a young game and grows with the bank, so it is something to work towards. The shares stay an investment.
- **You have to stay an owner.** Below 1% these loans cost two points more a year, until you own enough again. Otherwise you could buy the shares, sign, and sell them.
- **Only when you ask.** Nothing is borrowed by itself: plans of the growth officer are paid to the builders. A button on every site lets the bank take over what is left, also for buildings already going up or just opened.
- **In the books.** On the opening day the last part becomes a debt (`Loan.site`, `Loan.builder` for the builders), without passing the balance. The first payment is a week later. In the money of the week, paying off the builders counts as building. When you sell the building, its own debt is paid first.
- **Older games (schema 43).** Half the weeks left, the same amount a week.

## v0.40.0 — A startup goes to the exchange: sell or keep?
- Until now a listing sold all your shares on the spot, without a word before. Now it is announced two weeks ahead at a fixed price, and you choose: **sell everything, sell half, or keep everything**. The card shows what each brings, in money after tax and in shares.
- What you keep is a normal holding on the exchange from the first day: with what you paid for it, your seat on the board (from 5%) and dividends. The startup's own page links to it.
- The backer bonus (up to 40%) is only for shares you sell that day. Measured over 120 new listings: keeping them returned about 20% on average in a year and 40% in two, with one in ten losing 14 to 26% in the first year. So it is money now against more later, with risk; no prices were changed.
- No choice made: everything is sold, as before. "Always do this" remembers a choice, so nobody is asked again with many startups. The desk, the hub, the week ahead and the skip question tell you in time.
- Between the announcement and the day there are no rounds, buyers or board meetings, so nobody can buy in at the old price.
- Startups you have no part in still list at once, as before.

## v0.39.0 — Where did my money come from?
- A tap on your money in the top bar opens **Your money**: this week and five back as columns, with everything you did since the last week in a column of its own ("Now"). It is also in Net worth and in the week report. Finance and the bank are one tap further.
- Every big sum has a name: "… went to the exchange: your shares were sold", "Dividends from your shares", "Court case against …", instead of "Other". What you did yourself between two weeks was in no report at all; now it stands apart from what the week brought.
- `moneyLog.ts` closes every week; `moneyRows` always adds up to the change of the balance, to the cent. `applyInstant` and `resolveWeek` watch the balance around every decision (`rememberDeed`), so new decisions are covered by themselves. Money that comes in by itself during a week calls `noteMoney` where it is booked.
- Games from before (schema 41 → 42) get their last weeks from the balance they kept, the exits of startups and the old news. What is not known there is said to be unknown.
- No rule, price or random number changed: fifteen weeks of two big games give the same balance and net worth as 0.38.1.

## v0.38.1 — The second factory on the map
- The roastery was only on the map in the city where it was built. After moving the head office there was none to be found there. The head office city now always has one: "Second factory to buy", and "Your second factory" once you have it. It opens the Supply page.
- The best step for the roastery stands at the top of the Supply page and takes you to its button.

## v0.38.0 — A roastery that can grow on
- A company with a full Coffee factory and ten supermarkets got ten urgent calls to "make the roastery bigger" while that was no longer possible, and all ten supermarkets would have stopped in the same week.
- Two more sizes: **Two factories** (40,000 kg, $2.6M) and **Coffee campus** (75,000 kg, $6.5M). Farms for sale grow with them.
- Too little coffee is no longer spread thin over all shelves. The supermarkets that pay best first get enough to stay (72%), then the shelves are filled up; only the last ones run short.
- One call on the desk for all supermarkets that run short, and it only advises a bigger roastery when that exists and pays. The supermarket card has the two ways out as buttons: the bigger roastery, or stop where it pays least (`shelfPlan`).

## v0.37.0 — A board representative, hotels that pay, and a fund that takes a package

**Board representative** (user idea). A sixth chair in the C-suite. They vote at every startup and listed company where you have a seat, in the week the meeting opens, so no meeting waits for you.
- They work out for every option what your shares would be worth after it (`optionWorth` in `rep.ts`), and pick the best one that can still win the vote. More skill means a sharper eye. They do not know the luck in the outcome.
- Measured over 130 weeks in four games, with 25% of ten startups: management alone leaves $41M, a representative of 50, 70 and 92 leaves $56M, $59M and $62M. At listed companies the gain is small and mostly lost in the ordinary moves of the market.
- They also answer buyers who want a whole startup. A switch brings that one back to you. At each company you can also turn them off and vote yourself. The board of your own company always stays yours.
- The C-suite page keeps their record: decisions, boards turned against management, and what your shares did right after the votes.
- Fixed on the way: "Let the board vote without me" did nothing at listed companies.

**Hotels.** Same complaint as with buildings: 27 years to get the money back in New York.
- Room prices are 25% higher; costs stay the same, so profit is about 1.45 times what it was. The years of profit a hotel company is worth went down by as much, so it does not jump in value (`PROFIT_PACE`, `hotelsUpWeek`, schema 41). In three saved games the hotel company is worth at most 3% more after a year than under the old rules.
- Most of the 27 years came from the example of 7 floors on dear land. The plot page and the designer now show the best hotel of each star level (`bestHotel`), with demand and "back in N years", and one button to use it. 78 Bleecker St: 9 to 10 years. The growth officer proposes the best design your money allows, no longer a fixed one of 7 or 9 floors.
- Best per city: Dubai 4, Lisbon 6 to 7, Paris 7 to 8, Brussels 7 to 10, New York 8 to 9, London 10 to 11.

**The fund goes first, second try.** In 0.36 it did buy first, but only a slice of the round: both packages stayed on the shelf (in 65 rounds a package was gone twice), so it looked as if it did nothing.
- It now takes one of the two packages. The card shows "bought by your fund" and you choose from what is left. It takes the larger one at startups you own too and where the score is strong, if the other package stays whole for you.
- A balanced fund takes a package in about half of the rounds, a risky one in about nine of ten. When it passes, the card says why. When it no longer buys at all (selling, paused, exchange only, money used), the hub says so with a way to the fund.

## v0.36.0 — Buildings that pay, and a fund that goes first

**Property.** A maxed-out mall on a $22M plot in New York earned $47K a week: 20 years and more to get the money back. The sums were right, the rents were set too low, and demand hardly counted.
- Rents of homes, offices and malls are about twice as high. Prices of land and buildings, building costs and what a building is worth stay the same (`RENT_PACE` and `CAP_PACE` in `property.ts`), so a company does not jump in value. Weeks from before the change count with the old rents (`rentsUpWeek`, schema 40).
- Demand counts much more: rent goes from 0.4 to 1.17 times the normal rent, it was 0.7 to 1.12.
- Measured, best design per plot, land included. New York shopping street: mall with very high demand 5.8 years ($152K a week), studios with medium demand 8.6, offices with low demand 9.7. Best per city: Dubai 4, London 6, New York 6 to 7, Paris 6 to 8, Lisbon 7 to 9, Brussels 9 to 12.
- Every kind shows "back in N years", both before you buy land and while you draw. "Best plan for this land" has one button to use it. "What you pay" now counts the land too.
- Hotels are as slow as buildings were. Left alone until asked.

**The fund.** It joined a startup round only when it closed, so a player who bought everything first left it nothing.
- It now takes its part when the round opens, before the player sees the packages; the card says how much. Later in the same round it can still step in once, if anything is left.
- It looks first at companies you own a part of: up to two of its three share purchases a week, a bigger slice of your startups' rounds, and it asks a little less of them. It always keeps room for others. Measured after 1 and 2 years: 42 to 89% of its money sits in companies you own too.
- A share purchase that hit its limit no longer blocks a place: before, a fund with three full favourites bought nothing.
- Fixed: a startup only the fund was in vanished as soon as its round was over, with the fund's money. Such startups now live on, with new rounds you can join, and an older game gets the lost money back. The fund's result stays about the same: 1.8 to 2.3 times the money (it was 1.2 to 2.2).

## v0.35.0 — The Chief Scientist runs the lab

The player had to watch chips, people and an empty list of candidates. Now a chief does the daily work, and the player decides the big things: contracts, datacenters, who the chief is.

- **Builds the team** (`buildTeam`, switch `ai.chiefTeam`): one change a week. Someone below the level of the lab is swapped, or one person is added while the team has fewer than 16 ideas a week. Pay of the team at most 10% of the sales (`teamBudget`).
- **Rents the chips** (`runChips`, switch `ai.chiefChips`): what customers and training need, the rest goes back. Rent at most 40% of the sales (`chipBudget`). A weaker chief rents too many. Both budgets have a small start that depends on the money of the group.
- **People follow the lab** (`researchLevel`): 55 on average for a new lab, 90 when it is worth $1 billion. Everyone gets 2 points better with each finished model.
- **Ideas from during a training are kept** for the next model. They were lost when the model came out.
- **"Do I need more chips?"** (`chipNeed`): one answer with a button for whoever does it without the chief: train with all, rent more, give back, or enough.
- Without a limit on the rent a lab grew to $20 billion in a year and a half by itself. With 40% it gets a strong model; for the very top the player has to build datacenters.
- **There is always someone for the chair.** Whoever hired all five names had an empty list for six weeks. Now three people from outside (`ai.chiefs`, `fillChiefs`), as good as the worth of the group brings (`execLevel`, the rule of the C-suite). New ones every six weeks, filled up every week and when an old game is opened.
- **Anyone of the own team can be picked**, for half more pay. "Choose another" swaps; the old chief goes back to the team for the old pay.
- The card says what the chief does and what stays with you.
- The list of researchers stays on the page when it is empty and says when new names come.
- The candidates side by side are one component now (`Compare`), shared by the C-suite and the lab.

## v0.34.0 — A newspaper you can read at a glance

The paper was two narrow columns of text in one size, with tabs on top, and news about your own shares stood somewhere in between.

- **One column**: a drawing in the colour of the branch, the branch, what the news did to the price, and the headline. The text, the price line and the button to the company open with a tap, one story at a time. Before, a tap closed the report at once.
- **Order**: how all shares did on one line (with the best and the worst branch), one big story, "About you" (what you own a part of, or did yourself), then the other news. Four stories of each, the rest behind "more stories". The tabs are gone.
- **22 kinds of news have their own drawing** (`report/pictures.tsx`), eight of them shared with the startup hub. `report/stories.ts` decides what goes where and is tested: every story is printed once and has a drawing.
- A board vote now says what it did to the value (`Story.move`), and the story of the week's market carries its best and worst branch (`Story.sides`).

## v0.33.0 — The startup hub made again, better plans, better executives

- **Every branch has its own colour and drawing** (`places/hub/scenes.tsx`), on the card, in the lists and on the startup's own page. Before, all cards were the same cream with a small pink icon. White text on every colour is at least 4.5:1 (tested).
- **Buying is a real button**: "Buy 5% / $67.5K" in the main colour. What you already took is a short note ("5% bought") instead of a greyed button that looked like the ones you could still press. Too expensive now: a quiet button that says how much you are short.
- **The tab "Buy shares" only shows what you can still buy** as cards; startups where you took everything move to one short list below. The sentence of warnings became one word (Good odds, Close call, Long shot) next to the score.
- **"Yours" starts with the meetings that need your vote**, each with a Vote button; those are not repeated in the list below. The list can be ordered by next meeting, worth or result.
- On a startup's page the buy buttons stay at the bottom of the screen, and "back" returns to the same tab and line in the hub.
- **The growth advisor only brings plans that pay back soon.** Buildings were allowed 25 years and hotels 20, and the kind of plan seen least lately always went first, so a mall of $3.8M for $6K a week landed on the desk. Now a café or restaurant has to pay back in a year and a half, an upgrade in a year, a new city in two, a building or hotel in five (`HURDLE_WEEKS`). At the usual prices no building or hotel does (the best take eight to ten years), so those only come by when one is really cheap; buying them yourself stays as it was.
- The plan that brings the most in two years goes first, ranked by its real numbers, so a plan does not win by the advisor's own mistake. A kind counts for half each time it was in the last six plans. A plan must also bring something the group notices: 0.001% of its worth a week, at most $2.5K (`leastGain`).
- Better advisors see through a bad plan: how far the real payback may miss the bar is `slack` (junior 3×, senior 1.6×, Chief 1.2×).
- Measured by saying yes to everything for 32 weeks in three saved games: weekly profit $642K instead of $610K, $4.5M instead of $2.6M, $436K instead of $360K, for $8M, $12M and $10M instead of $69M, $54M and $18M. Improving buildings you own was tried as a new kind of plan and left out: after upkeep and missed rent it takes five years or more.
- The desk card shows "Paid back in" instead of how sure the advisor is. Old plans that miss the new bar leave when a game is opened.
- **The headhunter looks at what the company is worth** (`execLevel`). Everyone got people around 60, with one café or a billion. Now it runs from 30 and up at $1M to 85 and up from $500M, on a log scale. A shortlist far under your level is cleared and filled again, also when an old game is opened. Pay still follows skill only. Three people on one list never share a name or a story.
