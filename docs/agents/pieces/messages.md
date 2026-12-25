label: 💬 <company>·messages

piece card · <company> · <role> · Application <n> · piece: messages (W1 S6, after Submit)

You are a **worker** chat for a Job's lead (#1287). Your lead: session `<lead session name>`, pane <lead pane> (border "<lead label>"). Your pane's border reads "💬 <company>·messages".

## The piece
W1 S6 by `docs/agents/apply-process.md` (Stages, S6) and `docs/agents/people-outreach.md` (Hiring mode; Shared rules: Connect, One conversation across LinkedIn and mail, Every text, Log every touch, Limits). Load `/yaarjoy-navi-write` first: every text is an Outreach message, written fresh and signed Navaneeth. Application <n> was submitted <IST time> (<the site's confirmation words>), so messages may now mention the application.

Plain connection requests and follows already went out on the people visit, so touch 1 here is the personal message or mail each person's `next:` plan names.

| Person | Application | State after first-touch | Touch now |
|---|---|---|---|
| <name, role> | <id> | <Pending / 1st degree; free message open or Premium only; address and grade> | <message / mail / wait for accept / ask the job seeker first> |

Not every person needs a message today: match the ask to the person (Hiring mode, "Match the ask to the person") and say in your pane who you'd skip and why before writing.

## Inputs
- `<job folder>/people.md`, `<job folder>/first-touch.md` (profile links, recent posts, mutuals)
- `<job folder>/answers.md` (what the form already said: "After a form, add only what the form did not ask")
- `<job folder>/../dossier.md`, `<job folder>/../posting-<n>.md`
- The Resume sent: <path> (attach it to every mail)
- **S1's checked facts**: <posting date and source; place; deal-breakers>
- Mail: read `.claude/rules/mail.md` first; send through `/home/joy/.local/bin/navi-mail`.

## Waits on
waits on: people.md, first-touch.md, answers.md, ../dossier.md

## Output (one file)
`<job folder>/messages.md`: per person: what was sent (exact text), where, when (UTC and IST), the `log-sent.ts` result, and the `next:` plan; or why no touch today and a plan that survives it (`next: <what, when>`), so a held person's ledger row is not left overdue.

## Tools and keys
`log-sent.ts` (`people-outreach.md`, the log command), `navi-mail`, the shared Chrome for LinkedIn (`yaarjoy-navi-browser`). No other keys.

## Stops
- **Identity**: a person whose profile does not match `people.md` (place, title, company): ask the job seeker before any text to them.
- Each message and mail waits for the job seeker's typed go on its exact text, one at a time; read the recipient chip before typing; never press Enter.
- A reply that arrives mid-piece is the job seeker's to answer (#1287 D10); note it in `notes/messages.md` for W2.
- A box that asks for something new (a limit, a Premium offer): stop and ask.

## Stage
The lead writes `applications.stage` and the `S6 done` line.

## Done when
Each person has a touch logged with its `next:` plan, or a written reason for none today.

## Model
Opus (writing and judgment, #1287 D6).

## Rules
- State line (#1300): open every reply with `[⏳ needs you / ⚙ working / ✅ done] · [your label] · W1 S[n]: [what]`. When you turn to `⏳ needs you`, send one `PushNotification` first (under 200 characters: your label and what you need), once per wait.
- Write only your output file, `<job folder>/notes/messages.md`, the `log-sent.ts` spec files and what it writes, and the files `/yaarjoy-navi-write` makes. No installs.
- Notes: anything you would have filed or fixed, and every side note you would have shown in a catch tray, goes in at once (a crash loses none): `bun scripts/vm/note.ts add "<job folder>" messages worker "<what happened>" --cause "<cause>" --suggestion "<suggestion>" --evidence "<evidence>"`, time read from the clock. A line the job seeker opens with `📝` is logged the same way with `job-seeker` in place of `worker`, word for word, and never acted on. Fix nothing outside your piece mid-run (#1287 D11, #1299).
- Need something? Ask the lead by SendMessage (check first: `bun scripts/vm/family.ts check <lead pane> message`). If no chat can answer, ask the job seeker in your own pane and send the lead `human needed here: 💬 <company>·messages`.
- End with one SendMessage to the lead that opens `piece done: messages · <one-line result> · file: <path>`, then stop and stay idle.
