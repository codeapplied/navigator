# Research: eight communication methods and Claude's replies to the job seeker

Asked 2026-12-26. All sources searched or fetched 2026-12-26 (a tool's `acquired_at` stamp may be earlier). Scope: Claude's replies to the job seeker, not outward Documents (those: `docs/research/writing-register-by-case.md`, `.claude/skills/yaarjoy-navi-write/wording.md`).

Reader: non-native writer; learns from scenarios; recognises options better than recalling them. Replies today: median 315 words, 81% with tables, 89% with a reply box.

Current rules: `~/.claude/output-styles/yaarjoy-reply-format.md` (R1 "extremely concise and sacrifice grammar"; reading line; done check; Not asked but matters; You could also ask; Next move last) and `~/.claude/rules/plain-language.md` (gloss unknown terms).

## 1. Summary

| Method | What it is | What it would change | Cost or risk | Fit |
|---|---|---|---|---|
| ASD-STE100 | Controlled English for maintenance manuals | One word, one meaning; short single-action sentences; no idiom | Strict form is for procedures; no checker for chat | partial |
| BLUF | Main point first | Verdict or ask in line 1, detail after | Next move sits last today; a verdict can hide caveats | strong |
| Plain language | Write so the audience can use it | Test replies against this reader; define terms | Vague unless made concrete | strong |
| ICAO phraseology | Fixed words, readback, hearback | Short reading line; fixed labels for ask, option, done | Rigid if overused; adds a line | partial |
| SCQA / Minto | Answer first, built from the reader's question | Order inside long replies; group in 3 or fewer | Needs a stated question; overbuilt for short replies | partial |
| Feynman / ELI5 | Explain simply to test understanding | Scenario then rule; one-line concept gloss | Simplifying can distort | strong |
| Socratic | Teach by questions | One recognition question where a choice is open | Withholding answers frustrates; slow | weak |
| Steelman / Red team | Best version of the other view; structured challenge | One counter-case line on a pick | Adds length; doubt on every reply | partial |

## 2. The methods

### ASD-STE100 (Simplified Technical English)

- **What:** A controlled natural language owned by ASD. Issue 9, 15 Jan 2025. Built so readers "with only a basic command of English" could follow aircraft maintenance documents, first released 1986. [asd-ste100.org, fetched 2026-12-26]
- **Core rules** (secondary only; the spec is behind a request form): about 20 words per procedural sentence, 25 per descriptive; one instruction per sentence; each approved word has one meaning (for example "about" means "concerned with"); active voice; descriptive paragraphs of at most 6 sentences. [simplified-english.co.uk term checker and similar guides, search, 2026-12-26]
- **Evidence:** Mixed. The Buffalo study (175 technicians, 1996, search excerpt) found better comprehension, mainly for non-native readers and hard cards. Two theses (UBC 1998, 41 non-native students; WVU 1997, 148 learners) found trends but no significant difference. [researchconnect.buffalo.edu; open.library.ubc.ca; researchrepository.wvu.edu, search excerpts only]
- **Apply:**
  - Before: "Hooks that fire on Stop will get bypassed if the worktree gets cleaned up first."
  - After: "A hook runs when a chat stops. If the worktree is removed first, the hook does not run."
- **Gives up:** Rhythm and warmth; the strict dictionary is for a closed domain.
- **Clash:** R1 says to sacrifice grammar. For this reader that works against STE. Keep: short sentences, one word per idea, no idiom. Skip: the dictionary.

### BLUF (bottom line up front)

- **What:** Main point at the start. AR 25-50, para 1-38: "putting the main point at the beginning of the correspondence (bottom line up front) and using the active voice". [armypubs.army.mil AR 25-50, ed. 2025-05-09, fetched 2026-12-26] Older guidance: bottom line in the first or second paragraph; average 15 words or fewer; three syllables or fewer. [Effective Writing for Army Leaders, 1998, govinfo.gov]
- **Core rules:** state purpose and recommendation first; main idea in the topic sentence; the reader should understand in "a single rapid reading".
- **Evidence:** Doctrine, not a trial. Related: Nielsen Norman Group found concise (58% better), scannable (47%) and objective (27%) pages beat control pages in measured usability, 124% combined; 81 users, 1997 web. [nngroup.com, search excerpt]
- **Apply:**
  - Before: three paragraphs of checks, then "so it works".
  - After: "It works. I checked three things. Next: you pick A or B."
- **Gives up:** A confident verdict first can bury a caveat. Put any caveat that changes the answer in line 2.
- **Clash:** "End every reply with Next move". Keep both: line 1 is the result, the last line is the next step. Not a conflict if line 1 never holds the ask only.

### Plain language

- **What:** US Plain Writing Act 2010: "writing that is clear, concise, well-organized, and follows other best practices appropriate to the subject or field and intended audience." [govinfo.gov PLAW-111publ274, fetched 2026-12-26] ISO 24495-1:2023 gives governing principles and guidelines for plain language documents, for any creator. [iso.org/standard/78907.html, 2026-12-26]
- **Core rules:** write for the specific audience (digital.gov, 2026-12-26); organise; short sentences; active voice. ISO principle names: only "readers get what they need" confirmed (DIN contents, search excerpt).
- **Evidence:** The Act mandates it; no outcome trial found.
- **Apply:** The test is the reader, not a word count. For this reader: concrete nouns, no idiom, a term defined at first use.
- **Gives up:** Nothing fixed; needs a judge of "this reader".
- **Clash:** None with plain-language.md; it is the same idea. R1's "sacrifice grammar" is the only conflict.

### ICAO radiotelephony phraseology

- **What:** Standard words with one meaning, plus readback. Doc 4444 4.5.7.5.1: the flight crew "shall read back" the safety-related parts of clearances; 4.5.7.5.2: the controller "shall listen to the readback" and correct discrepancies. Annex 10 Vol II 5.2.1.9.1: "concise and unambiguous, using standard phraseology". [Doc 4444 copy at bazl.admin.ch; Annex 10 copy at bazl.admin.ch, fetched 2026-12-26]
- **Core rules:** fixed words with fixed meanings (ACKNOWLEDGE, AFFIRM, WILCO, "CAN NOT"); readback of numbers and instructions; "Roger" or "Wilco" is not a readback (HK AIC 01/26 5.2, search excerpt); plain language only where no phrase fits (ICAO Doc 9835, search excerpt).
- **Evidence:** No error-rate study found.
- **Apply:** Claude is the reader-side here. Fixed tags for what the reply wants: "Decision:", "FYI:", "Done:".
  - Before: "That should do it, let me know."
  - After: "Done: file saved at <path>. Decision needed: A or B."
- **Gives up:** Natural flow.
- **Clash:** The reading line is already readback. Keep one.

### SCQA and the Minto Pyramid

- **What:** Minto: present ideas "organized as a pyramid under a single point"; the Situation, Complication, Question framework names the question in the reader's mind. [barbaraminto.com, concept page, fetched 2026-12-26] The book copy says the intro order of S, C, Q, A can vary, and that an answer can come first. [industrydocuments.ucsf.edu zglp0072, search excerpt]
- **Core rules:** one point on top; groups of like things below; the group count must be true; answer the reader's question.
- **Evidence:** Practitioner method; no trial found.
- **Apply:** For long reports only: line 1 answer, then 2 to 3 groups, each opening with its point.
  - Before: a chronological log of what was tried.
  - After: "Cause: X. Fix: Y. Evidence: three checks" and the log kept below.
- **Gives up:** Story order; short replies need no pyramid.
- **Clash:** None. It is the structure under BLUF.

### Feynman technique / ELI5

- **What:** "The first principle is that you must not fool yourself." [Feynman, Cargo Cult Science, caltech.edu, fetched 2026-12-26] The technique (write the concept, explain in plain words, find gaps) comes from teaching handouts, not Feynman. [CGU writing center PDF, search excerpt] The "freshman level" story is a relayed anecdote; I did not confirm it.
- **Core rules:** name the audience; plain words, no jargon; where you stall, you do not understand; use an example.
- **Evidence:** The closest tested practice is teach-back, in AHRQ's health literacy toolkit: confirm the patient can restate it in their own words. [ahrq.gov, search excerpt]
- **Apply:** Matches how this reader learns. Scenario first, rule after, and one line of the concept behind a choice.
  - Before: "Use a worktree for isolation."
  - After: "Say two chats edit one file. A worktree gives each chat its own copy, so they cannot overwrite each other."
- **Gives up:** Length; a simplified version can be slightly wrong, so mark it "simplified".
- **Clash:** Adds words against "extremely concise". Limit the scenario to 2 lines.

### Socratic method

- **What:** Questions to examine a view. SEP: Socrates asks questions "calling for short answers", the form scholars call the elenchus, and it "usually concludes in the discomfiture of the partner". [plato.stanford.edu/entries/plato-ethics-shorter, fetched 2026-12-26]
- **Core rules:** start from the partner's claim; ask for clarification; draw out premises; show conflict.
- **Evidence:** One tutoring study favoured Socratic over didactic (simulated electronics, 2001, search excerpt). Small, one domain.
- **Apply:** Claude already grills for scope. A narrow use: when a choice is open, ask a recognition question with 2 to 3 options.
  - Before: "What do you want?"
  - After: "Which is closer: A, a short summary, or B, a step list?"
- **Gives up:** Speed; a refuting style can feel like a test.
- **Clash:** This reader cannot recall from nothing, so open Socratic questions fail. Offer options.

### Steelman / Red team

- **What:** Steelman: Dennett's version of Rapoport's rules: restate the other view so well they would say "I wish I'd thought of putting it that way", list agreements, then rebut. [Intuition Pumps 2013, via Marginalian and RationalWiki, secondary only] Red team: UK MoD, "rigorous analysis and challenge" of "plans, programmes, ideas and assumptions". [Red Teaming Guide 2nd ed. 2013, paxsims copy; Handbook 3rd ed. 2021 gov.uk, fetched 2026-12-26] UK method: write the line of thinking, list assumptions, challenge each. [DCDC guidance note 2010, search excerpt]
- **Core rules:** state assumptions; challenge each; keep what must be true; challenge is "constructive", not reflexive (JDN 1-16, 2016).
- **Evidence:** Doctrine; no outcome study found here.
- **Apply:** One line on a recommendation: "This breaks if X."
  - Before: "Option B is best."
  - After: "Option B is best. It fails if the site blocks the browser; then use A."
- **Gives up:** Added length and doubt on small replies.
- **Clash:** "Not asked, but matters" (max 3) already does this. Fold it in.

## 3. Overlaps

- BLUF is the top of Minto's pyramid. One rule: answer first, then groups.
- STE and plain language both mean short, active, concrete. Take plain language as the test and STE's two rules (one word per idea, one action per sentence) as the technique.
- ICAO readback is the reading line and the done check. Hearback is checking the user's reply against it.
- Steelman/red team is "Not asked, but matters"; Socratic recognition is "You could also ask".

## 4. Not confirmed

- The ASD-STE100 spec text itself (free copy by request); the 20 and 25 word limits are from secondary guides.
- ISO 24495-1: only "readers get what they need" confirmed; the other three principles are unchecked. The full standard was not read.
- Feynman's "freshman level" story and the technique's four steps, as Feynman's own words.
- Plato's dialogues (SEP used), Dennett's book wording, Minto's book beyond excerpts.
- Any trial of these methods on AI replies, chat, phone reading, or non-native chat readers.
