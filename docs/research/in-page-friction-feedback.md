# Research: capturing "this annoys me" feedback from inside a page, with one click

Sources were read on 2026-10-26, for #239. Context: a button on every Lavish page (`lavish-axi`, version 0.1.93 from the npx cache) so the job seeker can record friction in the moment and not lose it. A page can call `window.lavish.queuePrompt(text, {tag, data, element})` and `window.lavish.sendQueuedPrompts()`.

Confidence tags, as in `docs/research/pr-review-reporting.md`: **Verified** (fetched, the claim is on the page), **Search-only** (seen only in a search excerpt), **Judgement** (synthesis for this project), **Unverified** (not found in a primary source).

## Question

1. How do established products capture in-page friction feedback in one click: one click or click plus text, optional or required comment, what context is attached automatically?
2. Where do those submissions go, how are they triaged, and what do the sources say about feedback nobody acts on?
3. What does Lavish itself document: does a queued prompt survive without an agent polling, or after the session ends?

## Findings

### 1. Widget patterns

| Product | One click or click + text | Comment | Context captured | Source |
|---|---|---|---|---|
| Sentry User Feedback Widget | A persistent button opens a form | Description is the one required field in the API (`message` required; `name`, `email` optional); name and email required only if configured (`isNameRequired`, `isEmailRequired`, both default `false`) | Per Sentry: description, screenshot, user email, linked replay (up to 60 s before submit), URL of the page, tags | docs.sentry.io/product/user-feedback/ and /platforms/javascript/user-feedback/configuration/ (Verified, 2026-10-26) |
| Sentry thumbs up/down pattern | Click a thumb, which opens the form; the click is recorded as a tag (`feedback.type: positive/negative`) | Placeholder text differs per thumb ("What did you like most?" vs "How can we improve?") | Tags set per button placement, e.g. `feedback.source` | docs.sentry.io/product/sentry-basics/user-feedback-basics/ (Verified, 2026-10-26) |
| Microsoft Learn | Thumbs up/down, then pick one or more reasons | Comment box is optional: "Optionally, we highly encourage you to use the comment box (… up to 999 characters)". No login needed | The page the control sits on (inferred from placement; not stated as captured data on the page) | learn.microsoft.com/en-us/contribute/content/provide-feedback, dated 2024-02-22 (Search-only excerpt) |
| Google "Send feedback" (Gmail help) | Click Send feedback, describe, click Next | Description required in the flow; screenshot optional ("Optional: To add a screenshot, click Capture screenshot"); the help says to include details and a screenshot | Screenshot; the older Google Feedback tool also sent email address and the URL and title of the page, with highlight and black-out tools on the screenshot | support.google.com/mail/answer/9212652; google.com/tools/feedback/intl/en-GB/learnmore.html (Search-only excerpts) |
| Sentry screenshot option | Optional, `enableScreenshot` default `true`; from SDK 10.10.0 the user can highlight or hide parts | n/a | Screenshot | configuration page above (Verified) |
| PostHog | Prebuilt feedback tab or your own button opens a survey; the survey can repeat "every time the display conditions are met", meant for feedback-button surveys | Whatever the survey's questions define | Responses land as events and link to the respondent's session replay and events, "so vague feedback comes with evidence" | posthog.com/docs/surveys/creating-surveys; /docs/surveys/start-here (Verified for start-here; Search-only for creating-surveys) |
| Hotjar (Contentsquare) | Widget: rate, write a comment, add screenshots, leave an email | Not stated as required or optional | Users can highlight specific parts of the page | hotjar.com/feedback, 2023-11-08 (Verified; vendor marketing guide, not product docs) |

Nielsen Norman Group, "User-Feedback Requests: 5 Guidelines" (2023-03-26, Verified 2026-10-26) on form design:
- Keep it short: "A feedback survey should take around 1 minute to complete." Closed-ended input (thumbs, ratings) is easier than open text, "along with the structured options, you should offer an optional form field where users can freely type", with a character limit, placed at the end.
- An optional free-text field can appear after a qualifying answer (its example: "Did you encounter any issues today?" then an optional field).
- Keep an on-demand route: "a small Feedback tab on the right side of the page, so users can provide feedback when they're ready". Rule: "task, then ask".
- Tell users how the feedback will be used, in microcopy.

GitHub Docs "Was this helpful?": I found no primary page on how its widget works or where it goes. The search returned only a deprecated github/docs file. **Unverified**; not used.

### 2. Where presses go and triage

- Sentry: submissions appear on a User Feedback page, "chronologically-organized with the most recent, unresolved feedback at the top", like an e-mail inbox. They can be resolved (singly or in bulk), assigned to a team member, or marked as spam. With Sentry's default alert on, each new feedback raises an alert. Tags such as `feedback.source` are described as "critical" for "faster alert routing and triaging to the right teams" (Verified, both Sentry pages, 2026-10-26).
- PostHog: "Nobody checks a results tab every day." Each response can be posted to Slack, Discord, Microsoft Teams or a webhook as it arrives. A scout clusters open-text answers into recurring themes, routed "to a human reviewer rather than a coding agent" because what to do about user sentiment "is a product decision" (Verified, posthog.com/docs/surveys/start-here, 2026-10-26).
- NN/g: "Read through the feedback on a monthly or weekly basis and group similar pieces together to find patterns, themes, issues, and insights", which it says helps prioritise bug fixes and UX debt. It also says in-page feedback "shouldn't be the only way you get feedback" (Verified, 2026-10-26).
- Microsoft: community feedback is prioritised by volume ("Microsoft prioritizes feedback that high volumes of our users are experiencing or requesting", learn.microsoft.com/en-us/microsoft-365/admin/misc/feedback-provide-microsoft, 2025-01-06, Search-only).
- Advice on feedback that is never acted on: no source I read states it as a rule. What the sources do say is the mechanisms above: push the item to where the team already looks (PostHog), alert on arrival and assign an owner (Sentry), and review on a fixed weekly or monthly rhythm (NN/g). Judgement: these are the sourced defences against a pile nobody reads.

### 3. Lavish's own documentation

From `lavish-axi --help`, `playbook input`, `design` and the package README (all read 2026-10-26, version 0.1.93):
- **Queue then send.** Feedback is queued first; the user presses Send to Agent to deliver. `window.lavish.sendQueuedPrompts()` is for controls that "should immediately send committed feedback instead of waiting for the user to press Send". Input playbook: "Call … only when the control should immediately send committed feedback".
- **No agent polling.** "The browser shows when no agent is listening, keeps queued feedback for the next successful `lavish-axi poll` send even across reloads, and keeps human feedback actions available while the agent is working because the server queues them for the next poll." Help text: "feedback remains queued until delivery".
- **Receipts.** Each sent note shows 👀 Seen (when a poll takes it), 🛠️ Working (artifact file changes), ✅ Done (agent replies); until Seen, the row says why: no agent listening, or agent busy.
- **After the session ends.** "When either side ends the session, every open review tab becomes visibly read-only and disables its feedback controls; feedback submitted after the end is refused instead of being accepted without an agent to receive it." A user-initiated end blocks a plain reopen; `--reopen` is for when the user asks. So a press after the end is refused, not queued.
- **Server stop.** The background server stops after the last session ends with nothing connected, or after `LAVISH_AXI_IDLE_TIMEOUT_MS` (default 30 minutes) with no browser or poll connections; `0` or `off` disables that. Whether queued, unsent prompts survive a server stop is **Unverified** (the README says queued feedback is never lost across a server upgrade restart, and typed-but-unqueued text survives reloads; it does not say the same for idle shutdown).
- **Poll delivery** consumes the response; the agent must read it whole. A poll killed before feedback can be re-run.
- **Data fields.** `queuePrompt` accepts `tag`, `text`, `selector`, `target`, `data`, `queueKey`, `element`. `queueKey` or `data-lavish-question` make a newer unsent prompt replace the older one for the same key. The element is shown to the agent as an anchor line with a quoted excerpt and selector. On Send the browser also takes an optional DOM snapshot (waits up to 5 s, then sends without it).
- **Not checked:** the source of `window.lavish` in `dist/` (I read the README and CLI help only), so exact behaviour of `queuePrompt` when no session is open is **Unverified**.
- Lavish's own screenshot feature: composer images are stored under the state dir and sent as a file path (README, Verified). Whether a page script can attach a screenshot through `queuePrompt` is **Unverified**.

## What it means for #239 (Judgement)

- Pattern fit: one click to record, comment optional, context attached automatically. Sentry, Microsoft and NN/g all keep text optional or last; Sentry/PostHog attach page URL and a tag for where the press came from. For Lavish, the equivalent is `queuePrompt` with `tag: "friction"` and `data: {page, section, selection}`, no required text.
- A press should queue and not auto-send: it matches "task, then ask" and the input playbook; the job seeker's Send (or a periodic one) delivers.
- The risk is the never-read pile. The sourced answers are an alert where someone already looks (PostHog), an owner (Sentry) and a weekly review (NN/g). A queue that only an open poll drains is weaker than all three; consider also recording each press somewhere that survives a session end (for example the catch tray), since Lavish refuses presses after the end and an idle server may stop.
- Receipts (Seen / Working / Done) already give the closing-the-loop signal for sent notes.

## Tested 2026-10-27 (#239, lavish-axi 0.1.93, Playwright on the laptop's Chrome)

- **Verified, from `dist/cli.mjs` and `dist/chrome-client.js`:** `window.lavish.queuePrompt` and `sendQueuedPrompts` return nothing; each only posts a message to the parent frame. When the session has ended, the chrome's `enqueuePrompt` returns false and the page is told nothing.
- **Verified, tested:** a page script gets `lavish:queuedAnchors` from the parent when an element-anchored prompt joins the queue. A button that waits 1.5 s for that message after a press can tell saved from not saved.
- **Verified, tested:** press with text and press without text both arrived at `lavish-axi poll` at once (tag `annoys`, the page, section and selection in `data`) with `sendQueuedPrompts()` called right after `queuePrompt`; the Conversation panel showed 👀 Seen for each.
- **Verified, tested:** after `lavish-axi end`, the chrome disables its own controls and the iframe cannot be clicked by a real pointer (Playwright's click timed out on "enabled and stable"). A scripted `el.click()` on the button then showed "not saved ✗" in two runs of three; the first run showed "sent ✓" (cause not found; the end may have posted `queuedAnchors` within the 1.5 s).
- **Verified, tested:** a text selection made in the page before the press reaches the poll as `data.selection` (a third press: `"Some text under section two."`). The first two presses had no selection and sent `""`.
- **Not tested:** a press when the Lavish server has stopped; a press after the section heading changes by scrolling (the test page fitted one screen, so `section` was always the `h1`); a screenshot through `queuePrompt`.
- Answers open question 3 below: the return value shows nothing; the ack message is the signal.

## Open questions

1. Do queued, unsent prompts survive an idle server shutdown (30 min default)? Test it, or read `dist/`.
2. Can `queuePrompt` take a screenshot or only text and data? Can the DOM snapshot be relied on as context?
3. What does `window.lavish.queuePrompt` do when the session has ended: error, silent drop, or a return value the button can show? Needed so the button never fails silently.
4. GitHub Docs "Was this helpful?": no primary source found; Google's current in-product tool is documented only through help pages.
5. NN/g, Sentry and PostHog describe products with many users; none addresses a single-user, single-agent loop like this one.
