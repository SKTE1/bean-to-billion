# Rules for building one part (short version)

Token budget is tight: at most about 50 tool calls, pictures always as one contact sheet (ImageMagick montage/convert), three or four rounds. Start each command with `cd <your worktree>`. Never touch other worktrees or /home/user/bean-to-billion, never push, no network, no new packages, no other agents. Pictures never go into the repository.

Read: docs/CITY_AND_UI_GUIDE.md (the sections for your part) and your brief next to this file. Original design only: no other game, brand or real logo, no lettering in 3D. Game text is simple English, integer cents, deterministic engine, old saves keep loading.

The owner looks closely and dislikes: pasted-looking rectangles, plain boxes, clutter. Colourful and beautiful without being too much, sunny and warm, both in light and dark theme, iPhone portrait (375–430 wide) first, with touch targets of at least 44 px.

Commit after each good step (a cut-off can come without warning; commits called "Work in progress" are the lead's backups of your files), messages ending with exactly:
Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01UxzeNLKfxR9voBHWQB41bY

Done = `node tools/check.mjs` passes, everything committed, the pictures you were asked for in the show folder. Report in at most 100 words: done, still weak, changes outside your files.
