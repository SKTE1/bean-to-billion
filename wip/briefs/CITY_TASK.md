# Rules for building one city (short version)

Token budget is tight: at most about 45 tool calls, one contact sheet per round (ImageMagick montage/convert), three or four rounds. Start each command with `cd <your worktree>`. Never touch other worktrees or /home/user/bean-to-billion, never push, no network, no new packages, no other agents. Pictures never go into the repository.

Read only: docs/CITY_AND_UI_GUIDE.md (sections 1–6), swarm/CITY.md (next to this file, including the table and the remarks at the end), the paragraph about your city in the brief you were given. Finished examples: packages/plan/src/cities/brussels.ts, packages/city/src/{styles,layers,monuments}/brussels.ts and the same for new_york; helpers: monuments/shapes.ts, styles/types.ts, plan/src/types.ts, method signatures in city/src/mesh.ts.

Your files, for your city only: packages/plan/src/cities/<city>.ts, packages/city/src/styles/<city>.ts, layers/<city>.ts, monuments/<city>.ts. Not yours: buildings, ground, props, renderer, traffic, streets, shore, bridges; generate.ts only if you must, with all other plans identical.

The owner looks closely. He objected to: bare rectangles under monuments (round or fitting forecourts, same ground as around it), parks that cut through streets like a pasted picture (`fit: true` for parks with a `poly`, paths end at the surrounding street, boulevards end at the park edge). Every city needs its own style also in ordinary streets, height, density and roofs. The first screen is a postcard. Vehicles, boats (`boatLanes`), night light, bridges and quays are drawn by the shared code from your spec and style. Own original design, no lettering, no real logos.

Limits: first screen under 350k triangles, whole map under 900k, `generate()` near 120 ms.

Commit after each good step (a cut-off can come without warning), messages ending with exactly:
Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01UxzeNLKfxR9voBHWQB41bY

Done = `node tools/check.mjs plan city` passes, everything committed, and these pictures in the show folder you were given: day.png and night.png (first screen, 390 × 844, dpr 2), map.png (1300 × 900, zoom 0.42, dpr 1), detail.png (800 × 800, best monument, zoom 1.2). Report in at most 80 words: done, still weak.

Learned from the finished cities: big halls next to the main monument look plain, so avoid large hall lots on the first screen; keep `generate()` fast from the start (measure it; Paris and London ended at 260 ms because of costly custom work on lots and curves); lit monuments should not look flat at night. A commit called "Work in progress" on your branch is the lead's backup of your own files: fine, carry on.
Also: the plan tests check that no bridge ends in the water. Keep the main sights inside the middle 80 % of the first screen's width (390 px).
