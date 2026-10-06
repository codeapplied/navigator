---
name: yaarjoy-navi-apply-jobs
description: Automates reviewing job postings from a source, presents each for your approval, and upon approval initiates the existing Navigator application workflow.
---

# Apply Jobs

`/yaarjoy-navi-apply-jobs [source]`. Review your profile first: read `portfolio/portfolio.md`. The skill iterates through job postings, presents each for your explicit approval, and upon approval opens the job URL in Playwright browser for you to proceed with the existing application workflow (or can auto-fill from profile if preferred). After you signal completion, it logs the outcome via `/yaarjoy-navi-log-outcome`.

## How It Works

1. **Load Profile**: Reads your applicant details, capabilities, working style, traits, and narrative context from `portfolio/portfolio.db`.
2. **Source Job Postings**: 
   - If `[source]` URL provided, extracts job listings from that page.
   - If no source, uses currently loaded Playwright browser page.
   - Supports major job boards (LinkedIn, Indeed, Greenhouse, Lever, etc.) with built-in selectors.
3. **Present Each Job**: For each posting, shows:
   - Company name and logo (if available)
   - Job title
   - Location and work arrangement (remote/hybrid/on-site)
   - Seniority level
   - Salary range (if disclosed)
   - Brief description snippet
   - Direct application URL
   - Fit assessment based on keyword matching with your profile (skills, titles, etc.)
4. **Wait for Approval**: Prompts for your explicit "yes" or "no" for each job.
   - "yes": proceeds to application step
   - "no": skips to next job
   - "stop": ends the process
5. **Application Step**: 
   - Opens job URL in Playwright browser (if not already)
   - Waits for your go-ahead ("done" or "next") to proceed with manual application
   - OR optionally auto-fills common fields from your profile (configurable)
6. **Log Outcome**: After you signal application completion, runs `/yaarjoy-navi-log-outcome` to record:
   - Status: `applied` (or `skipped` if you changed mind)
   - Timestamp
   - Any notes you provide
7. **Track Progress**: Saves state to allow resumption later (stores last processed job index and source).

## Configuration

- **Auto-fill**: Set `APPLY_JOBS_AUTOFILL=true` in environment to enable automatic form filling from profile data.
- **Max jobs per run**: Defaults to 50; set `APPLY_JOBS_MAX=20` to limit.
- **Delay between jobs**: Defaults to 5 seconds; set `APPLY_JOBS_DELAY=10` to increase.

## Integration

Uses existing Navigator components:
- Profile data: `portfolio/portfolio.db`
- Application tracking: `data/navigator.db` (applications table)
- Outcome logging: `/yaarjoy-navi-log-outcome`
- Document writing: `/yaarjoy-navi-write` (if you want to prepare materials first)
- Browser automation: Playwright MCP server

## Example Usage

```
/yaarjoy-navi-apply-jobs https://www.getcargo.ai/jobs
```
Will iterate through GTM engineering jobs on Cargo, present each for your review, and upon your approval open each job page for you to apply manually.

## Notes

- Always respect rate limits and terms of service of job boards.
- The skill does not submit applications automatically; you maintain control over each submission.
- For bulk automated applications, consider using specialized job application services instead.