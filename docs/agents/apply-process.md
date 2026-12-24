# W1: one Job, start to submitted

The job seeker's own order (2026-12-23, SigNoz, Application 119), locked as W1 on 2026-12-24 (#1257 D1, D8: "take one job at a time, then go for it, then and continue through the workflow until the job is submitted"). This file holds only the order and when each stage is done; each stage points to the one file that holds its rules. Every send (form, message, mail, comment, invite) waits for the job seeker's go on its exact text. Job work runs in any chat, with no issue, start check or pane (#1257 M11).

## One job at a time

- **One Job open** (WIP 1): a run goes S0 to S6, or ends at a skip; the next Job starts only then.
- **The next-jobs list** holds every Job found while one is open (a `find jobs` scan, a second link, a hiring post): `/home/joy/navigator-data/next-jobs.md` (create it on first use), one line each, `<date found> · <company> · <title> · <link> · <source>`, oldest first. Finding never interrupts a run. When a run ends, offer the top line; on the job seeker's pick it starts at S0 and leaves the list.
- **Done per stage**: each stage ends with one line in chat, `S<n> done: <what it found>` ("S1 done: open, Pune hybrid, no deal-breakers"), and the same line in the Application's `notes`, so a broken chat resumes at the next stage.
- **The done line names its rule** (#1272): each "S<n> done" line also names the rule it checked, as the file and section from the Rules column ("S4 done: 5 answers approved; checked form-answer.md, Pay questions"), so a reader can tell the check ran against a rule and not by feel.
- **The stage is stored**: `applications.stage` (S0-S6) holds each open Job's current stage and is set when its "S<n> done" line is written (#1259). A row for a person has `kind = 'person'` and no stage; every count of Jobs reads `WHERE kind = 'job'`.
- **No fit word before S1**: S0 reports what the source shows (roles, poster, link), never which role fits; fit is judged only after the posting is studied (`docs/agents/job-needs.md`, Qualify step 5: never by title, 2026-12-24).
- **First line of each reply** names the workflow and stage ("W1 · S2, SigNoz").

## Stages

| Stage | What happens | Rules | Done when |
|---|---|---|---|
| **S0 Intake** | Any source (a link, a LinkedIn post, a name, a list pick) opens the posting in this chat's own tab (`yaarjoy-navi-browser`), saves its Share, and gets one `applications` row (`prospect`) | `docs/agents/job-needs.md`, Saving a Share; a hiring post: `docs/agents/people-outreach.md`, Hiring mode, step 1 | the row and the chat show company, title, link and source |
| **S1 Qualify** | One table: open, place, posted date (employer's own page), deal-breakers with quotes, quick fit | `docs/agents/job-needs.md`, Qualify (W1 S1) | the job seeker says apply or skip; a skip sets `skipped` with its `skip_reason` |
| **S2 Know the company** | The company dossier: the checklist in `docs/research/company-research-for-candidates.md`, section 8, saved as `/home/joy/navigator-data/companies/<slug>/dossier.md` with the Hunter results and the job board beside it (the job seeker, 2026-12-23: "i dont want lose when the jobs temp folder is cleaned up"). A second role at the same company starts from this file and refreshes only its stale rows. The people list (hiring manager, founders, recruiters, team) with title, place, degree and address grade; follow the company | dossier: section 8; people: `docs/agents/people-outreach.md`, Shared rules (Find the people, Address grade) | every dossier row has a dated fact with a source, or "not found"; every person has a grade or "no address" |
| **S3 Fit check** | The Base Resume against the posting on the review page; each Gap gets lettered versions, the job seeker ticks what happened | `.claude/skills/yaarjoy-navi-write/resume.md`, Fit check | the page is shown and every Gap listed |
| **S4 Form answers** | Light for 1-3 short questions (draft, the job seeker approves); full rounds otherwise (#1257 M5) (brief, job scorecard, motivation lines the job seeker marks, rounds with the cold reader). Every claim holds up to a reader who checks: no study years counted as experience, no industry label used outside its meaning; pay questions follow its Pay questions rule | `.claude/skills/yaarjoy-navi-write/form-answer.md` | every answer is approved |
| **S5 Submit** | Fill from this chat's own Chrome tab; read each field back from a screenshot before Submit (a snapshot's text misses a ticked box or a dropped digit); upload and Submit each wait for the go; record the send the same minute | `.claude/skills/yaarjoy-navi-write/SKILL.md`, Applying | the site's confirmation is seen and the Application is `applied` |
| **S6 First touches** | Intro paths, connection requests and a mail the same day, every text written fresh and signed Navaneeth; the people then go to W2 | `docs/agents/people-outreach.md`, Hiring mode | each person has a touch logged with its `next:` plan |

## After S6

Replies, accepts, follow-ups due and outcomes are W2, the daily check (`docs/agents/notifications.md`). An outcome (screening, interview, rejection) runs `/yaarjoy-navi-log-outcome`.
