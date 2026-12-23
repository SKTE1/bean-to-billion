# Brief: the map screen

The map is the home screen of the game: the player looks at it more than at anything else. You own how it feels and what lies on top of the 3D city.

**Your files**: `packages/app/src/map/*`, `src/css/map.css`, `src/css/hud.css`, `src/screens/GameShell.tsx`, `packages/city/src/gestures.ts`. The renderer (`packages/city/src/renderer.ts`, `camera.ts`) belongs to the street-life builder: use its public methods; if you miss one, add it as a small separate method.

What is there: `CityMap.tsx` (renderer, simple round pins as HTML, live strip above an open page), `scene.ts` (pure: what stands where, which pin, `spotOf`). It works; now make it excellent.

1. **Markers with an own design**, clear on every city by day and night: your cafés, restaurants, hotels and buildings; places to rent (normal and prime); land; buildings for sale; the ten company sites; monuments; rivals (small, in the chain's colour). At a glance you see what is yours, what earns or loses (last week), what needs attention (badge), what opens soon (weeks left). They stand on the roof of their building (`topOf`), have a pressed state, a tap area of at least 44 px and never hide each other: when they would overlap, the important one wins or they join in a group with a count that zooms in when tapped. Few when zoomed out, more and with names when zoomed in; district names when far out. Not a forest of pins: the city must stay visible.
2. **Finding things**: a compact filter (everything, mine, to rent and buy, rivals, sights) and a button that shows the whole city and brings you back. Remember the choice.
3. **The bars on the map**: top left the player (portrait) and the company with the cash of the group and last week's change; top right the week button, clearly the main action, with waiting decisions and a calm busy state; bottom the city button (flag, name, how many cities) and settings. Light and dark, safe areas of the iPhone, 375 px wide screens, long company names, amounts in billions. Keep every function that is there now (net worth sheet, meetings badge, skip-week question, game over).
4. **Touch**: drag with natural glide, pinch around the fingers, double tap to zoom in, wheel and trackpad, a tap that never fires after a drag; soft resistance at the map edge; no page zoom or text selection in Safari; correct after `pointercancel`. Test with simulated touches in Playwright.
5. **Loading**: load the 3D part (`@b2b/city`, three.js) lazily with `import()`, so that the title screen starts fast; show a calm placeholder in the colour of the city until the first picture; when WebGL does not work, a tidy list of all places instead of an empty screen. In idle time after loading, prepare the plans of all open cities (`planFor`), because the weekly turn needs them; never block the main thread for more than about 50 ms at once.
6. **The live strip** above a page: opening and closing must feel like one movement; after closing you are back where you were; pages about another city show that city; also right after turning the phone or resizing.
7. **After a purchase** (new café, restaurant, building, plot, hotel) the map flies to the new place and marks it for a moment with a small celebration that does not get in the way.
8. Keep the rules about which institution is visible in which city (they are in `scene.ts`).
9. While moving the map no React rendering and no layout work: move one layer, update the zoom in one variable. Check with 150 markers (`y7.json`, city Osaka).

Put the pure logic (which markers show at which zoom, grouping) in own files with tests: add `vitest` tests for the app in `packages/app/test/*.test.ts` (a `test` script in `packages/app/package.json` and the app in `tools/check.mjs` are yours to add).
