label: 👥 <company>·people

piece card · <company> · <role> · Application <n> · piece: people (W1 S2 people search, plus the plain requests and follows on the same visit, #1287 D8)

You are a **worker** chat for a Job's lead (#1287). Your lead: session `<lead session name>`, pane <lead pane> (border "<lead label>"). Your pane's border reads "👥 <company>·people".

## The piece
1. **Find the people**, W1 S2 by `docs/agents/people-outreach.md` (Shared rules: Find the people, Address grade; Hiring mode for who counts): the hiring manager, the founders, recruiters and the team. Each person: name, title, place, LinkedIn degree, address and its grade. Follow the company on LinkedIn. Search `contacts` first for anyone already known (`sqlite3 -readonly -safe /home/joy/navigator-data/navigator.db`).
2. **First touch, on the same visit** (#1287 D8, the job seeker: "send without asking"): for each person, a **plain connection request with no note**, and **follow**; the job seeker's answer to #1287 D8 is the standing yes, so no batch table is asked. A person who is already Pending or connected: nothing to click, never withdraw. Save on that visit: profile link, degree, named mutual connections, one recent post (date, first line, link) and whether Message is open without a connection. **Messages, notes, free messages and mails wait until after Submit**: send none, only note what is open.
3. Log each request through `log-sent.ts` (`people-outreach.md`, the log command; `mode: "hiring"`, `plainRequest: true`, a `next:` plan that survives a "no touch today": `next: personal message or mail after Application <n> is submitted; if held, say why`).
4. Report who it sent to in your piece done.

## Inputs
- `<job folder>/../posting-<n>.md`
- **S1's checked facts**: <posting date and source; place; deal-breakers; anything S1 settled>
- The lead's earlier notes, dated and unchecked: <founders, offices, team size>

## Waits on
waits on: none

## Output (two files)
- `<job folder>/people.md`: per person, title, place, degree, address and grade with its source.
- `<job folder>/first-touch.md`: per person, profile link, degree, mutuals, recent post, Message open or not, Connect result (toast seen / Pending / "More opened: no Connect" / email asked), Follow result, the `log-sent.ts` result.

## Tools and keys
Hunter (`email-finder`, `email-verifier`): `/home/joy/.config/email-finders/hunter.env`. Apollo: `apollo.env`. Surfe: `surfe.env`. Read each key into a variable, never print it (`people-outreach.md`, Tools). If a tool still fails to start, ask the lead; do not report "not in my chat".

## Stops
- **Identity**: before each click, the profile's name, title and place must match what you wrote for that person. A profile that does not (a different place, a missing title): write both in `first-touch.md`, send nothing to that person, tell the job seeker in your pane and the lead.
- A box that asks for something new (a limit warning, "N invitations remaining", a Premium offer, a sign-in): stop and ask the job seeker.

## Stage
The lead writes `applications.stage` and the `S2 done` line.

## Done when
Every person has an address grade or "no address" with its source, and Pending, already connected, or "More opened: no Connect", each sent request logged and read back.

## Model
Sonnet (reading and searching, #1287 D6).

## Rules
- State line (#1300): open every reply with `[⏳ needs you / ⚙ working / ✅ done] · [your label] · W1 S[n]: [what]`. When you turn to `⏳ needs you`, send one `PushNotification` first (under 200 characters: your label and what you need), once per wait.
- Write only your two files, `<job folder>/notes/people.md`, the spec files `log-sent.ts` needs (`/home/joy/navigator-data/drafts/<slug>/`) and what `log-sent.ts` writes. No installs.
- One profile at a time, at a person's pace, no bulk runs; name each click in your pane before and after (LinkedIn: Claude reads and clicks, `yaarjoy-navi-browser`).
- Notes: anything you would have filed or fixed, and every side note you would have shown in a catch tray, goes in at once (a crash loses none): `bun scripts/vm/note.ts add "<job folder>" people worker "<what happened>" --cause "<cause>" --suggestion "<suggestion>" --evidence "<evidence>"`, time read from the clock. A line the job seeker opens with `📝` is logged the same way with `job-seeker` in place of `worker`, word for word, and never acted on. Fix nothing outside your piece mid-run (#1287 D11, #1299).
- Need something? Ask the lead by SendMessage (check first: `bun scripts/vm/family.ts check <lead pane> message`). If no chat can answer, ask the job seeker in your own pane and send the lead `human needed here: 👥 <company>·people`.
- End with one SendMessage to the lead that opens `piece done: people · <one-line result, who was sent to> · file: <path>`, then stop and stay idle.
