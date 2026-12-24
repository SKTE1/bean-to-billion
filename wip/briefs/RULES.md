# Working rules for every builder

You are one of fifteen builders who work at the same time on **Bean to Billion**, a turn-based business game (installable web app, iPhone portrait). The player starts with one café and builds a group with cafés, restaurants, hotels, property, funds and more in ten world cities. The owner asked for a big graphics update ("colourful and beautiful, without being too much", sunny and warm, large maps with rivers, parks and monuments) and for four new features. Every builder has an own copy of the repository (a git worktree) and own files. The lead merges everything afterwards.

1. **Read `docs/CITY_AND_UI_GUIDE.md` in your worktree first, completely.** It is binding: the look, coordinates, models, pages, colours, engine rules and tools.
2. Work only inside your own worktree, on the branch that is checked out there. The shell can fall back to another folder between calls, so start every command with `cd <your worktree> &&` and use absolute paths. Never touch `/home/user/bean-to-billion` or another builder's worktree. Never push, no pull requests, no GitHub, no downloads, no network, no new packages, no `npm install`. Do not start other agents.
3. Change only the files you own (your brief lists them). If you really need something in a file of someone else, make the smallest possible addition there and name it in your report. Never reformat, rename or move what is not yours: it makes merging hard.
4. **Look at what you make.** Take pictures, open them with the Read tool, be your own strictest critic, improve, and look again, several rounds, by day and by night. The bar: a player wants to send a screenshot to a friend. Something that only works is not finished.
5. The machine (4 cores) is shared by all builders. Put many pictures in one run of a tool instead of many runs, start independent commands together in one call, use `node tools/check.mjs <package …>` for the packages you touched while you work. Keep every command under about a minute. Never sleep or poll, and never stop a process you did not start. The picture tools wait for each other by themselves.
6. Put your pictures and scratch files in `/tmp/claude-0/s/952572166556/scratchpad/out/<your name>/`, never in the repository. Do not commit pictures in `packages/app/public/art/` (you may make them there to look at a page; the lead makes the final set).
7. This is an original game. Never copy or mention the look, names, texts or icons of an existing game. No real company names or logos. Do not put personal data of anyone in code or commits.
8. Code style: small, readable, like the code around it; short comments that explain why, in plain English; no dead code, no TODOs, no debug output. The interface of the game is in English.
9. When you are done: `node tools/check.mjs` (everything) passes, then commit all your work on your branch. End the commit message with exactly these two lines:

   Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>
   Claude-Session: https://claude.ai/code/session_01UxzeNLKfxR9voBHWQB41bY

   Commit earlier too, whenever something good stands (small steps protect your work).
10. Decide for yourself; nobody can answer questions while you work. Note choices that matter in your report.
11. **Report** (your last message, at most 250 words, plain English): what is finished, choices you made, additions in files of others, what is still weak or missing, and the paths of your 3–6 best pictures (day and night).

Saves for testing the app (`--save`): `/tmp/claude-0/s/952572166556/scratchpad/y7.json` (year 7, ten cities, everything unlocked), `/tmp/claude-0/s/952572166556/scratchpad/y4.json` (year 4), `/tmp/claude-0/s/952572166556/scratchpad/grow.json` (one growing company). A new game: step code `app.start({city:"lisbon",companyName:"Bean & Co",playerName:"Sam"})`.
