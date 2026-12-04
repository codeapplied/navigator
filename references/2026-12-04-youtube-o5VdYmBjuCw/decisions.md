source: assistant-distillation
origin: references/2026-12-04-youtube-o5VdYmBjuCw/text.md

# Decisions: GTM Engineering, Explained w/ Jatin Gupta

Outcome chosen by the job seeker: **B, it describes me**, through `/yaarjoy-navi-ingest`.

| What | Became |
|---|---|
| Video and speaker | `artifact` #128 (video, public, not own work) and `party` #13, confirmed |
| 8 claims, each quoted with timestamp | `viewpoint` #28 to #35, stance `quoting`, all confirmed and endorsed **agree** (job seeker's reasons: "I agree because i think in the same way", "yes i agree") |
| Facts, goals, skills | none drafted: his experience, not the job seeker's |
| Operator's card | none: nothing built that decides for the user |

Claims checked against independent sources: none; nothing was built on them. His figures (Clay valuation, Exa growth, 60% deal-size rise) are unchecked and unused.

## How the text was read

- `yt-dlp` 2026.11.23 installed (`uv tool install`) and tried first: YouTube refused the VM's cloud IP ("Sign in to confirm you're not a bot").
- `youtube-transcript.io` API (job seeker's key in `~/.config/youtube-transcript-io.env`, outside the repo) returned the captions; 1 of 25 free tokens used. The key was pasted in chat, so it counts as exposed: the job seeker is to replace it.
- `yt-dlp` stays installed, unused; `faster-whisper` was not installed.

## Raised by the job seeker, not done here

In the Read-back the job seeker said to stop asking such questions, to fill gaps from how a GTM or AI engineer works, and to change the rule so a Fact is taken even with no tool, duration or date stated (answers to open questions 157 and 158). That reverses the confirm rule in `portfolio/portfolio.md` and `yaarjoy-navi-ingest`: it needs its own issue and a start check before any change.
