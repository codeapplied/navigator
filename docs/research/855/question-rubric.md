# Rubric: label one start-check question (#855)

Each item is one question Claude put to the job seeker during the start check of a GitHub issue, with the job seeker's reply word for word. Two files go with it: the issue **as it stood when asked** (body and comments rebuilt from GitHub's edit history to that moment) and the issue **as filed** (its first body).

Read the question, the reply, and both issue files. Then give exactly one label:

| Label | Meaning | Test |
|---|---|---|
| `a` | **Reading failure** | The answer was already in the issue as it stood when asked (body or comments): a decision, a quote, a Done-when line, a Scene, a choice already ticked. Claude should have read it instead of asking. Quote the line. |
| `b` | **Filing failure** | The answer was not in the issue when asked, but it was knowable when the issue was filed: the person filing it had the fact or intent (it is in the quoted ask, the chat that filed it, or follows directly from what the issue says it wants) and didn't write it down. A missing Why, a vague Done-when, an unstated scope, the job seeker's own reason never quoted. |
| `c` | **Real decision** | Only the job seeker could decide it, and it was new at that moment: a trade-off on what they get, pay or risk, a reversal, a new cost or bot, a pick between options nobody had settled, information only they hold that the issue had no reason to hold. |
| `g` | **Bare go** | Claude asked only for a go, a yes or an ok on a plan with nothing left open: "ready to start?", "say go", "small path, go?", "yes to carry out what you just asked for". No fact or choice was missing; the ask was process. |
| `x` | **Not a start-check question** | Not about the issue's start at all: Claude asked the job seeker to do a step and report (switch an account, open a tab), or the exchange is about something unrelated to the issue. |

Rules for close calls:
- The reply accepts Claude's recommendation word for word ("yes", "go", "1 yes", the suggested box) **and** the issue already said the same: `a`.
- The reply accepts the recommendation, the issue was silent, and any reasonable filer would have known it: `b`. If the filer could not have known it: `c`.
- A go ask is `g` whenever nothing else was open in that message, whatever the issue said about who starts. If the message also asked something real, label that instead.
- A situation that arose after filing (another chat holds the claim, the work is half built, a blocker turned out different): `c`.
- The reply changes or rejects Claude's plan with new information or a new preference: `c`, even when the question was badly put.
- The reply says "unclear", "what do you mean", or asks a side question first: still label the question Claude asked, as if it had been clear. Never `x` for that.
- Several questions in one message: label by the one the reply mostly answers; if the reply answers a mix, label by the first one that is `c`, else the first.

Output one JSON object per item, one per line, nothing else:

```
{"id":"q001","label":"a|b|c|g|x","why":"one line; for a, quote the issue line","confidence":"high|low"}
```
