# Brief: the week report

After every week the player reads what happened. The owner asked for a richer report: stock market risers and fallers, an agenda of what is coming, and how well each manager and executive did.

**Your files**: engine `digest.ts` with tests; app `components/WeekReportSheet.tsx`, `src/css/report.css`, new files in `src/components/report/`. If the digest needs a fact that the engine does not keep yet, store it in your own optional field in the save (`ensureFeatures` in `features.ts` may call an `ensureDigest`).

1. **`weekDigest(prev, state, report)`** (pure, small enough to keep in the report): 
   - *Market*: the biggest risers and fallers on the exchange with the reason if the game knows one, and how your own shares did.
   - *Agenda*: everything known that is coming in the next weeks: openings, works that finish, board meetings, loan payments and ends, central bank meetings, research that finishes, offers and deals that run out, leases that end, hearings, investor deadlines, salaries of contracts that end. Sorted by week, with what it is about, how much money, and which page to open.
   - *People*: per manager (store managers, general managers, head chefs, growth manager) and executive (CFO, COO, CMO, CHRO, counsel…) what they did this week and what it brought against what they cost, compared with the week before, with a fair mark (for example 1–5) and one line of reason ("cut waste from 9% to 4%", "two cafés still understaffed"). Honest: also bad weeks. Look at `duties.ts`, `execDuties.ts`, `execs.ts`, `managers.ts`, `growth.ts` to see what they really do.
   - *Places*: best and worst café, restaurant, hotel, building of the week and why; records ("best week ever"); what changed most in the result compared with last week, in plain words.
2. **The report itself**: first the feeling (how did it go: result, change, cash, the one or two reasons), then the story, then details for who wants them. Sections: result with a small chart of the last weeks, what stood out, newspaper, market, your people, agenda, all companies and cafés with their numbers. Good to read in ten seconds and good to study for five minutes. A new player with one café gets a short, friendly report; a year-7 group with 80 cafés a clear one, not a list without end (group per city or company, open further when tapped).
   - Our newspaper is now called "The Daily Roast" (rename "The Morning Ledger" everywhere). Give it the look of a real little paper with an own design: headline, picture of the city (`<Art name="city-…" />`), short stories. Keep the news the engine writes; choose the most important as headline.
   - It was always dark; it must now follow light and dark like all pages, in the style of the guide.
   - Tapping a café, person, share or agenda item opens its page. Keep every function that is there now (event pop-up order, closing, going on).
   - Appears smoothly: numbers count up quickly, sections follow; nothing makes the player wait.
3. Old saves without a digest, first week, week with a bankruptcy or a loss, no shares, no managers: everything must look right. Write tests for the digest with the test helpers (`packages/engine/test/helpers.ts`) and check that it takes less than about 15 ms for `y7.json`.
