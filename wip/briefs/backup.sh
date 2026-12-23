#!/bin/bash
# Saves unfinished work of all builders as patches on the pushed branch (folder wip/, removed before the PR is done).
R=/home/user/bean-to-billion; W=/tmp/claude-0/s/952572166556/scratchpad/wt
T='Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01UxzeNLKfxR9voBHWQB41bY'
cd $R; rm -rf wip; mkdir -p wip
for d in $W/*/; do n=$(basename $d); [ $n = ci ] && continue
  git -C $d add -A; git -C $d reset -q -- packages/app/public/art 2>/dev/null
  git -C $d diff --cached --quiet || git -C $d commit -qm "Work in progress

$T"
  base=$(git -C $d merge-base HEAD claude/dazzling-carson-etsaw1)
  git -C $d diff --quiet $base HEAD || { echo "# apply on $base"; git -C $d diff --binary $base HEAD; } > wip/$n.patch
done
find wip -size 0 -delete; cp -r /tmp/claude-0/s/952572166556/scratchpad/swarm wip/briefs
ls -la wip
git add -A wip; git diff --cached --quiet || git commit -qm "Backup of unfinished work (wip/, removed before merging)

$T"
git push -q origin HEAD && git status -sb | head -1
