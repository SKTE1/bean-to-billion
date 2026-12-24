# Brief: the institutions and companies

You redesign the pages of everything the player visits outside the own cafés, the bank and the office.

**Your files**: in `packages/app/src/places/`: `ExchangePlace.tsx`, `HubPlace.tsx`, `FundsDept.tsx`, `LawPlace.tsx`, `DiningPlace.tsx`, `HotelPlace.tsx`, `PropertyPlace.tsx`, `AiLabPlace.tsx`, `LandPlace.tsx`, `AgencyPlace.tsx`, `LockedPlace.tsx`; `src/css/pages.css`, `packages/city/art/pages.json`, new files for these parts. Not yours: the shared parts in `components/` and `ui/` (the theme builder redraws icons, portraits, cards and board sheets at the same time under the same names; use them by name).

- **Exchange**: market at a glance (index, risers and fallers), your holdings with result, list by sector with small charts, page of a company with chart (`ui/LineChart.tsx`), key figures, what they do, buying and selling with a clear preview, going public.
- **Startup hub**: startups as cards with stage, what they need, runway, your share; page of one startup with its story, numbers, board and your options.
- **Fund house**, **law and insurance**: what you have, what it costs, what threatens, what you can do.
- **Restaurants**, **hotels**, **property**: overview of the company (result, places, what needs attention) and the page of one place, plus founding, buying and building. The map strip already shows the building at the top. New restaurant: concept, kitchen and decor as clear choices with effect. Hotel design and building: the choices (stars, floors, rooms, extras) with a drawing that grows along (own SVG or CSS).
- **AI lab**: people, computing power, models and deals as a clear story.
- **Land** and **agency** (lists of what is for rent and sale): compare quickly: price, size, people passing, what suits; sort and filter; tap to go there.
- **Locked** pages: a promise, not a refusal: what it will bring and what you need for it.
- For each page: first the state in one look, then what you can do, then details. Fewer words, more structure; explain a term the first time in half a sentence. One strong picture or chart is better than five tables.
- Pages without a spot on the map can use a picture (`art`, listed in `packages/city/art/pages.json`); most have a spot, so few pictures are needed.
- Icons by name instead of emoji (`<Icon name=… />`; an emoji from the engine may be passed as name too), `<Portrait>` for people (chefs, founders, researchers, lawyers), colours only by variables, light and dark.
- Every function that is there now must remain, with the same decisions to the engine. No changes in the engine.

Check everything with `y7.json`, `y4.json` and a new game (locked pages, first steps), in both themes, at 375 × 667 and 393 × 852 and 430 × 932.
