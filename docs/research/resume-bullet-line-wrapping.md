# Research: does a resume bullet wrapping to a second line look worse?

Sources were read on 2026-09-23. Question: when a bullet inside a fixed-width table cell wraps to a second visual line (rather than being forced onto exactly one line), is that a real readability/professionalism defect, or a normal, acceptable outcome? This is a pure human-reader design-taste question, separate from this repo's existing ATS-parsing research (`docs/research/latex-engine-ats.md`).

Confidence tags, reused from `docs/research/resume-fit-frameworks.md`:

- **Verified**: I fetched the page and the claim is on it.
- **Search-only**: seen only in a search-result excerpt; I could not fetch or confirm the exact wording on the page.
- **Secondary**: a coach, blog, or resume-builder page — practitioner opinion, not a research body or a primary design-standards source.
- **Folk**: widely repeated, no primary source found.
- **Judgement**: my synthesis from the sources plus this project's context. Not itself a sourced claim.

## Bottom line

**No authoritative source treats a bullet wrapping to a second line as a defect.** The closest thing to a consensus among resume-writing sites is the opposite of the old builder's rule: a 2-line bullet is explicitly called normal and acceptable, and the thing to avoid is a **third** line, not a second. I found no career-coaching source, no typography source, and no recruiter-behavior source that says "one visual line" is a standard or a quality bar. The "uniform one-line bullet rows" rationale in the old builder's TEMPLATE.md is not corroborated anywhere I could find — it reads as a house style choice, not an externally documented practice.

Where there is a real, sourced concern, it is narrower than "did it wrap at all":

1. **Three-plus lines is treated as too long** by essentially every resume-writing source I found (all Secondary/practitioner, but converging independently — see §1).
2. **A wrapped line with no hanging indent is visually ambiguous** — it can't be told apart from a new bullet at a glance. This is a real typographic concern, backed by how hanging indents are actually defined and by the fact that hanging indent is the *default*, automatic behavior of both the CSS list box model and (per multiple practitioner sources) word processors — not a manual affordance authors have to opt into (§2). This is the one place the old rule's "visual consistency" language has some real teeth — but the fix is a hanging indent, not banning wraps.
3. **A "runt" (a single short word or fragment alone on the wrapped line)** is called out by name as something to avoid, independent of whether wrapping itself is fine (§1, §2).
4. Recruiter-reading-behavior research (the 6-second scan, the F-pattern) is real but was never measured against bullet-level line wrapping — it's about which *fields* (title, company, dates) get attention in the first pass, not about counting lines within a bullet. Citing it to justify a one-line rule is an extrapolation the original studies don't support (§3).
5. There is an explicit contrarian position — a hiring-committee perspective that bullet formatting choices are never commented on at all, and what matters is clarity and correctness, not the formatting rule itself (§4).

For this repo's context (a bullet in a bordered table cell, wrapping cleanly to 2 lines, page-fit separately hard-gated at one page): **wrapping to 2 lines is not a defect to block a build over.** If anything is worth hard-gating, it is a 3rd line, and — separately — the *cell's* wrap behavior having a hanging indent so a wrapped line doesn't read as a second bullet. Neither of those is what the old rule enforced (it blocked on *any* wrap, at the LaTeX-measured-width level).

---

## 1. Career-coaching / resume-writing guidance: bullet length vs. wrapping

**No book, university career center, or well-known career site I found states a one-line bullet rule.** What I found instead, repeatedly and independently, across resume-focused sites:

- StoryCV directly asks "Should Resume Bullet Points Be One Line?" and answers **no**: "A two-liner is never a failure of editing, provided every single word is earning its keep." Its stated rule of thumb: one line is the default, two lines is for an achievement too big to compress, and the second line should not be a "runt" — should not end in a single stray word `[STORYCV]` (**Secondary**; practitioner opinion, no external citation for the rule itself, verified by direct fetch).
- Extern: "each bullet should be one to two lines... If a bullet wraps to three lines, it's too long and needs to be split or trimmed." No recruiter data is cited for the length rule itself; the only cited figure (TheLadders eye-tracking study) supports scan-time, not line-count `[EXTERN]` (**Secondary**, Verified by fetch).
- airesume.guru: "one to two lines — roughly 15 to 30 words... never spill past two." Frames one line as "punchy impact" and two lines as appropriate for "complex achievements," not a defect `[AIRESUME]` (**Secondary**, Verified by fetch).
- Indeed's career-advice content (a widely-used, non-academic but broadly cited career site) also lands on "keep bullet points to one or two lines" as the target, without saying a 2-line bullet looks unprofessional `[INDEED]` (**Search-only**).
- ResumeWorded, CareerAddict, hireflow.net and others converge on the same 1–2-line target with the same "3 lines = too long" cutoff `[RESUMEWORDED][HIREFLOW]` (**Search-only**, consistent across independently written pages — not one source repeated).

**What none of these say:** none frames a bullet reaching exactly 2 lines as a scannability or professionalism problem in itself. The recurring concern is specifically the *third* line, and separately, a short "runt" word stranded alone on the wrapped line.

**Institutional career centers already used as primary sources in this repo are silent on the specific question.** I re-checked MIT CAPD's "Career toolkit: Crafting an effective resume" page (already cited in `resume-fit-frameworks.md` as `[MIT-TOOLKIT]`) directly for bullet line-length guidance: it says nothing about experience-bullet line count. The only "two lines" language on that page is about the optional coursework section, not bullets `[MIT-TOOLKIT-RECHECK]` (Verified by fetch, 2026-09-23). I did not find equivalent bullet-length guidance on Harvard FAS or Yale OCS's resume pages via search. **This is a real gap**: the most authoritative sources this project already trusts (university career centers) do not weigh in on wrapping at all.

## 2. Document design / typography: hanging indents for wrapped list items

The real typographic question isn't "does it wrap" but "does the wrapped line visually read as a continuation, or as a new item."

- **Hanging indent is the named mechanism for this**, and it's described as the normal way lists are typeset, not an optional flourish. Matthew Butterick's *Practical Typography* (a widely cited, independently published typography reference, not resume-specific): "It's possible to set a negative first-line indent, or *hanging indent*. Hanging indents are used in lists to create a rectangular text block with a list bullet that dangles off to the left" — and separately warns against a hanging indent with no bullet at all `[BUTTERICK]` (**Verified** by direct fetch of `practicaltypography.com/first-line-indents.html`). Butterick does not phrase this as "mandatory," but the framing — this is simply what hanging indents *are for* in list-typesetting — treats it as the default expectation, not a special case.
- **This default is not something authors typically have to build by hand — it's the platform default.** On the web, the CSS `list-style-position` property defaults to `outside`, which keeps the bullet marker outside the item's text block; the practical effect (confirmed by how every browser renders a `<ul>`/`<li>`) is that a wrapped line aligns under the item's *text*, not under the bullet, automatically `[MDN-LSP]` (**Verified** the "outside is the default" claim by direct fetch of MDN; the alignment behavior itself is standard, observable browser rendering rather than a line MDN spells out explicitly — treat that specific claim as **Judgement**, testable directly).
- Word processors apply the same convention by default for bulleted lists, per multiple practitioner Q&A threads, though I could not confirm this cleanly from Microsoft's own docs — one Microsoft Q&A thread I fetched involved a user with a *misconfigured* hanging indent (wrong tab-stop alignment), not a clean statement of default behavior, so I'm not citing it as proof `[MSQA]` (**Search-only / inconclusive** — noted so as not to overclaim).
- **Widows/orphans are a different, mostly inapplicable concern.** "Widow" and "orphan" specifically describe a paragraph-line stranded across a *page or column break* — not a line simply wrapping within one block of text on one page `[WIDOWS]` (**Verified** by fetch: Superside and other typography glossaries define both terms around page/column breaks). Since this repo's resume is a single page with no internal column break inside a bullet's cell, the widow/orphan concern as classically defined does not actually apply to a bullet wrapping inside a table cell. The one piece of that cluster of concepts that *does* transfer is the **"runt"** — a single short word or fragment left alone on the last line — which multiple resume-writing sources flag by name as worth avoiding, independent of the widow/orphan page-break mechanism `[WIDOWS][STORYCV]`.

**Synthesis for this repo (Judgement):** the typography literature's real, sourced concern is not "did the bullet wrap" but "when it wraps, does the wrapped line get a hanging indent (so it reads as a continuation) and does it avoid leaving a lone short word." If the current table-cell layout already indents wrapped bullet lines to align with the bullet's own text (not the left cell edge / bullet marker), that satisfies the sourced concern. If it doesn't — if the wrapped line starts flush left at the same indent as the bullet marker, exactly as the question describes — that is the one place where there's real backing for treating it as a defect, but the fix is adding a hanging indent to the cell's paragraph style, not blocking the build on any wrap.

## 3. Recruiter/hiring-manager reading behavior

- The "recruiters spend 6 seconds on a resume" figure traces to a single, small 2012 eye-tracking study of about 30 recruiters, commissioned by the job site TheLadders; a 2018 follow-up put the figure at 7.4 seconds `[LADDERS-SUMMARY]` (**Search-only** — I could not locate TheLadders' original report still hosted; summarized via a secondary retrospective, `simplify.jobs`, which I did fetch directly and which itself flags the study as "small" and "fourteen years old," urging it be read as "a rough gauge of a real behavior, not a law of physics" `[SIMPLIFY]` (**Verified** by fetch)).
- What that scan actually measured: attention concentrated on six fields — name, current and previous title/company, employment dates, and education — not on reading bullet text at all. The six seconds is a recruiter deciding *whether to read*, not reading `[SIMPLIFY]` (Verified).
- The F-pattern (or F-shaped) reading pattern, from Nielsen Norman Group's foundational eye-tracking research, is about how users scan **web content areas** generally, not resumes specifically. NN/g's own article states the pattern is the *default only when there are no strong cues to attract the eyes toward meaningful information*, and explicitly says "scanning does not always take the shape of an F" `[NNG]` (**Verified** by direct fetch of `nngroup.com/articles/f-shaped-pattern-reading-web-content/`). NN/g's article does not analyze line-wrapping or bullet-level scanning at all — resume-industry blogs are the ones applying the F-pattern label to resumes, not NN/g itself.
- **No source I found — primary or secondary — measured or claimed that a 2-line bullet is read worse, skipped more, or scored worse than a 1-line bullet.** The 6-second and F-pattern findings are being borrowed by resume-advice sites to justify concision in general; neither actually isolates line-wrap as a variable. Treating them as evidence for a hard one-line rule is an extrapolation past what the studies measured.

## 4. Contrarian / "it doesn't matter" takes

I looked specifically for sources saying bullet-formatting rigidity is overthought, not just sources saying it matters.

- A hiring-committee perspective surfaced in search results (from a discussion thread on resume bullet formatting): "not once have I nor anyone else on the hiring committees commented on bullet points vs no bullet points... what does matter is that your resume is clear, legible, technically correct, sufficiently succinct while at the same time being impressive" `[HIRING-QUOTE]` (**Search-only** — I could not confirm the original page/author beyond the search excerpt, so treat as anecdotal, not authoritative, but it is a genuine "doesn't matter" position, not a confirming one).
- General resume-advice content elsewhere in the same search results independently used phrases like "don't overthink it" regarding bullet symbols and bullet counts, and one source explicitly dismissed structured-bullet frameworks (STAR, XYZ) as "bloated" and something that makes people "overthink" `[OVERTHINK-SEARCH]` (**Search-only**, low individual trust, but a real second data point for "form matters less than content").
- I found **no source, of any trust level, arguing the opposite** — i.e., no source explicitly defends a hard one-line-only rule as necessary or claims a 2-line bullet is a mistake. The one-line stance was not present anywhere in the guidance I read; only "1–2 lines fine, 3+ is too long" appeared. In that sense, the strict one-liner rule the old builder enforced doesn't have a "pro" camp to weigh against the "doesn't matter" camp — it's simply absent from the literature I could find, on either side.

## Open uncertainties

- Everything in §1 and §4 is practitioner/SEO career-advice content (Secondary or Search-only), not peer-reviewed research or an institutional style guide. The convergence across many independently written pages (1–2 lines fine, 3+ too long, avoid a runt) is suggestive of real practitioner consensus, but it is not "verified" in the sense this repo's confidence scale uses for a primary source.
- I could not confirm from Microsoft's own documentation (only from an inconclusive community Q&A thread) that Word's bulleted-list default applies a hanging indent to wrapped lines. The CSS default-behavior claim (§2) is on firmer footing because MDN states `outside` is the default, even though the wrap-alignment consequence itself is my own inference/observation, not an MDN sentence.
- I did not test this repo's actual table-cell CSS/LaTeX output to see whether wrapped bullet lines already get a hanging indent. That's a direct, checkable fact about this codebase's own layout, not a research question — worth a quick look at the render before deciding whether §2's caveat even applies here.
- No primary recruiter-behavior study (eye-tracking or otherwise) that isolates bullet-level line-wrapping as a variable was found. If one exists, it wasn't surfaced by these searches.

---

## Sources

Verified (fetched directly):

- `[STORYCV]` StoryCV, Should Resume Bullet Points Be One Line?: https://story.cv/blog/articles/should-resume-bullet-points-be-one-line
- `[EXTERN]` Extern, How Many Bullet Points Per Job on Resume?: https://www.extern.com/post/resume-bullet-points-guide
- `[AIRESUME]` airesume.guru, How Long Should Resume Bullet Points Be?: https://airesume.guru/blog/resume-bullet-point-length-the-science-of-saying-more-with-less
- `[MIT-TOOLKIT-RECHECK]` MIT CAPD, Career toolkit: Crafting an effective resume (re-checked for bullet-length guidance specifically): https://capd.mit.edu/resources/career-toolkit-crafting-an-effective-resume/
- `[BUTTERICK]` Matthew Butterick, Practical Typography — First-line indents: https://practicaltypography.com/first-line-indents.html
- `[MDN-LSP]` MDN Web Docs, list-style-position: https://developer.mozilla.org/en-US/docs/Web/CSS/list-style-position
- `[SIMPLIFY]` Simplify, Do Recruiters Really Only Look at Your Resume for 6 Seconds?: https://simplify.jobs/blog/6-second-resume-rule
- `[NNG]` Nielsen Norman Group, F-Shaped Pattern of Reading: Misunderstood, But Still Relevant: https://www.nngroup.com/articles/f-shaped-pattern-reading-web-content/
- `[WIDOWS]` Superside, Widows vs. Orphans in Typography: How to Spot and Fix Them: https://www.superside.com/knowledge/widows-vs-orphans

Search-only or inconclusive (excerpt seen, not independently confirmed on the page, or the fetched page didn't settle the question):

- `[INDEED]` Indeed Career Advice, How To Write Excellent Resume Bullet Points: https://www.indeed.com/career-advice/resumes-cover-letters/resume-points
- `[RESUMEWORDED]` Resume Worded, How Many Bullet Points Per Job Should You Include: https://resumeworded.com/blog/bullet-points-per-job-on-resume/
- `[HIREFLOW]` Hireflow, The Best Resume Bullet Length: Too Short vs Too Long: https://hireflow.net/blog/the-best-resume-bullet-length-too-short-vs-too-long
- `[LADDERS-SUMMARY]` TheLadders 2012/2018 eye-tracking studies, as summarized secondhand (original report not located as still hosted): referenced via `[SIMPLIFY]` above and https://resumeheatmap.com/eye-tracking-study
- `[MSQA]` Microsoft Q&A, How to stop this hanging indentation on the second line of a bullet point (Word for Mac) — inconclusive, describes a misconfigured case, not a clean statement of default behavior: https://learn.microsoft.com/en-us/answers/questions/5858178/how-to-stop-this-hanging-indentation-on-the-second-line-of-a-bullet-point
- `[HIRING-QUOTE]` "Not once have I ... commented on bullet points vs no bullet points" — hiring-committee anecdote surfaced via search, original page not independently confirmed
- `[OVERTHINK-SEARCH]` Assorted resume-advice pages dismissing bullet-formatting rigidity ("don't overthink it," STAR/XYZ called "bloated") — seen only via search excerpts

Not corroborated / explicitly checked and found silent:

- Harvard FAS Mignone Center and Yale OCS resume pages (already used as primary sources in `resume-fit-frameworks.md`) did not surface bullet line-length guidance in search; not independently re-fetched for this specific question.
- No source, of any trust level, was found arguing *for* a strict one-line-only bullet rule. The old builder's TEMPLATE.md rationale ("visual consistency" of uniform one-line rows) appears to be this project's own house-style judgement, not a documented external practice.
