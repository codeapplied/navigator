# Capture page

The `jot` word in any chat (#238). One Lavish page: a box for whatever is on the job seeker's mind, sorted by Claude into cards, routed only after Send. Research: `docs/research/quick-capture-sorting.md`.

1. **Open.** Each `jot` is a fresh page. Ask the job seeker to say it in the chat box (screenshots too: Lavish's chat box takes them and keeps them 7 days). Read `~/.claude/lavish.md` first (prefix, port, look). The page already carries the "This annoys me" button (`scripts/annoys.html`, shared by every page builder via `scripts/annoys-block.ts`).
2. **Sort.** Split what they said into cards, each with a kind:

   | Kind | Goes to |
   |---|---|
   | story | Portfolio as an `own_words` chunk, by `yaarjoy-navi-ingest`; no file in `inbox/` |
   | idea, pain | a 🔔 side note for the catch tray (`~/.claude/rules/catch-tray.md`) |
   | question | answered in chat |
   | critique | answered in chat; the same critique a second time proposed as a rule |
   | unsure | nowhere; OK stays off until the job seeker picks a kind |

   Write the cards as JSON (`[{ "n": 1, "kind": "idea", "text": "...", "screenshot": "<path>" }]`, `screenshot` optional) in `scratch/`, then `bun scripts/capture/capture.ts page <cards.json>`. Open the page with `lavish-axi`.
3. **Wait.** Poll for the tracked-batch prompt (`data.items`: `n`, `kind`, `text`, `action` ok or drop, `screenshot`). Per card the job seeker has OK, change kind, edit and Drop, plus OK all. No split or merge: they edit the text. Their text, as left, is what is routed.
4. **Route.** Save `data` to a file and run `bun scripts/capture/capture.ts apply <file>`. It prints where each OK'd card goes and copies each OK'd card's screenshot to `~/navigator-data/captures/` (VM only, never added to git: the data repo's snapshot adds only `history/`; no copy on GitHub, so none if the VM is lost). A dropped card's screenshot is not kept. Then do each route in the table.
5. **Receipt.** Re-render the page with the receipts (`renderCapturePage(cards, id, receipts)`): read-only, each card with where it went (pass `dropped` for a Drop; a card with no receipt shows `left out`) (chunk id, tray topic, "answered above", the screenshot's file name).
