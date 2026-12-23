# City and UI guide

How the 3D cities, the pages and the newer game features are built, and how they should look.

## 1. The look

**A sunny city, and the same city by lamp light.** Warm low sun, long soft shadows, coloured façades, terracotta and green roofs, clear water. At night: deep blue, lit windows, warm pools of light. Colourful, but never loud.

- This is our own look. Do not copy the look, names, texts, icons or layout of any existing game.
- Quiet next to busy. A dense block needs a park, a square or water beside it. Large surfaces stay calm (one colour, little texture); strong colours are for small things: awnings, doors, signs, boats.
- One family of roofs and walls per city. Somebody who sees one screen should know which city it is.
- No pure white and no pure black: whites are `#f7efe0`-like, darks `#2b2f38`-like. Sunlight makes light colours lighter still.
- No lettering on buildings, it is unreadable at this size. Use a sign in a colour, a symbol, a shape.
- Silhouette first. A building must be recognisable from its outline at normal zoom; then add detail for the close-up.

## 2. Coordinates and sizes

- World axes: `x` runs to the lower right of the screen, `z` to the lower left, `y` up. The camera looks from +x +z, 37° down. **Only the top, the +z side (lower left) and the +x side (lower right) are ever visible**: spend no triangles on the back.
- Screen axes on the ground: `u` = right, `v` = towards the viewer. City specs are written in `[u, v]`, `[0, 0]` = middle of the map. Convert with `uv(x, z)` and `xz(u, v)` from `@b2b/plan`.
- At normal zoom a phone shows **19 units in u and 68 units in v** (the ground is foreshortened). Zoom runs from 0.42 to 2.6. One unit is 20 CSS pixels wide at normal zoom, 53 at the closest; nothing smaller than about 0.03 units can be seen.
- Heights: floor `FLOOR` 0.30, ground floor `GROUND_FLOOR` 0.36, sidewalk `CURB` 0.06. A house is 1.2–2 units high, a tower 3–6, a street 0.95 wide, a car 0.42 long, a tree 0.9 high, a person about 0.12.
- Monuments are the heroes: larger than life, 2.5–14 units high.

## 3. City plans (`packages/plan`)

`src/cities/<city>.ts` holds a `CitySpec` (see `src/types.ts`; every field is explained there): map size, street grid, water, islands, zones (districts), parks, areas (squares, beaches, docks), boulevards, bridges, monuments, props, boat lanes. `generate()` turns it into streets, blocks, lots, trees and lamps. The same spec always gives the same plan; nothing here may use `Math.random` or the clock.

- `finish(draft)` in a spec is for what only that city needs: a star of avenues, piers, a palm-shaped island, a row of beach umbrellas. It may add, move or remove anything. Prefer it over changing `generate.ts`.
- Prop kinds that start with `x_` belong to one city; its style file draws them.
- Size: 104–124 wide, 130–150 high. Water plus parks together 25–45 % of the map.
- **The first screen is a postcard**: around `start` you see a monument, water or a park, and busy streets with cafés. Spread the other monuments and sights so that every direction is worth scrolling to.
- Tall things hide what is behind (above) them. Put towers towards the top of the map or beside the view, low streets in front, and never a tower right below a monument.
- Every district needs at least 45 playable lots and 8 big ones; all ten company sites must find a place. The tests check this. `npx tsx packages/plan/tools/stats.ts paris` prints the numbers.

## 4. City styles (`packages/city/src/styles/<city>.ts`)

`CityStyle` (see `types.ts` there): wall colours, windows and roofs per district, tower materials, ground colours, leaves, water, sun and sky. Three hooks for the city's own character:

- `touch(b, lot, {w, d, h}, r)` runs after every ordinary building: chimney pots, water towers, neon signs, stoops, balcony plants. Cheap things only (it runs ~900 times), and not on every building.
- `props` replaces how a prop looks in this city or draws an `x_…` prop.
- `vehicles` lists what drives there.

Own façades, roofs and pavements go in `packages/city/src/layers/<city>.ts` (names start with `<city>_`). `layers/tile.ts` explains the brush, `layers/base.ts` has examples: a tile is 128 × 128 px and shows one window bay × one floor, or 1 × 1 unit of roof or ground. `tint` areas take the colour of the building, `solid` areas keep their own; `glow` lights up at night. At most six new tiles per city.

## 5. Models

A model is a function `(b: MeshBuilder, c: ModelCtx) => void`: origin in the middle of the lot, front towards +z, ground at y = 0, inside `c.w × c.d` (small overhangs up to 0.4 are fine). `src/mesh.ts` documents every shape:

```ts
b.paint("#f3c98b", "win_classic").box(0, 0, 0, 1.6, 0.96, 1.4, { floors: 3, bay: 0.42 }); // walls with 3 floors of windows
b.paint("#d4744a", "tiles").hip(0, 0.96, 0, 1.6, 1.4, 0.5);                               // hip roof
b.paint("#fbf1df").cyl(0, 0, 0, 0.1, 1, { seg: 10 });                                     // column
b.push().move(0, 1, 0).turn(Math.PI / 4).scale(1.2) /* … */ .pop();                       // transform
```

- `paint(colour, layer)` first, then shapes. `glow(0..1)` after `paint` makes it shine at night, `sway(0..1)` lets it move in the wind.
- `box` (with `taper`), `prism` (any outline), `cyl`, `lathe` (turned profile), `dome`, `ball`, `surface` (curved sheet), `beam`, `tube`, `gable`, `hip`, `parapet`, `awning`, `archway`; `quad`/`tri` are anti-clockwise seen from outside.
- Ready-made parts in `buildings.ts`: `shell` (walls with a street side and plain sides), `flatRoof`, `parasol`.
- Use `c.seed` with `new Rand(...)` for variation, never `Math.random`.
- Budget in triangles: an ordinary building 60–300, a game model up to 2,500, a monument 2,000–9,000 (16,000 is the hard limit in the tests).
- Night matters as much as day: let entrances, signs, crowns and monuments glow.

| Model | What it gets |
| --- | --- |
| `office`, `bank`, `exchange`, `hub`, `fund`, `law`, `dining`, `property`, `hotels`, `ai` | the ten fixed sites |
| `cafe` | `look` = exterior style, `progress` while it is being built |
| `restaurant` | `look` = concept; `rival`: `accent` = colour of the chain |
| `building`, `for_sale` | `look` = kind of building, `floors`, `progress` while building |
| `hotel` | `look` = stars as text, `floors`, `progress`; `land`, `to_let`: nothing |

`CityRenderer` (`renderer.ts`) draws one city: `setCity`, `setObjects` (rebuilds only what changed), `pick`, `flyTo`, `focus`, `setBand`, `topOf`, `onView`, `onBuilt`, `setTheme`, `start`/`pause`. It is built for phones: one material, one mesh per map tile, 30 pictures a second at rest. Do not add materials or lights, or separate meshes per building.

## 6. Looking at your work

Always look at the pictures you make, by day and by night, from far away and close up.

```sh
# The city. "at" = monument, site, district or lot id. One run can make many pictures: list them all, the city is built once.
node packages/city/tools/shot.mjs out/a.png '{"city":"paris"}' out/b.png '{"city":"paris","theme":"dark","at":"iron_tower","zoom":1.4}'
# The whole map in one picture, and one model on a lot
node packages/city/tools/shot.mjs out/all.png '{"city":"paris","w":1300,"h":900,"zoom":0.4,"u":0,"v":0}'
node packages/city/tools/shot.mjs out/m.png '{"city":"paris","at":"b20.1","zoom":2.4,"w":500,"h":500,"dpr":2,"objects":[{"id":"x","lot":"b20.1","model":"hotel","look":"5","floors":9}]}'
# The app with a saved game; every step is a name with some code
node packages/app/tools/shot.mjs --save game.json --out out --theme dark --size 393x852 map 'bank::app.open({kind:"bank"})' 'rates::tap("Rates")'
# Pictures the app uses (lists in packages/city/art/*.json) → packages/app/public/art/<name>-<light|dark>.webp
node packages/city/tools/art.mjs cities --only city-paris
# Types and tests of everything at once, or of some packages
node tools/check.mjs            # or: node tools/check.mjs plan city
```

## 7. Pages (`packages/app`)

**A page shows the place itself.** `PlaceFrame` leaves a strip at the top where the living map shows the building the page is about (`spotOf` in `map/scene.ts` knows which spot belongs to which page). Under it lies a sheet of paper with the title and the content; the main action sits in the footer. Pages without a spot can pass `art` (a picture) or `hero` (own drawing).

- Colours only through the variables in `styles.css`: `--bg --surface --surface-2 --line --text --muted --accent --accent-text --pos --neg --gold --blue --teal --violet --green --rose --sky --shadow`. Tints: `color-mix(in srgb, var(--blue) 14%, var(--surface))`. Never a fixed colour for text or backgrounds, so that **light and dark both work**.
- Terracotta (amber at night) is for the one main action and for what is selected. Green and red only mean money or good and bad news. A page gets at most one more colour of its own.
- Shapes: cards 16 px radius with `--shadow` and no border, tiles inside a card 12 px, chips and small buttons fully round. 16 px side margin, 12 px between cards.
- Text: titles 23 px bold, card titles 16–17 px bold, body 15 px, notes 13 px, never under 11 px. Numbers in `font-variant-numeric: tabular-nums`. Short sentences in plain English, no jargon without a word of explanation.
- `<Icon name="bank" />` instead of emoji (names in `ui/Icon.tsx`), `<Portrait name={person.name} role="cfo" />` for people, `<Art name="city-paris" />` for pictures. Flags stay emoji.
- Everything you can tap is at least 44 × 44 px. Nothing may scroll sideways, wrap badly or be cut off at 375 × 667, 393 × 852 and 430 × 932. Long names and nine-digit amounts happen: test with a rich save.
- Decisions show what they cost and what they bring before you tap. Say what happened after it (`act` shows a toast).
- Movement is short (150–350 ms) and has a purpose; `prefers-reduced-motion` switches it off.
- One CSS file per part in `src/css/`; `styles.css` holds the variables and the shared classes (`card`, `row between`, `btn primary`, `mini`, `chip`, `seg`, `badge`, `stack`, `small`, `tiny`, `muted`).

## 8. Game rules (`packages/engine`)

- Deterministic and pure: the same save and decisions always give the same result. Money is whole cents (`Cents`). Never `Math.random`, never the clock.
- Newer features live in a file of their own and plug in through `features.ts`: `apply…` (a decision; returns what went wrong or null), `run…` (every week), `ensure…` (fills in older saves, runs on every load). Randomness: `Rng.fromSeed(state.seed, "monuments:" + state.week)`, so that all other numbers stay the same.
- Money moves only through the ledger: `expense(entity, account, amount, ctx.pnlFor(entity))` for weekly costs and `post(entity, [[account, ±cents], …])` that adds up to zero.
- New fields in the save are optional or filled in by `ensure…`; old saves must keep loading (`canLoadVersion`). Schema 32 covers all of this round.
- Where things stand: `lotOf(place)`, `distanceM(a, b)`, `passersPerDay(state, place)`.
- Effects stay believable: a good choice is worth a few percent up to a quarter, never a multiple. Every bonus has a price, and doing nothing must stay possible.
