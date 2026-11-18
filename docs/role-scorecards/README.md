# Role scorecards

What each title family (`CONTEXT.md`) is hired to produce, and the KPIs the hiring side judges it on, quoted from the saved postings (`market_posting`, `market_need` in `navigator.db`). A Document is written from these KPIs back to the job seeker's work, never from the work forward (the job seeker, 2026-11-19, #1015: "if a professional built dashboards, reports and create data stories, what would be the purpose? how does it help the team? whats the kpi of that professional in context?").

| Family | File | Postings read (2026-11-19) |
|---|---|---|
| GTM engineering / RevOps | [gtm-revops.md](gtm-revops.md) | 14 |
| BDR / outbound | [bdr-outbound.md](bdr-outbound.md) | 14 |
| Founder's Office / BizOps | [founders-office.md](founders-office.md) | 10 |
| Growth / e-commerce marketing | [growth-marketing.md](growth-marketing.md) | 8 |
| Sales / business analyst | [sales-analyst.md](sales-analyst.md) | 6 |

## Each row

- **K<n>**: one outcome the job is hired to produce, with how it helps the team and the KPI that measures it.
- **Posting words**: a line quoted from a saved posting, with its company. It is evidence of the need, never text for a Document (#1010).
- **Proof ladder**, weakest to strongest: claim only → scale → adoption → time saved → data quality → a decision changed → a business metric moved. A Bullet climbs as high as its confirmed Facts reach.

## Refreshing

When a family gains 5 or more new postings, re-read its needs and rewrite its rows:

```
sqlite3 -readonly -safe /home/joy/navigator-data/navigator.db "SELECT p.company, n.code, n.wording FROM market_need n JOIN market_posting p ON p.id=n.posting_id WHERE p.family='<family>' AND n.kind IN ('work','must') ORDER BY n.code"
```

Update the date and count in the table above.
