# Band mods

The mods that draw in the band above Claude's prompt, each a Claude Code plugin loaded from this folder. The band is one line on a black background, its pieces in cyan, yellow and green, drawn by parking-band alone (#1319): Claude Code gives each mod its own band row, so parking-band draws all three pieces, reading the catch tray's and what's waiting's values (any mod may read another's), and the other two draw no band row. A press on a piece opens that mod's own side pane, a tab beside the others (#1318), on a dark green. A pane id or title changed in one mod changes in parking-band too. Claude Code docks a pane beside the chat in fullscreen from 110 columns, else above the prompt:

- `parking-band/`: the Parking box, the chat's trail of detours (#397): `📍 <where now>`, the box in the Trail pane
- `catch-tray/`: the catch tray, what Claude catches mid-task (#413): `🪤 New n · 👀 m`, the tray in the Catches pane
- `whats-waiting/`: the what's-waiting report on demand (#553): `📋 n waiting · <age>`, Check and the report in its pane

Other mods here:

- `account-switch/`: `/account` opens a pane with each saved Claude account's usage side by side and a Switch button (#486); `/account <name>` swaps by typing, even after the usage limit; the status line names the account (#478). The swap is `scripts/vm/claude-account`, copied to `~/.local/bin`

## The band rule (#438)

A band or pane button never starts a turn in the chat and never touches the prompt box. It changes the band itself, or hands the work to a background helper (a subagent) and shows the result in the band. Claude hears of a band change with the job seeker's next prompt, as context beside it.

- No `$.prompt.submit` and no `$.prompt.fill` from a band button.
- A helper's finished notice is kept out of the chat by the mod that started it (a `prompt.submit` hook that drops it).

After a change here merges, run `scripts/vm/band-update.sh` (#411): Claude Code loads these mods from the main folder.
