# Investing, boards and net worth — design (draft for approval)

Based on how the player described the genre reference (Grounds Up) and on the player's own screenshots. We borrow **mechanics** only. Names, art, texts and numbers are all our own.

## 0. Money flows: Wallet and Net worth
- **Wallet** is the player's own money: the holding's cash. Dividends from your companies land here. All investing in startups, shares and funds is paid from here.
- **Net worth** opens from the avatar button at the top left:
  - The total, with its change this week, and a donut chart with one slice per company or asset.
  - **Your companies**: value, your %, the change since last week and last week's profit. A ring around each logo shows your stake.
  - **Your money**: Wallet, bank debt, and interest last week.
  - **Your other holdings**: listed shares and startups, each with stake, cost, value now, gain or loss as $ and %, a "meeting waits" badge, and "locked until an exit" for startups.
  - Later: a **rich list** (our own fictional tycoons) and **last week's results**.

## 1. Boards — one system for everything
Every company with outside shareholders has a board. That covers your own company once investors join or it lists, startups, and listed companies.

- **Seats.** A startup board has 5 seats and a listed company 7. Your seats follow your stake: 1 seat from 10% (startup) or 5% (listed), more as the stake grows, and at 50% you hold the chair and control.
- **Directors.** The other seats belong to named directors, each with a leaning ("wants the biggest gain", "follows the numbers", "backs the CEO", "careful with cash", "likes a deal"). How they lean on each item is shown openly.
- **Meetings.** Each company meets once a quarter, staggered over the weeks. A meeting has **1–3 decisions** and waits **3 weeks** for you (special meetings wait 2). If you don't vote, the board decides without you.
- **Special meetings** come in between when something big happens: a buyout offer, a down round, a CEO who quits.
- **A decision** has the question, 2–3 facts (numbers from the company), and 3 options. Each option has a short hint tied to the meters, such as "could lift Traction, may burn cash". Then the vote: you and the directors with thumbs up or down; a majority of seats wins, and a tie goes to you.
- **"Let the board vote without me"**, per company or for all of this week's meetings. Your seats then vote with management.
- **Add an item.** You put a proposal on the agenda yourself.
- **Results**: after each meeting a news line appears, the meters move, and the valuation or share price reacts. Trading in that company is paused until the news is out.

### Decision pool
Each item comes up only when it fits. Management proposes 1–3 per meeting, and you may add one more yourself (**Set the agenda**). In the picker, each item shows the reading it rests on, for example "Cash: 41 weeks (good)".

**Every company**
| Item | Options | Moves |
|---|---|---|
| Price | +X% / −X% / keep | margin ↔ customers |
| A new city or market | go now / one test site / wait | growth, cash |
| A partnership | sign a year / try one city / no | customers, margin |
| A star hire (CTO, COO, CMO…) | the star (costs ~1% in shares) / promote from inside / no hire | team, cash |
| Shares for the team | 3% / 1% / none | team, dilution |
| Pay rise or bonus | +5% raise / one-off bonus / no | morale, cash |
| Cut the burn | deep cuts / trim / hold on | cash ↔ team |
| Buy a rival | full bid / low bid / no | market, cash |
| Raise money | invite investors / bank loan / not now | cash, dilution |
| Pay down debt | all of it / half / keep it | interest, cash |
| Dividend | pay X / pay half / reinvest | your Wallet |
| Marketing push | big campaign / small / no | brand |
| Quality | better beans or materials / cheaper / keep | quality ↔ margin |
| Opening hours or capacity | longer / shorter / keep | sales ↔ cost |
| Research project | fund A / fund B / not now | product |
| Close the weakest site | close / give it a quarter / keep | cash |
| Replace the CEO (*special*) | new CEO / a coach / keep | team |
| The CEO or founder wants to leave (*special*) | bigger package / let go, promote / hire outside | team |
| A takeover offer (*special*) | sell / ask 25% more / not yet | exit |
| Ask the bankers for offers | sound out buyers / quietly / no | exit |

**Startups only**
| Item | Options | Moves |
|---|---|---|
| Pivot | new direction / small turn / stay | product, traction reset |
| The next million (a big customer or contract) | go for it / careful pilot / no | traction ↔ runway |
| A bridge loan | take it / smaller / none | runway |
| Call the next round early | now / in a quarter / wait | runway, valuation |
| Open source or a free tier | yes / limited / no | traction ↔ revenue |
| A government grant | apply (slows the team) / no | runway |
| Hire a sales team | 10 people / 3 / none | traction ↔ runway |
| Move to a cheaper city | move / remote team / stay | runway ↔ team |
| Lawsuit from a rival (*special*) | fight / settle / license | cash, product |
| Down round (*special*) | accept / bridge from insiders / shut down | runway, dilution |

**Listed companies only**
| Item | Options | Moves |
|---|---|---|
| Share buyback | buy back X% / half / no | share price |
| Raise money with new shares | 10% / 5% / no | cash, dilution |
| Dividend policy | raise / keep / cut | yield, cash |
| Split the company (spin-off) | spin off / sell unit / keep | value |
| Guidance for next year | bold / careful / none | price swing |
| Activist investor wants seats (*special*) | give a seat / fight / buy them out | board |
| List on the exchange (your own company) | list 15% / 25% / not yet | needs a minimum value |


**Your own company** follows the same system:
- A dividend is only possible through a board decision. You add it as an item ("Add an item → Dividend") and the board votes. As long as you own 100% you hold every seat, so it passes, but it still waits for the meeting.
- Opening a new city, a buyback after a listing, and raising capital all go through the board the same way.

## 2. Startup hub (Rounds and Boards tabs)
- **Startups** each have a fictional name, a sector, a one-line pitch, a founder, and a risk profile ("steady growth, low risk" or "moonshot").
- **Five meters (0–100)**: Team, Product, Market, Traction, Runway (in weeks of cash). They change every quarter, through board decisions and with some luck.
  - The **valuation** follows the meters, the sector and the round.
  - Strong meters lead to higher rounds and a better exit. Runway at 0 with no new money means the startup goes bust.
- **Rounds**: Seed → A → B → C → … Each round raises about 15–25% at a valuation based on the meters.
  - **Demo day** comes once a month, with 2–3 new startups and their rounds.
  - **Packages**: 5% or 10% for a fixed amount. A round closes after 4 weeks.
  - **Keep my share**: a reserved slice that keeps your % as the round adds shares. As the lead investor you may take up to twice as much.
- **Locked until an exit.** You cannot sell a startup stake. It pays out when the startup is sold (a buyout offer at a special meeting) or lists on the stock market.
  - Exit bonus: +20% for a package from an early round, +10% for a stake of 10% or more, +20% for 20% or more.
- **Boards tab**: meetings waiting for you on top, then "Your boards", each with %, seats, valuation now vs the last round, and the five meters.
- **Company page**:
  - Pitch, valuation now vs the last round, and the round that is open.
  - **Your seat**: votes, your voting record, and "on the way to control" up to 50%.
  - The next meeting, with Add an item and the auto-vote toggle.
  - **How it is doing**: a radar of the 5 meters with their change this quarter.
  - **The money**: valuation, runway, rounds closed (2 of 4), funding so far, the top holders, and Invest.

## 3. Investment bank (Market, Listing and Boards tabs)
- **Market**:
  - About 30–40 fictional listed companies, filtered by sector (Coffee, Food, Retail, Hotels, Tech, Finance…). Your listed rivals are among them.
  - Each card shows the price and its change this week with a sparkline, market value, the 52-week range, dividend yield, P/E, the top holders, and **Trade** (buy or sell).
  - The market line shows the average P/E and a base rate.
  - Prices change weekly, from earnings vs expectations, sector trends, the economy, board decisions and noise.
  - **Rule**: at most 15% without a board seat. A seat comes into force at the next meeting, and after that you can keep buying.
  - **Control at 50%**: you hold the chair and every agenda. Then you can **merge** the company into your group, where it shows up as a "merged company" under Your companies.
- **Listing**: take your own companies public.
  - The first listing sells 10–25% to the public. Later you can offer 5–20% more.
  - Every quarter the company pays the public its share of the profit, which lowers the cash flowing up to your Wallet.
  - Fund managers can't list, and a property developer can't list until it has rental income.
- **Boards**: as in the startup hub, but with 7 seats.

## 4. Fund manager (a company of your own, later)
- You found a fund company, which raises **funds** from outside investors (pension funds and trusts with a character: Patient, Steady, Partner). Your company puts in 5–20% itself.
- **Earnings**: a management fee per week (2% a year) plus a share of the gains (20% above the money paid in).
- **A fund's life**: it buys for a set time (about 2 years), then sells its stakes as they exit (about 3 more years) and pays back. Fund I → II → III: your record sets the size of the next one.
- **Settings**:
  - what it buys: startups, listed companies or both;
  - risk: risky, balanced or safer;
  - the share of the fund put to work;
  - the least kept invested;
  - how fast it buys;
  - fund on or off;
  - extra money of your own;
  - close the fund.
- **Buys passively**, using the same rounds and shares you see: mostly packages in startups you also back, and listed shares near fair value. Its stakes **count toward your seats**.
- **Tabs**: Fund, Holdings (the stakes per fund) and Record (standing with investors, good exits, best result, sale value, the money, the investors).

## 5. Build order (each step playable on its own)
1. **M5a — Net worth and boards for your own company.**
   - Wallet, the Net worth screen with the avatar button, your companies and money.
   - Board meetings on your own company with directors, voting, Add an item, and the dividend only through the board.
   - This replaces the current Owners tab. Existing investors become shareholders with board seats.
2. **M5b — Startup hub**: startups with 5 meters, demo day, rounds and packages, Keep my share, startup boards and special meetings, exits.
3. **M5c — Investment bank**: the market with prices, dividends and trading, seats and control, merging, and your own listing.
4. **M5d — Fund manager**: funds, settings, passive buying, Record.

Then on to the original M4d: insurance and legal, plus statistics. CEO wealth is covered by Net worth.

The old sector milestones (restaurant, real estate, hotels, AI) move after this.
