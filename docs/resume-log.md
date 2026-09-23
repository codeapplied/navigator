# Resume log

The lightweight, hand-written replacement for `build_log` (the old `build-log.ts` wrote this to `navigator.db`; there's no code doing it now). One entry per finalized Resume — appended by the agent per `docs/agents/resume-curation.md` step 7, never edited or removed once written. This is the only record of what a submitted Resume actually claimed; if it isn't here, it isn't recorded anywhere.

Historical builds from before this doc existed are in `navigator.db`'s `build_log` table (rows 1–9) — left as-is, not migrated.

## Format per entry

```
## <date, UTC ISO> — <target/role> — <company, if for a stated Job>
- PDF: <path under data/resumes/>
- Experiences cited: <experience ids and org names>
- Key claims and their Facts: <bullet text (or a short paraphrase) -> fact id(s)>
- Gaps knowingly left unaddressed: <list, or "none">
- Claim limits checked: <limit id/subject -> how it was honored>
```

## Entries

(none yet)
