#!/bin/bash
# finish.sh <city> <branch> "<Name>": merge a finished city, check, push, make the overview picture
S=/tmp/claude-0/s/952572166556/scratchpad; cd /home/user/bean-to-billion
git diff $(git merge-base HEAD swarm/$2)..swarm/$2 | grep -nE '^\+.*(fetch\(|child_process|eval\(|https?://|Math\.random)' | head -5
git merge -q --no-ff -m "Merge $3: own layout, style and monuments

Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01UxzeNLKfxR9voBHWQB41bY" swarm/$2 || exit 1
node tools/check.mjs plan city app 2>&1 | cut -c1-170 | tail -12
git push -q origin HEAD; git status -sb | head -1
cd $S/out/$1; convert \( day.png -resize x900 \) \( night.png -resize x900 \) \( detail.png -resize 900x900 \) +append $S/show/$1_overzicht.png; cp map.png $S/show/$1_kaart.png
