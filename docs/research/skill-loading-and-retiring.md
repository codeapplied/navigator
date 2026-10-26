# How Claude Code loads skills, what unused ones cost, and how to retire them

Researched 2026-10-26 for navigator issue #380 (skills `yaarjoy-axi`, `yaarjoy-oracle-cloud`, `yaarjoy-navi-apply-jobs`). Primary sources only. Nothing was installed or changed. Claims no primary source confirms are marked **unverified**.

## Short answer

- The description is the trigger. Every skill's name and description sit in context all session; the body loads only when Claude picks the skill (or you type `/name`).
- Every listed skill costs context on every turn, used or not. The listing has a character budget (1% of the context window per the skills page; a changelog snippet says 2%, so treat the figure as unsettled). When it overflows, descriptions are dropped, least-invoked skills first. Names stay.
- No primary source says to point to skills from CLAUDE.md or AGENTS.md. Anthropic's fix for undertriggering is a better, "pushier" description. The docs go the other way: procedure in CLAUDE.md should move into skills.
- Retiring has four documented routes: `disable-model-invocation: true`, `skillOverrides` (`name-only` / `user-invocable-only` / `off`), a `Skill(name)` deny rule, or delete the folder. `/skill-doctor` reports cost and never-invoked skills.
- A skill with no rule pointing to it is not "unreachable" by the docs' design. Whether it is worth its cost depends on its description and on whether it ever fires. `/skill-doctor` is the official way to find that out.

## 1. How a skill gets loaded

1. Descriptions are always in context; bodies are not. "In a regular session, skill descriptions are loaded into context so Claude knows what's available, but full skill content only loads when invoked." Also: "a skill's body loads only when it's used". Source: Claude Code skills page, intro and "Control who invokes a skill" (https://code.claude.com/docs/en/skills, read 2026-10-26).
2. The description is the trigger. "Claude uses this to decide when to apply the skill." (skills page, Frontmatter reference, read 2026-10-26). Anthropic's skill-creator: "The description field in SKILL.md frontmatter is the primary mechanism that determines whether Claude invokes a skill." (https://github.com/anthropics/skills/blob/main/skills/skill-creator/SKILL.md, read 2026-10-26).
3. Three tiers: metadata always in context (about 100 tokens per skill per the spec; "~100 words" per skill-creator); body when triggered (under 500 lines); bundled files as needed. Sources: https://agentskills.io/specification and the skill-creator file above (read 2026-10-26).
4. Claude does not consult a skill for easy work. skill-creator: Claude "only consults skills for tasks it can't easily handle on its own"; simple one-step queries may not trigger a skill even when the description matches. Complex or specialised queries trigger reliably when the description matches. (skill-creator, read 2026-10-26.)
5. What makes a description trigger reliably:
   - Say what the skill does and when to use it, in third person; include trigger keywords. "Claude uses it to choose the right Skill from potentially 100+ available Skills." Source: https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices, "Writing effective descriptions" (read 2026-10-26). Third person matters because "the description is injected into the system prompt".
   - The agentskills.io spec limits `description` to 1-1024 characters; the best-practices page repeats 1,024. Claude Code's own cap is different: the combined `description` and `when_to_use` text "is truncated at 1,536 characters in the skill listing"; "Put the key use case first". Source: skills page, Frontmatter reference (read 2026-10-26). The two limits differ in the sources; I did not reconcile them.
   - Name is at most 64 characters, lowercase, digits, hyphens (spec and best-practices page).
   - The skills page's own example ends with explicit trigger phrases: "Use when the user asks what changed, wants a commit message, or asks to review their diff."
6. Troubleshooting list when a skill does not fire: description has keywords users say; skill appears in "What skills are available?"; rephrase; invoke by `/skill-name`; check malformed YAML (then Claude Code loads the body with empty metadata, so `/name` works but matching cannot). Source: skills page, "Skill not triggering" (read 2026-10-26).

## 2. Cost of every installed skill

- Yes, every listed skill costs context every turn. "Every skill in the skill listing adds to your context on every turn, whether or not Claude ever uses it." (skills page, "Find unused skills", read 2026-10-26.)
- Budget: "The listing always contains every skill name, but if you have many skills, Claude Code drops some descriptions to fit the listing's character budget... The budget scales at 1% of the model's context window. When the listing overflows, Claude Code drops descriptions starting with the skills you invoke least." Skills page, "Skill descriptions are cut short" (read 2026-10-26).
  - A dropped description removes "the keywords Claude needs to match your request", so an unused skill with many neighbours is the one most likely to lose its trigger text.
  - Raise it with the `skillListingBudgetFraction` setting (example `0.02`) or the `SLASH_COMMAND_TOOL_CHAR_BUDGET` environment variable (a fixed character count). The per-entry 1,536-character cap is set by `skillListingMaxDescChars`.
  - **Conflict, unverified which is current:** a search snippet of the Claude Code changelog (https://code.claude.com/docs/en/changelog, seen only as a search excerpt, 2026-10-26) says the budget scales at 2%. I did not open the changelog entry. The skills page says 1%.
  - Overflow writes a warning to the debug log (`--debug`). `/doctor` estimates the listing's cost and biggest contributors. `/context` shows the listing size after the budget applies (v2.1.196 and later).
- Cheaper than retiring: set a skill to `"name-only"` in `skillOverrides` so it lists without a description ("to free budget for other skills").
- My own listing in this session has dozens of skills; I did not measure its token cost. Run `/skill-doctor` or `/doctor` for the real figure (not run here).

## 3. Pointing to skills from CLAUDE.md / AGENTS.md; undertriggering

- Official fix for undertriggering is the description, not a rule file. skill-creator: "currently Claude has a tendency to 'undertrigger' skills... please make the skill descriptions a little bit 'pushy'", with an example adding "Make sure to use this skill whenever the user mentions ...". Source: skill-creator SKILL.md (read 2026-10-26).
- Docs on testing: measure whether Claude invokes the skill on the prompts it should; the skill-creator plugin has "Description tuning" with should-trigger and should-not-trigger prompts. `claude plugin eval` has a `tool_used: Skill` grader (plugin skills only). Source: skills page, "Evaluate and iterate on a skill" and "Skill not triggering" (read 2026-10-26).
- Direction of the docs is CLAUDE.md to skills, not the reverse: "Create a skill when ... a section of CLAUDE.md has grown into a procedure rather than a fact", and `/doctor` offers to migrate always-loaded guidance into skills that load on demand. Source: skills page, intro (read 2026-10-26).
- No primary source I read recommends or forbids a one-line CLAUDE.md pointer to a skill. **Unverified** whether any official page addresses it; I did not read the memory page (https://code.claude.com/docs/en/memory.md) or the best-practices page of Claude Code itself. A pointer costs always-loaded tokens, the thing skills avoid; it gives a deterministic nudge where the description misses. That trade-off is my inference, not a quoted claim.

## 4. Retiring, disabling, archiving

All from the skills page, "Restrict Claude's skill access", "Override skill visibility from settings" and "Personal skills disappeared" (read 2026-10-26).

| Route | Effect | Gains | Gives up |
|---|---|---|---|
| `disable-model-invocation: true` in frontmatter | "removes the skill from Claude's context entirely"; you can still run `/name` | Zero listing cost; keeps the skill for manual use | Claude never uses it on its own, so its trigger is gone |
| `skillOverrides` `"name-only"` | Listed by name, no description; still in `/` menu | Most of the cost back, still findable | Trigger text lost, so it fires rarely |
| `skillOverrides` `"user-invocable-only"` | Hidden from Claude, shown in `/` | Same as `disable-model-invocation` without editing the file | Same |
| `skillOverrides` `"off"` | Hidden from Claude and `/`; calling it by name returns an error | Reversible by one setting; file stays | Not usable until switched back. Does not apply to plugin skills (use `/plugin`) |
| Deny rule `Skill(name)` or `Skill(name *)` | Blocks Claude invoking it | Works from permissions, also at managed level | Docs show it for blocking, not for listing cost; whether it removes the listing entry is **unverified** |
| Delete the folder (or move it out of `~/.claude/skills/`) | Gone from the listing | Cleanest; git history keeps it for a tracked repo | Needs git or a copy to bring back. Claude Code's own trash is `~/.claude/skills/.trash/` with a default 30-day sweep, but that is for a sync bug, not an archive feature; no official "archive" mechanism is documented |

- Deny all skills: deny the `Skill` tool in `/permissions`.
- `skillOverrides` setting is written by `/skills` (Space cycles states; saved to `.claude/settings.local.json`).
- Plugin skills: managed through `/plugin`; `skillOverrides` does not touch them.

## 5. Telling whether a skill is used

- `/skill-doctor` (v2.1.252 or later): shows what each skill costs and how often it is used; "flags skills in the listing that have never been invoked and says where to turn them off". Covers personal and project skills; excludes bundled and enterprise ones. Not available over Remote Control, or where feature-flag fetching is skipped. Source: skills page, "Find unused skills" (read 2026-10-26). Not run in this research.
- `/doctor` also audits unused skills, MCP servers and plugins against their context cost.
- Evals: `claude plugin eval` (plugin skills; `tool_used: Skill` grader) and the skill-creator plugin's description tuning.
- Transcript search for `Skill` tool calls would work in principle; no official page I read describes it. **Unverified.**

## What this means for the three skills (my inference, not a source claim)

- Each already has a description that Claude sees every session, so "no rule names it" is not by itself a defect.
- The decisive data is `/skill-doctor`'s invocation count and cost for each. Not yet gathered.
- Cheapest reversible retirement: `skillOverrides` `"off"` or `"name-only"`, or `disable-model-invocation: true` if the user wants to keep `/name`.

## Could not confirm

- Whether the listing budget is 1% (skills page) or 2% (changelog snippet).
- Whether a `Skill(name)` deny rule removes the listing entry.
- Any official guidance for or against pointers from CLAUDE.md / AGENTS.md.
- Transcript-based usage counting as an official method.
- The skills page was read in two slices; its last ~18,000 characters before the offset I requested (from 80,000) were covered, but the full page was not read in one pass.

## Sources (all read 2026-10-26; pages are undated)

- Claude Code, Extend Claude with skills: https://code.claude.com/docs/en/skills
- Agent Skills specification: https://agentskills.io/specification
- Skill authoring best practices: https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices
- anthropics/skills, skill-creator: https://github.com/anthropics/skills/blob/main/skills/skill-creator/SKILL.md
- Claude Code changelog (search excerpt only): https://code.claude.com/docs/en/changelog
