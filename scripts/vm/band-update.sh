#!/bin/bash
# After a parking band or catch tray change merges (#411, #413): bring the main folder up to origin/main,
# so the mods on screen are the merged ones. Claude Code loads each mod in place from /home/joy/navigator/plugins (a
# plugin from a marketplace added by local path: `claude plugin list` says "Read from" that folder),
# so no `claude plugin update` and no version bump is needed; the folder only has to be current.
# The copy under ~/.claude/plugins/cache/navigator-plugins is a leftover Claude Code doesn't load.
#
#   band-update.sh    refresh origin from GitHub (gh-app, yaarjoy-git Repo access), fast-forward the
#                     main folder's main, check its plugins/ matches origin/main and that Claude Code
#                     reads each mod from there. Chats started afterwards get it; a running chat
#                     keeps its band until /reload-plugins or a restart.
#
# Tests: bun test scripts/vm/band-update.test.ts
set -euo pipefail

ROOT=${BAND_UPDATE_ROOT:-/home/joy/navigator}
GH_APP=${BAND_UPDATE_GH_APP:-/home/joy/.local/bin/gh-app}
MIRROR=${BAND_UPDATE_MIRROR:-/var/lib/navi-keys/mirrors/navigator.git}
PLUGINS=${BAND_UPDATE_PLUGINS:-parking-band catch-tray whats-waiting}

refuse() { echo "band-update: $*" >&2; exit 2; }

"$GH_APP" git fetch navigator origin >/dev/null
git -C "$ROOT" fetch -q "$MIRROR" '+refs/heads/*:refs/remotes/origin/*'

branch=$(git -C "$ROOT" branch --show-current)
[ "$branch" = main ] || refuse "the main folder is on '$branch', not main: left as it is"
git -C "$ROOT" merge -q --ff-only origin/main || refuse "the main folder's main can't fast-forward to origin/main: left as it is"

git -C "$ROOT" diff --quiet origin/main -- plugins || refuse "plugins/ in the main folder differs from origin/main (uncommitted changes?)"
[ -z "$(git -C "$ROOT" status --porcelain -- plugins)" ] || refuse "plugins/ in the main folder has files git doesn't track"

# Each mod's block in `claude plugin list` must read from the main folder, or the update didn't land.
list=$(claude plugin list 2>/dev/null)
for plugin in $PLUGINS; do
  from=$(awk -v p="$plugin@" '
    index($0, p) { on = 1; next }
    on && /❯/ { exit }
    on && /Read from:/ { sub(/.*Read from: */, ""); print; exit }' <<<"$list")
  [ "$from" = "$ROOT/plugins/$plugin" ] || refuse "Claude Code reads $plugin from '${from:-nowhere}', not $ROOT/plugins/$plugin"
done

echo "mods at $(git -C "$ROOT" log -1 --format='%h %s' -- plugins)"
echo "new chats get it; a running chat: /reload-plugins or restart"
