# Brief: the buildings of the game

You model everything the game itself puts on the map except cafés, restaurants and rivals (the café builder does those).

**Your files**: `packages/city/src/models/sites.ts`, `estate.ts`, `standin.ts`, `layers/game.ts` (façades and emblems for these models, at most ten tiles), new files next to them. Everything in `packages/city/src/models/` except `cafe.ts`, `interior.ts` and `types.ts`.

The present models are boxes with a sign. Each new one must be recognisable by its shape at normal zoom (a page about the bank shows the bank large at the top: it has to be beautiful close up too), fit any city (take walls, trim, roofs and plants partly from `c.style`), look right on lots from about 1.9 × 1.9 to 4.6 × 4.4, and glow nicely at night. Forecourts, steps, trees, benches, flags, parked bikes and cars on the lot make them alive.

*Ten sites*
- `office`: your own head office. Warm stone and glass corner building of about seven floors with a copper coffee-bean emblem that glows, roof terrace with trees, a small café terrace in front. The pride of the player.
- `bank`: temple front with columns, pediment with a coin, copper-green dome, broad steps.
- `exchange`: long colonnade, glass barrel hall behind it, a light band running around, two flags, a small golden bull or bean on a pedestal.
- `hub`: startup campus of stacked coloured boxes around a yard with outside stairs, roof gardens and a little rocket.
- `fund`: slim dark glass tower with cut-off corners and a warm crown of light.
- `law`: court house with steps, portico, round drum and lantern, scales as emblem.
- `dining`: market hall of brick and glass with long awnings and set tables.
- `property`: white stepped terraces full of plants, with a key as emblem and a scale model of a city block under a glass roof.
- `hotels`: grand hotel with corner domes, awnings, flags, red-carpet entrance, fountain.
- `ai`: round white laboratory with a glowing teal ring, dish antenna, server wing with fans, quiet garden.

*Property*
- `to_let`: an ordinary shop unit of this city with empty, papered windows and a green board with a key: "free to rent" at a glance.
- `land`: fenced plot with grass, sand heap, stakes and a sign board. `for_sale`: the building with a sale banner.
- `building` (`look` = `residential`, `office`, `mall` or `retail`, `floors` from the game, 1–40): balconies and roof gardens for homes, glass and stone for offices, a mall with skylight, entrance hall and parking. Four or five variants per kind by seed, and clearly "yours" by a small flag or emblem in the accent colour.
- `hotel` (`look` = stars `"1"`…`"5"`): from a friendly pension to a palace with pool deck; `floors` from the game.
- `construction` and every `progress` below 1: a helper that shows any building growing: pit with excavator, concrete skeleton rising floor by floor, scaffolding with nets, façade almost done; tower crane from three floors, site cabin, pallets, fence. Export it from its own file `models/works.ts` as `works(b, c, finished: ModelFn)`, so that others can use it; the café builder will.
- `roastery`: brick hall with saw-tooth roof, chimney, silos and sacks. `datacenter`: low, few windows, roof fans, thin lines of blue light.

Test all in `packages/city/test/models.test.ts` (footprint, triangles, broken vertices). For pictures put models on lots with `objects` (see the guide), in several cities, sizes, floors and progress steps; make contact sheets with ImageMagick `montage`.
