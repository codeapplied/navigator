# Band mods

The mods that draw in the band above Claude's prompt, each a Claude Code plugin loaded from this folder:

- `parking-band/`: the Parking box, the chat's trail of detours (#397)
- `catch-tray/`: the catch tray, what Claude catches mid-task (#413)
- `whats-waiting/`: the Check button, the what's-waiting report on demand as one counts line a click expands (#553)

Other mods here:

- `account-switch/`: `/account` opens a pane with each saved Claude account's usage side by side and a Switch button (#486); `/account <name>` swaps by typing, even after the usage limit; the status line names the account (#478). The swap is `scripts/vm/claude-account`, copied to `~/.local/bin`

## The band rule (#438)

A band button never starts a turn in the chat and never touches the prompt box. It changes the band itself, or hands the work to a background helper (a subagent) and shows the result in the band. Claude hears of a band change with the job seeker's next prompt, as context beside it.

- No `$.prompt.submit` and no `$.prompt.fill` from a band button.
- A helper's finished notice is kept out of the chat by the mod that started it (a `prompt.submit` hook that drops it).

After a change here merges, run `scripts/vm/band-update.sh` (#411): Claude Code loads these mods from the main folder.
