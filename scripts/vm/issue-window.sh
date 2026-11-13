#!/bin/bash
# An issue's own chat: its worktree made with plain git, and Claude started inside it in a pane beside the
# chat that opened it (#340, #920; between #520 and #920 in a pane of its line of work's tab, before that
# beside the pane the job seeker was looking at, #335). A chat started inside a worktree gets
# none of Claude Code's worktree refusals; one moved in with EnterWorktree does (#334, #330).
#
#   issue-window.sh open <n> <slug> [opus|sonnet] [--after <done issue>]
#                                     make .claude/worktrees/issue-<n>-<slug> on branch issue-<n>-<slug>
#                                     from origin/main (refresh origin first: yaarjoy-git, Repo access),
#                                     or from the pushed branch origin/issue-<n>-* when one exists,
#                                     whatever its slug (#579; no upstream, origin is a mirror ref); or reuse it; run 'run' in a new
#                                     pane split beside $TMUX_PANE, the chat that opened it, in its window, whatever the
#                                     line of work (#920). With no such pane (a background chat) the pane joins the tmux
#                                     session of line <top issue>, named <n>-<slug> (a sub-issue joins its parent's tab; a
#                                     new line opens a background tab with a "press +" notice in the
#                                     bar, claude-pane-place.sh), the job seeker's tab never moving, and the
#                                     launch record names that chat as the parent all the same. The build chat's
#                                     model, Sonnet unless the start check picked Opus, is set at launch:
#                                     a switch mid-chat re-reads it uncached (#551). The pane's command
#                                     carries NAVI_PARENT=<the opening chat's pane> (#873), the record of
#                                     who opened it and, since #920, where the pane sits (NAVI_PARENT=none
#                                     and NAVI_LAUNCH=<id> for a background chat). --after <B>: the parent opens
#                                     this as the next issue after #B was done, once: a second open after
#                                     #B, of any issue, refuses and names the one opened (#873)
#   issue-window.sh run <n> <slug> [opus|sonnet]
#                                     the pane's command: Claude in the worktree on that model, told "issue <n>";
#                                     when it ends with /exit (#519): fetch with prune; save leftovers
#                                     as a work-in-progress commit (a file with a key or password shape
#                                     keeps the folder instead); push and open a draft PR when the branch
#                                     isn't merged, and a short "Stopped at" comment on the issue when
#                                     the chat left none (#579); remove the worktree and the local branch once its
#                                     commits are on GitHub; delete the other merged local branches; close
#                                     the pane. A push that fails keeps the folder. Any other end keeps
#                                     both, r resumes (#453)
#   issue-window.sh watch <n> <slug> [<last>]
#                                     the launching chat's follow-through (#510), run as a background
#                                     job: every 2 min reads the build's state and prints it and exits
#                                     once it differs from <last>: "working", "waiting on you" (the
#                                     claude-waiting.sh marker, #253), "answered Q-<n>-<k>" (a Question
#                                     the build asked is answered on GitHub, not yet spent: ping
#                                     the build, #869), "check red on #<pr>", after
#                                     the merge "merged #<pr>" (", waiting on you" added when it
#                                     waits), or the ends "done: change map on #<n>; ..." once a
#                                     "## Change map" comment is on the issue, "pane closed" after
#                                     the merge and "pane closed, no merge" before it (#559); and the
#                                     failures (#873), states like the others: "crashed: ..." when Claude
#                                     ended any way but /exit (run's marker), "stuck: ..." when the
#                                     build's chat saved no line for ISSUE_STUCK_MIN (30) minutes while
#                                     working. Reads only.
#
# open also fast-forwards the main folder to origin/main first (main-ff.sh, #480), and makes sure the issue is
# claimed (#938): `ship open <n> --slug <slug>` from the main folder pushes the branch and opens its draft PR
# when none is open, takes up a claim whose PR is on this branch, and refuses an issue claimed from another
# branch, so open refuses too.
#
# Everything below sits in one { } group: bash reads the whole group before running any of it, so a
# fast-forward of this file while a pane is running it can't mix old and new lines in its exit step (#480).
#
# Tests: bun test scripts/vm/issue-window.test.ts scripts/vm/issue-window-place.test.ts (real tmux, private server)
{
set -euo pipefail

ROOT=${ISSUE_WINDOW_ROOT:-/home/joy/navigator}
SELF=$(readlink -f "$0")
PLACE=$(dirname "$SELF")/claude-pane-place.sh
SHIP=${ISSUE_WINDOW_SHIP:-$(dirname "$SELF")/ship}

refuse() { echo "issue-window: $*" >&2; exit 2; }

cmd=${1:-}
# --after <B> comes last, on open only (#873).
after=
if [ "$cmd" = open ] && [ $# -ge 5 ] && [ "${*: -2:1}" = --after ]; then
  after=${*: -1}
  [[ "$after" =~ ^[1-9][0-9]*$ ]] || refuse "'$after': --after takes the done issue's number"
  set -- "${@:1:$#-2}"
fi
[ $# -eq 3 ] || [ $# -eq 4 ] || refuse "usage: issue-window.sh open|run <issue number> <slug> [opus|sonnet], or watch <issue number> <slug> [<last>]"
n=$2 slug=$3
[[ "$n" =~ ^[1-9][0-9]*$ ]] || refuse "'$n' is not an issue number"
[[ "$slug" =~ ^[a-z0-9]+(-[a-z0-9]+)*$ ]] || refuse "'$slug': slug is lowercase words joined by '-'"
model=sonnet
if [ "$cmd" != watch ] && [ $# -eq 4 ]; then
  model=$4
  [[ "$model" =~ ^(opus|sonnet)$ ]] || refuse "'$model': the model is opus or sonnet"
fi
name="issue-$n-$slug"
wt="$ROOT/.claude/worktrees/$name"
# Markers that outlive a pane (#873): after-<B> holds the issue opened after #B was done; crashed-<n>
# holds the exit code of a build chat that ended any way but /exit, until it is resumed or exits.
STATE=${ISSUE_WINDOW_STATE:-$HOME/.cache/issue-window}

# The pane running this issue's build chat, by its exact slug: started with a model (#551) or before.
build_pane() {
  tmux list-panes -a -F '#{pane_id} #{pane_start_command}' 2>/dev/null \
    | grep -F -e "/issue-window.sh run $n $slug'" -e "/issue-window.sh run $n $slug " | cut -d' ' -f1 | head -1 || true
}

# The line of work an issue belongs to: its top issue, found by walking up the parents (GitHub's
# sub-issue "parent"); the issue itself when it has none or GitHub can't answer. ISSUE_WINDOW_LINE
# overrides it (tests, or a line the job seeker names).
line_of() {
  if [[ "${ISSUE_WINDOW_LINE:-}" =~ ^[1-9][0-9]*$ ]]; then echo "$ISSUE_WINDOW_LINE"; return; fi
  top_of "$1"
}
top_of() {
  local cur=$1 up i
  for i in 1 2 3 4 5; do
    up=$(gh-app gh api "repos/codeapplied/navigator/issues/$cur/parent" --jq .number 2>/dev/null || true)
    [[ "$up" =~ ^[1-9][0-9]*$ ]] && [ "$up" != "$cur" ] || break
    cur=$up
  done
  echo "$cur"
}

# A pane by both its tmux names (#563): the pane ID says which pane, the address where it is now,
# as the Work map (Ctrl+b W) shows it: "%99 (6:0.1)".
named() {
  echo "$1 ($(tmux display-message -p -t "$1" '#{session_name}:#{window_index}.#{pane_index}' 2>/dev/null || echo '?'))"
}

# Refresh origin/* from GitHub with prune (yaarjoy-git, Repo access); a failure leaves the old refs.
fetch_origin() {
  gh-app git fetch navigator origin >/dev/null 2>&1 || true
  git -C "$ROOT" fetch -q --prune "${ISSUE_WINDOW_MIRROR:-/var/lib/navi-keys/mirrors/navigator.git}" '+refs/heads/*:refs/remotes/origin/*' 2>/dev/null || true
}

# Every commit of the branch is on GitHub: merged into origin/main, or contained in origin/<branch>.
on_github() {
  git -C "$ROOT" merge-base --is-ancestor "$1" origin/main 2>/dev/null \
    || git -C "$ROOT" merge-base --is-ancestor "$1" "origin/$1" 2>/dev/null
}

# Changed files that look like keys or passwords, by name or by content (the shapes settings-history.sh
# looks for): a match is listed, never saved. $1 is the worktree.
secret_files() {
  local dir=$1 e f skip=
  local known='(gh[opsur]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|sk-[A-Za-z0-9_-]{20,}|xox[abprs]-[A-Za-z0-9-]{10,}|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY|[Bb]earer +[A-Za-z0-9._~+/=-]{16,}|(token|secret|password|passwd|api[_-]?key)[=:][^ "*]{8,})'
  # -z: names come NUL-separated and unquoted; a rename or copy entry is followed by its old name.
  while IFS= read -r -d '' e; do
    if [ -n "$skip" ]; then skip=; continue; fi
    [[ "${e:0:1}" =~ [RC] || "${e:1:1}" =~ [RC] ]] && skip=1
    f=${e:3}
    [ -f "$dir/$f" ] || continue
    if [[ "$f" =~ (^|/)(\.env[^/]*|[^/]*\.(pem|key|p12|pfx))$ ]] || grep -qE "$known" "$dir/$f" 2>/dev/null; then
      printf '%s ' "$f"
    fi
  done < <(git -C "$dir" status --porcelain -uall -z)
}

# Git-ignored files in the worktree ($1), which no commit or push saves and `worktree remove` deletes (#924):
# scratch/, .lavish/, .env. Anything under a node_modules/ or .venv/ is rebuildable and left out. Printed as
# the top-level names, a folder as "dir/".
ignored_files() {
  git -C "$1" ls-files -z --others --ignored --exclude-standard \
    | tr '\0' '\n' | grep -vE '(^|/)(node_modules|\.venv)/' \
    | sed -E 's|^([^/]+)/.*|\1/|' | sort -u | tr '\n' ' ' || true
}

# Local branches whose commits are all in origin/main, none checked out in a worktree, deleted (closes #434).
sweep_merged() {
  local b held
  held=$(git -C "$ROOT" worktree list --porcelain | sed -n 's|^branch refs/heads/||p')
  while IFS= read -r b; do
    [ -n "$b" ] && [ "$b" != main ] || continue
    grep -qxF "$b" <<< "$held" && continue
    git -C "$ROOT" merge-base --is-ancestor "$b" origin/main 2>/dev/null || continue
    git -C "$ROOT" branch -D "$b" >/dev/null && echo "issue-window: merged branch $b deleted"
  done < <(git -C "$ROOT" for-each-ref --format='%(refname:short)' refs/heads)
}

# Minutes since the build chat last saved a line (its newest file under ~/.claude/projects); fails
# when there is no saved chat yet. 30 min: in 14 days of build chats two silences passed it, one
# inside a turn (52 min, #706) and one while a background helper ran (44 min, #157); 99.9% of gaps
# inside a turn were under 4 min (#873).
idle_min() {
  local d f
  d="$HOME/.claude/projects/$(printf %s "$wt" | sed 's/[^A-Za-z0-9]/-/g')"
  f=$(ls -t "$d"/*.jsonl 2>/dev/null | head -1)
  [ -n "$f" ] || return 1
  echo $(( ( $(date +%s) - $(stat -c %Y "$f") ) / 60 ))
}

# Is the build chat waiting out a usage limit (#887)? limit-replay.ts --at-limit reads its newest saved chat: prints
# the reset (e.g. "2:30pm (Asia/Kolkata)"), exit 0 while the reset is ahead, 2 once it passed with no carry-on,
# 1 when the last turn line is no limit error (Claude quoting a limit line is none).
limit_reset() {
  local d f
  d="$HOME/.claude/projects/$(printf %s "$wt" | sed 's/[^A-Za-z0-9]/-/g')"
  f=$(ls -t "$d"/*.jsonl 2>/dev/null | head -1)
  [ -n "$f" ] || return 1
  bun "$(dirname "$SELF")/../limit-replay.ts" --at-limit "$f"
}

case "$cmd" in
  open)
    if [ -n "$after" ]; then
      # One open per done (#873): the lock is taken before anything else, so a second report of
      # #B's done, from any chat, opens nothing.
      mkdir -p "$STATE"
      if ! (set -C; echo "$n" > "$STATE/after-$after") 2>/dev/null; then
        refuse "#$(cat "$STATE/after-$after" 2>/dev/null || echo '?') was already opened after #$after: nothing opened"
      fi
      # An open that fails gives the lock back, so the parent can try again.
      trap 'rm -f "$STATE/after-$after"' EXIT
    fi
    fetch_origin
    MAIN_FF_ROOT="$ROOT" bash "$(dirname "$SELF")/main-ff.sh" || true
    # A branch for this issue already on GitHub is the hand-off from an earlier chat (#579): the
    # newest one, whatever its slug, becomes this chat's branch, worktree and slug.
    # Branch names are data: the slug must pass the same check as a typed one before it reaches a
    # shell string, and two matches are the job seeker's to choose between, not picked by date.
    pushed=$(git -C "$ROOT" for-each-ref --format='%(refname:short)' "refs/remotes/origin/issue-$n-*")
    pushed=${pushed//origin\//}
    if [ "$(grep -c . <<< "$pushed")" -gt 1 ] && grep -qxF "$name" <<< "$pushed"; then
      pushed=$name
    elif [ "$(grep -c . <<< "$pushed")" -gt 1 ]; then
      refuse "several pushed branches for #$n ($(tr '\n' ' ' <<< "$pushed")): say which one, then 'open $n <its slug>'"
    fi
    [ -z "$pushed" ] || [[ "${pushed#issue-$n-}" =~ ^[a-z0-9]+(-[a-z0-9]+)*$ ]] || refuse "pushed branch '$pushed' has a slug that is not lowercase words joined by '-'"
    if [ -n "$pushed" ] && [ "$pushed" != "$name" ] && [ ! -d "$wt" ]; then
      name=$pushed slug=${pushed#issue-$n-}
      wt="$ROOT/.claude/worktrees/$name"
    fi
    # The claim (#938): the draft PR on this branch; a branch made here is one empty commit on origin/main.
    claim=$(cd "$ROOT" && "$SHIP" open "$n" --slug "$slug" 2>&1) || refuse "no claim on #$n: $(grep -m1 FAILED <<< "$claim" || tail -1 <<< "$claim")"
    echo "claim: draft PR #$(tail -1 <<< "$claim")"
    if [ -d "$wt" ]; then
      echo "worktree $name exists: reusing it"
    elif git -C "$ROOT" show-ref -q --verify "refs/heads/$name" || { [ -n "$pushed" ] && [ "$pushed" = "$name" ]; }; then
      if git -C "$ROOT" show-ref -q --verify "refs/heads/$name"; then
        git -C "$ROOT" worktree add --quiet "$wt" "$name"
      else
        git -C "$ROOT" worktree add --quiet --no-track -b "$name" "$wt" "origin/$name"
      fi
      echo "worktree $name made from its branch, on GitHub as origin/$name"
    else
      # --no-track: the branch gets its own upstream at its first push, never main's.
      git -C "$ROOT" worktree add --quiet --no-track -b "$name" "$wt" origin/main
      echo "worktree $name made from origin/main"
    fi
    open=$(build_pane)
    if [ -n "$open" ]; then
      echo "issue-$n is already open in pane $(named "$open")"
      echo "slug: $slug"
    else
      # The launch record (#883): this chat's Claude, by process id and start time, as the parent; run
      # adds the child once its Claude starts (family-launch.sh). A chat with no pane (a background chat)
      # is recorded too, with its session (#920). None when no Claude runs this.
      launch=$(bun "$(dirname "$SELF")/family.ts" launch 2>/dev/null || true)
      cmd_run="CLAUDE_PANE=1 NAVI_PARENT=${TMUX_PANE:-none}${launch:+ NAVI_LAUNCH=$launch} bash -lc '$SELF run $n $slug $model'"
      # Beside the chat that opened it, in its window, whatever the line of work (#920, reversing #520's
      # tab per line): the opener's pane is where the job seeker looks for the build.
      if [ -n "${TMUX_PANE:-}" ] && [ "$(tmux display-message -p -t "$TMUX_PANE" '#{pane_id}' 2>/dev/null || true)" = "$TMUX_PANE" ]; then
        p=$(tmux split-window -d -h -P -F '#{pane_id}' -t "$TMUX_PANE" -c "$wt" "$cmd_run")
        bash "$PLACE" "$p" "issue-$n"
        tabname=$(tmux display-message -p -t "$p" '#{session_name}' 2>/dev/null || echo '?')
        echo "issue-$n opened in pane $(named "$p"), in tab $tabname, beside its opener $TMUX_PANE, on ${model^}"
      else
        # An opener with no pane (a background chat) has nowhere to sit beside: the pane joins its line of
        # work's tab (a tmux session found by its @line option, #520, #583), a new line opening a background
        # tab with a "press +" notice in the bar (D2, #920).
        line=$(line_of "$n")
        # The line's tab is found by its @line option, never by name (#583); a new one is named <n>-<slug>
        # after the top issue (this issue's slug when it is the top), line-<n> when the slug is unknown.
        tab=$(tmux list-sessions -F "#{session_id}	#{@line}	#{session_name}" 2>/dev/null | awk -F'\t' -v l="$line" '$2 == l || $3 == "line-" l { print $1 " " $3; exit }' || true)
        tabname=${tab#* }; tab=${tab%% *}
        newname="line-$line"
        if [ "$line" = "$n" ]; then
          newname="$n-$slug"
        else
          # A sub-issue opening a new line: the name comes from the top issue's title, by tab-name.ts's word rule (#593).
          lslug=$(bun "$(dirname "$SELF")/tab-name.ts" slug "$(gh-app gh issue view "$line" --json title --jq .title 2>/dev/null || true)" 2>/dev/null || true)
          [ -z "$lslug" ] || newname="$line-$lslug"
        fi
        if [ -n "$tab" ]; then
          p=$(tmux split-window -d -h -P -F '#{pane_id}' -t "$tab:" -c "$wt" "$cmd_run")
        else
          p=$(tmux new-session -d -P -F '#{pane_id}' -s "$newname" -n chat -c "$wt" "$cmd_run")
        fi
        bash "$PLACE" "$p" "issue-$n" "$line" "$newname"
        [ -n "$tab" ] || tabname=$newname
        echo "issue-$n opened in pane $(named "$p"), in tab $tabname (line of work #$line), on ${model^}"
      fi
      echo "slug: $slug"
    fi
    # The record the post-rollout check reads (#873): when, after which done issue, opened by which pane.
    [ -z "$after" ] || echo "$(date -u +%Y-%m-%dT%H:%M:%SZ) after=#$after opened=#$n parent=${TMUX_PANE:-none}" >> "$STATE/opens.log"
    trap - EXIT
    ;;
  run)
    [ -d "$wt" ] || refuse "no worktree $wt: run 'open' first"
    cd "$wt"
    # Only /exit (code 0) goes on to close the pane; any other end keeps it, and r resumes
    # the newest chat in this folder, the one after a /clear included (#453).
    # A chat killed before its first message saves nothing to resume, so r starts it again.
    chats="$HOME/.claude/projects/$(printf %s "$wt" | sed 's/[^A-Za-z0-9]/-/g')"
    code=0
    began=$(date -u +%Y-%m-%dT%H:%M:%SZ)
    rm -f "$STATE/crashed-$n" "$STATE/shell-$n"
    # Only the first start goes through family-launch.sh: a resume or a respawn is not the chat the parent started (#883).
    # A copy of this script with no launcher beside it starts Claude plainly, unrecorded.
    fl=$(dirname "$SELF")/family-launch.sh
    [ -x "$fl" ] || fl=
    # A build chat starts with Remote Control off: with it on, Claude Code never waits out a usage limit to carry
    # on at reset (2.1.311's auto-continue gate). The job seeker picked this for build chats only (#887, Q-887-1).
    rc='{"remoteControlAtStartup":false}'
    ${fl:+"$fl"} claude --settings "$rc" --name "$n-$slug" --model "$model" "issue $n" || code=$?
    while [ "$code" -ne 0 ]; do
      mkdir -p "$STATE" && echo "$code" > "$STATE/crashed-$n"
      echo
      echo "issue-window: Claude ended unexpectedly (exit code $code); the pane and worktree stay."
      echo "Press r to resume this chat, any other key for a shell here."
      key=
      read -rsn1 key || true
      # A shell here is the job seeker's: shell-<n> tells the reconciler never to restart this pane (#870);
      # crashed-<n> stays for the watch (#873).
      [ "$key" = r ] || { touch "$STATE/shell-$n"; exec bash -l; }
      rm -f "$STATE/crashed-$n"
      code=0
      if compgen -G "$chats/*.jsonl" >/dev/null; then
        claude --settings "$rc" --model "$model" -c || code=$?
      else
        claude --settings "$rc" --name "$n-$slug" --model "$model" "issue $n" || code=$?
      fi
    done
    rm -f "$STATE/crashed-$n"
    cd "$ROOT"
    # /exit: GitHub is the only home for work (#519). Refresh, save leftovers as a work-in-progress
    # commit, push, open a draft PR when the branch isn't merged, then drop the worktree and branch.
    keep() {
      echo "issue-window: worktree $name kept: $1"
      echo "Ask Claude in any chat to finish it, or reopen: $SELF open $n $slug"
      exec bash -l
    }
    fetch_origin
    left=$(git -C "$wt" status --porcelain -uall)
    if [ -n "$left" ]; then
      bad=$(secret_files "$wt")
      [ -z "$bad" ] || keep "not saved, possible keys or passwords in: $bad"
      git -C "$wt" add -A
      git -C "$wt" -c user.name="${GIT_AUTHOR_NAME:-codeapplied-navigator[bot]}" -c user.email="${GIT_AUTHOR_EMAIL:-online.nav@outlook.in}" \
        commit -q -m "WIP: chat ended with unsaved work (#$n)" || keep "the work-in-progress commit failed"
      echo "issue-window: unsaved work saved as a work-in-progress commit"
    fi
    if [ -n "$(git -C "$ROOT" rev-list "origin/main..$name")" ]; then
      gh-app git push navigator origin "$name" >/dev/null 2>&1 || keep "push failed, so the commits exist only here"
      if [ -z "$(gh-app gh pr list --repo codeapplied/navigator --head "$name" --state open --json number --jq '.[0].number' 2>/dev/null || true)" ]; then
        stopped=$(git -C "$ROOT" log -1 --format=%s "$name")
        gh-app gh pr create --repo codeapplied/navigator --draft --head "$name" --base main --title "WIP #$n: $slug" \
          --body "Part of #$n. The chat ended before this was finished. Stopped at: $stopped" >/dev/null 2>&1 \
          && echo "issue-window: draft PR opened for $name" || echo "issue-window: draft PR not opened; branch $name is on GitHub"
      fi
      pushed=1
      # The hand-off note (#579): the chat posts its own Stopped at comment; when it left none since
      # this run began, post the short one from the last commit and the draft PR.
      noted=$(gh-app gh issue view "$n" --repo codeapplied/navigator --json comments \
        --jq "[.comments[] | select(.createdAt > \"$began\") | .body | select(test(\"Stopped at\"))] | length" 2>/dev/null || echo 0)
      if [ "${noted:-0}" = 0 ]; then
        prn=$(gh-app gh pr list --repo codeapplied/navigator --head "$name" --state open --json number --jq '.[0].number' 2>/dev/null || true)
        gh-app gh issue comment "$n" --repo codeapplied/navigator \
          --body "**Stopped at** (the chat ended without a note). Last commit: $(git -C "$ROOT" log -1 --format=%s "$name"). Branch: \`$name\`. Draft PR: ${prn:+#}${prn:-not opened}." >/dev/null 2>&1 \
          && echo "issue-window: Stopped at comment posted on #$n" || echo "issue-window: Stopped at comment not posted"
      fi
    fi
    lost=$(ignored_files "$wt")
    [ -z "$lost" ] || keep "git-ignored files that no commit saves: $lost"
    git -C "$ROOT" worktree remove --force "$wt"
    echo "issue-window: worktree $name removed"
    if [ -n "${pushed:-}" ] || on_github "$name"; then
      git -C "$ROOT" branch -D "$name" >/dev/null && echo "issue-window: local branch $name deleted; its commits are on GitHub"
    fi
    sweep_merged
    exit 0
    ;;
  watch)
    last=${4:-}
    # Answered questions on the issue, one "answered Q-<n>-<k>" line each (relay/wait.ts --once). ISSUE_WATCH_ANSWERS overrides it (tests).
    # No quoted words in it: $ANSWERS runs unquoted, split on spaces. wait.ts reads GitHub through gh-app by itself.
    ANSWERS=${ISSUE_WATCH_ANSWERS:-bun $(dirname "$SELF")/../relay/wait.ts}
    FAMILY=${ISSUE_WATCH_FAMILY:-bun $(dirname "$SELF")/family.ts}
    # Any check that failed or never finished counts as red; no PR yet, or gh failing, is "working".
    jq='.[0] | if . == null then "none" else "\(.state) \(.number) \([.statusCheckRollup[]? | (.conclusion // .state // "") | select(test("FAILURE|ERROR|TIMED_OUT|CANCELLED|ACTION_REQUIRED"))] | if length > 0 then "red" else "ok" end)" end'
    while :; do
      read -r pr_state pr pr_checks < <(gh-app gh pr list --repo codeapplied/navigator --head "$name" --state all \
        --json number,state,statusCheckRollup --jq "$jq" 2>/dev/null || echo none) || true
      pane=$(build_pane)
      waiting=
      [ -n "$pane" ] && [ -s "${CLAUDE_WAITING_DIR:-$HOME/.cache/claude-waiting}/${pane#%}" ] && waiting=1
      # After the merge the build chat still posts the change map, the issue's last step (#559).
      if [ "$pr_state" = MERGED ]; then
        if [ -z "$pane" ]; then echo "pane closed"; exit 0; fi
        maps=$(gh-app gh issue view "$n" --repo codeapplied/navigator --json comments \
          --jq '[.comments[].body | select(startswith("## Change map"))] | length' 2>/dev/null || echo 0)
        if [ "${maps:-0}" -gt 0 ] 2>/dev/null; then
          echo "done: change map on #$n; /exit in the issue-$n pane closes it"; exit 0
        fi
        now="merged #$pr${waiting:+, waiting on you}"
      elif [ -z "$pane" ]; then echo "pane closed, no merge"; exit 0
      elif [ -s "$STATE/crashed-$n" ]; then now="crashed: Claude ended with exit code $(cat "$STATE/crashed-$n"); r in the issue-$n pane resumes it"
      # A Question the build asked, answered and noted on GitHub but not yet spent (#869): the launching
      # chat pings the build. Ahead of red and waiting: it is the one the build can act on at once.
      elif answered=$($ANSWERS "$n" --once 2>/dev/null | head -1) && [ -n "$answered" ]; then now=$answered
      elif [ "${pr_checks:-}" = red ]; then now="check red on #$pr"
      # Paused at the usage limit while the signed-in account has room (#946): after the job seeker's own swap, or
      # once the window reset. Only family.ts's dry run, under the parent's chat; the watch never types.
      elif reset=$(limit_reset; [ $? -ne 1 ]) && room=$($FAMILY check "$pane" resume 2>/dev/null); then
        acct=$(printf '%s' "$room" | sed -n 's/.*; \([A-Za-z0-9._+-]*\) is at .*/\1/p')
        now="limit, room: the issue-$n chat waits out the usage limit (resets ${reset:-soon}) and ${acct:-the signed-in account} has room; family.ts resume $pane carries it on"
      elif [ -n "$waiting" ]; then now="waiting on you"
      elif idle=$(idle_min) && [ "$idle" -ge "${ISSUE_STUCK_MIN:-30}" ]; then
        # The same words while it lasts, so a re-armed watch tells it once. A chat at the usage limit is
        # waiting for its reset, not stuck (#887).
        lim=0; reset=$(limit_reset) || lim=$?
        if [ "$lim" -eq 0 ]; then
          now="limit: the issue-$n chat hit the usage limit, resets ${reset:-soon}; a build chat carries on by itself after it"
        elif [ "$lim" -eq 2 ]; then
          now="stuck: the issue-$n chat hit the usage limit and did not carry on after its ${reset:-} reset, not waiting on you"
        else
          now="stuck: no saved line in the issue-$n chat for ${ISSUE_STUCK_MIN:-30}+ min, not waiting on you"
        fi
      else now=working
      fi
      [ "$now" = "$last" ] || { echo "$now"; exit 0; }
      sleep "${ISSUE_WATCH_EVERY:-120}"
    done
    ;;
  *) refuse "usage: issue-window.sh open|run <issue number> <slug> [opus|sonnet], or watch <issue number> <slug> [<last>]" ;;
esac
exit $?
}
exit $?
