# Building a city

You make complete cities: layout, colours, façades, street character and three monuments each. Somebody who knows the real city must smile and recognise it within a second; somebody who does not must find it beautiful.

**Your files** for each of your cities: `packages/plan/src/cities/<city>.ts`, `packages/city/src/styles/<city>.ts`, `packages/city/src/layers/<city>.ts`, `packages/city/src/monuments/<city>.ts`. The present versions are borrowed from Lisbon (only Lisbon has a first layout and palette of its own).

**Order of work**
1. *Layout.* Think of the real map: where is the water, which way does the river bend, where are the big parks, the hills, the famous boulevards, the towers, the old centre? Compress it to 104–124 × 130–150 units, turned so that the best sides face the viewer (lower left and lower right). Write two or three lines about the idea at the top of the file. Render the whole map and the first screen, and iterate until the map reads well at a glance: clear water, clear parks, a skyline in the right place, a few long lines. Use `finish()` for special shapes.
2. *Style.* Palette, façades (at most six new tiles per city), roofs, `touch`, `props`, `vehicles`. Give districts different characters within one family of colours.
3. *Monuments.* Three per city, ids in `packages/plan/src/types.ts` (`LandmarkId`), names in `packages/engine/src/monuments.ts`. Each: right silhouette and proportions, three to five features people know it by, good materials, its own base (steps, garden, water, square), and a beautiful evening light with `glow`. Bigger than life, readable at normal zoom, rich when you zoom in. 2,000–9,000 triangles.
4. *Look.* Per city: whole map, first screen (390 × 844), every district at zoom 1, every monument at zoom 1 and 2, by day and by night. Repair everything ugly.

**Typical faults to hunt**: flickering surfaces that lie in the same plane, floating or sunken things, roads that end in the water or run into a park wall, trees on streets, half empty blocks, bare brown or grey patches, monuments hidden behind towers, holes where a surface is wound the wrong way, bridges that do not reach the bank or do not line up with a street, colours that shout.

**Limits**: the tests in `packages/plan/test` and `packages/city/test` must pass. `generate()` under about 120 ms, first screen under 350k triangles, whole map under 900k.

**Shared code.** Another builder improves the ordinary buildings, streets, bridges, trees, water, light and traffic at the same time, and another one models the company sites (bank, office…). So do not compensate for their stand-ins, and do not change `buildings.ts`, `ground.ts`, `props.ts` and the like. If the generator really cannot do something you need, add it to `packages/plan/src/generate.ts` behind a new optional field in the spec: the plans of all other cities must stay exactly the same.

# How high and how dense: every city another silhouette (wish of the owner)

The owner wants to see at first sight in which city they are, also without monuments: by height, density and roofs. Set `floors` and `pattern` per zone and the roofs per district so that these ten pictures are clearly different. Stay within the row of your city.

| City | Height and density |
| --- | --- |
| Lisbon | dense and low on hills, 2–5 floors, red roofs, one small glass quarter |
| Madrid | compact, 5–8 floors in brick and ochre, a few office towers on the long boulevard, four tall ones at the top |
| Paris | very even, 5–7 floors with zinc roofs everywhere, towers only in one far quarter |
| Brussels | **densely built**, narrow houses of 3–5 floors with gables, close together, courtyards; only **a few tall towers** (one office quarter by the canal, one or two alone) |
| London | brick terraces of 3–4 floors with much green, one cluster of odd-shaped towers, a second small one in the docks |
| New York | **the big city: very many tall towers**, two skylines of 15–45 floors, streets between them like canyons, 5–9 floors in brick elsewhere, low brownstones only across the river |
| Osaka | **clearly Japanese**: dense, small plots, 3–8 floors full of signs and lanterns, curved tiled roofs, wooden houses, temple gates and pagoda in the old quarters, towers around the station |
| Sydney | low terraces and bungalows around coves, one compact cluster of towers behind the quay |
| Dubai | long rows of very tall glass towers along the wide road, a low sand-coloured old quarter with wind towers, open sand in between |
| Los Angeles | low and wide, 1–3 floors, villas and gardens, palms, only one small group of towers |

**Ground under monuments (remark of the owner):** never a bare rectangle around a monument in a park. Give the landmark in the plan the same `ground` as its surroundings (for example "grass") and draw the forecourt in the model as a round, oval or other fitting shape that joins the paths.

**Park edges (remark of the owner):** a park with a free outline must never cut through streets, squares or houses like a pasted picture. Give every park with a `poly` the option `fit: true` (it then fills whole street blocks and is bordered by streets), let its paths end at the surrounding street, and end boulevards at the park edge.
