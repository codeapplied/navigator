# Choosing a Claude model by task, and tools that route automatically

Researched 2026-10-20. Family covered: Claude 5.5 (Fable 5.1, Opus 5.5, Sonnet 5.5, Haiku 5.5). Nothing was installed. Star counts and push dates in section B were read from the GitHub API on 2026-10-20.

## Summary

| Task type | Recommended model | Evidence / source |
|---|---|---|
| Search, grep-style lookups, file reading, summaries, compaction, classification, extraction | Haiku 5.5 | Anthropic names these as its targets and pitches Haiku as the subagent under Sonnet or Opus (Haiku 5.5 launch, 2026-10-07). Anthropic's own scores: Terminal-Bench 4.0 39.2% vs Sonnet 5.5 70.6%, so not for hard coding. |
| Everyday coding, bug fixes, tests, documents and spreadsheets, routine review | Sonnet 5.5 | Anthropic: "strongest at well-scoped everyday tasks" (2026-09-28). Artificial Analysis (AA) Intelligence Index 56 vs Opus 5.5 58 at max effort, at half the price. |
| Ambiguous design, risky refactors, long autonomous coding runs, hard judgment | Opus 5.5 | Anthropic's docs: "Most workloads start with Opus 5.5". AA: Opus leads on factual accuracy (66% vs 54%) and Humanity's Last Exam. |
| Hardest reasoning, multi-hour agent sessions, research that Opus at high effort still fails | Fable 5.1 | Anthropic: move to Fable only if Opus 5.5 evals at `xhigh`/`max` fall short. Costs 2.5x Opus per token. |
| Plan then build | `opusplan` alias (Opus plans, Sonnet executes) | Claude Code model-config docs. |
| Tuning cost inside one model | Lower effort before switching model | Anthropic: "Tuning effort is often a better lever than switching models." |

The two honest cautions:
- Price per token is not price per task. Sonnet 5.5 at max effort used the most output tokens AA has measured (about 193k per task, about 60% more than Opus 5.5 at max).
- Routing research shows big savings on simple or structured work and smaller savings on open-ended work. Anthropic's own tests show delegation to cheaper workers often loses to one model at lower effort.

---

## A. Guidance and evidence

### A1. Anthropic's own guidance (current family)

1. Start point. "Most workloads start with Claude Opus 5.5." Use Fable 5.1 for demanding reasoning and long-horizon agent work, or when Opus evals at higher effort still fall short. Source: https://platform.claude.com/docs/en/models/overview (read 2026-10-20; page undated).
2. Two ways to start. Efficiency-first (begin on Haiku 5.5, upgrade if needed) or capability-first (begin on Opus 5.5, then lower effort or downgrade). Source: https://platform.claude.com/docs/en/about-claude/models/choosing-a-model (read 2026-10-20; undated).
3. Selection matrix from the same page:
   - Highest capability: Fable 5.1 (agent sessions that run for hours, deep research).
   - Complex agentic coding: Opus 5.5.
   - Everyday coding and agents: Sonnet 5.5.
   - Lowest latency and price: Haiku 5.5 (real-time, high volume, sub-agent tasks).
4. Prices per million tokens (input / output): Fable 5.1 $10 / $50, Opus 5.5 $4 / $20, Sonnet 5.5 $2 / $10, Haiku 5.5 from $0.10 / $0.50. Latency labels: Slower, Moderate, Fast, Fastest. All four have a 1M-token context. Source: models overview page above.
5. Effort. Defaults differ: Fable 5.1 and Sonnet 5.5 `high`; Opus 5.5 and Haiku 5.5 `medium`. Source: choosing-a-model page.
6. Testing advice. Build your own benchmark tests and compare accuracy, quality and edge cases. "Having a good evaluation set is the most important step." Same page.
7. Haiku 5.5 launch (2026-10-07). Handles summaries, compaction, database queries, classification. "Pairs well with Opus 5.5 and Sonnet 5.5 as a subagent." Sonnet and Opus "remain better choices for complex agentic coding tasks." Source: https://www.anthropic.com/claude-haiku-5-5 (the page carries no printed date in the excerpt; the date 2026-10-07 comes from https://www.anthropic.com/claude/haiku and Artificial Analysis).
8. Sonnet 5.5 launch (2026-09-28). "Faster, lower-cost complement to Opus 5.5." Opus is "built for complex work requiring careful judgment." Source: https://www.anthropic.com/claude-sonnet-5-5.
9. Multi-model patterns, with measurements. Source: https://platform.claude.com/docs/en/about-claude/models/optimizing-for-cost-and-intelligence (undated; I read only the first 100,000 of 181,548 characters).
   - Advisor (a cheaper model runs the loop and asks a stronger model at hard moments). Opus 5.5 `high` plus a Fable 5.1 advisor scored +1.7 points on internal agentic coding at about 2.1x cost, "at the edge of noise", about what more effort buys. Haiku or Sonnet plus an Opus advisor on GPQA: within noise, 12% to 25% more cost. Opus 5.5 `low` plus Fable advisor on Chartography: 7 points worse.
   - Orchestrator-worker (a strong model delegates to cheap workers). Saved money in only two cases: routine work with a long cost tail, and work bigger than one context window. For a dependent chain, the orchestrator model alone at lower effort did better in every case measured. These tests used Sonnet 5 workers (an earlier model).
   - The page says to tune one model's effort first and use a multi-model setup only if it beats the single model's whole score-versus-cost curve.

### A2. Claude Code mechanics (current)

All from https://code.claude.com/docs/en/model-config and https://code.claude.com/docs/en/sub-agents (read 2026-10-20; undated pages; versions quoted from the pages).
- Aliases: `fable`, `opus`, `sonnet`, `haiku`, `best` (Fable where available, else Opus), `opusplan` (Opus in plan mode, Sonnet for execution), and `[1m]` variants. On the Anthropic API they resolve to Opus 5.5, Sonnet 5.5, Haiku 5.5 and Fable 5.1. On Bedrock, Vertex and Foundry the Sonnet and Haiku aliases resolve to older 4.x models.
- Subagent model order: (1) the model Claude passes when it spawns the subagent, (2) the `model` field in the subagent file (`sonnet`, `opus`, `haiku`, `fable`, a full ID, or `inherit`), (3) `CLAUDE_CODE_SUBAGENT_MODEL`, (4) the main conversation's model. Before v2.1.251 the environment variable won over everything.
- Force one model on every subagent (v2.1.257+): set `CLAUDE_CODE_SUBAGENT_MODEL` plus `CLAUDE_CODE_SUBAGENT_MODEL_FORCE=1`.
- Built-ins: claude-code-guide runs on Haiku; statusline-setup on Sonnet; Explore and Plan follow the main model, except that when the main model is Fable, Explore runs on Opus. To make Explore cheaper, define your own `Explore` subagent with `model: haiku`.
- Docs guidance: Haiku for simple high-volume tasks, `inherit` for consistency, a stronger model for complex reasoning.
- Advisor (experimental, API-billed or subscription, needs v2.1.260+): `claude --advisor opus` or the `advisorModel` setting. The advisor must be at least as capable as the main model. Source: https://code.claude.com/docs/en/advisor.
- `fallbackModel` setting: ordered fallback list when the primary is overloaded.

### A3. Independent evaluators

Most of these numbers are Anthropic's own figures repeated by others. I mark which are independent.

- Artificial Analysis (independent), Intelligence Index v4.3.2, as reported 2026-09/10:
  - Max effort: Opus 5.5 58, Sonnet 5.5 56 (second, ahead of Fable 5.1 and GPT-6 Astra). Sonnet by effort: 47 high, 41 medium, 36 low. Sonnet 5.5 vs Opus 5.5 on knowledge work: level (GDPval-AA 1,844 vs 1,846). Gaps: Humanity's Last Exam and SciCode (about six points), factual accuracy AA-Omniscience 54% vs 66%. AA's own Terminal-Bench 4.0 run: Sonnet 5.5 63.6%, Opus 5.5 59.6%. Source for these: secondary write-up https://rits.shanghai.nyu.edu/ai/claude-sonnet-5-5-ranks-2-at-56-behind-only-opus-5-5 (undated page, release date 2026-09-28 in text); AA's primary page is https://artificialanalysis.ai/evaluations/artificial-analysis-intelligence-index (undated; excerpt confirms Opus 5.5 58 at the top).
  - Haiku 5.5 (primary, released 2026-10-07): index 43 at max, 41 xhigh, 38 high, 34 medium, 29 low. Cost to run the index per task: $0.21 at max, $0.05 at medium. 232 tokens per second at max. Very verbose at max (440M tokens vs 97M median). Time to first token is long at high effort (272 s at max, 11 s at medium). Source: https://artificialanalysis.ai/models/claude-haiku-5-5 and the `-medium`, `-high`, `-xhigh`, `-low` pages.
  - Fable 5.1 (secondary aggregator, BenchLeader, undated): max effort index 69.9 on its own scale, about 71 tokens per second, one full index run $7.63. Source: https://www.benchleader.com/models/claude-fable-5-1. This is a different index from AA's, so do not compare numbers across them.
- Toloka Arena (independent leaderboard, pass^5 tool-use composite, as of 2026-09-29): Opus 5.5 77.3, Fable 5.1 74.0, Sonnet 5.5 68.7. So Opus 5.5 sits above Fable 5.1 on this measure at 40% of the price. Source: https://toloka.ai/blog/claude-models-explained/ (page undated; the leaderboard date is in the text).
- METR (independent), 2026-09-22: Opus 5.5 is "an incremental improvement above Fable 5.1" on AI R&D tasks, not a jump. Source: https://metr.org/blog/2026-09-22-claude-opus-5-5/. This is about AI R&D automation, not everyday routing.
- Aggregators (secondary, use with care): https://www.swfte.com/zh/ai/lm/leaderboard (2026-10-18; lists Opus 5.5 Arena Elo 1509, Fable 5 1525, Opus 4.8 1512; no Elo shown for Sonnet 5.5 or Fable 5.1). BenchLM (https://benchlm.ai/compare/claude-fable-vs-claude-opus-5-5, updated 2026-10-16) puts Opus 5.5 ahead of Fable 5 overall. Its Fable 5.1 vs Opus 5.5 page was not fetched.
- Anthropic's own scores quoted by others (not independent):
  - Opus 5.5 vs Fable 5.1, Terminal-Bench 4.0: 66.4% vs 55.8%; CursorBench 4.0: 57.8% vs 51.8%. Source: https://www.datacamp.com/blog/opus-5-5 (Opus 5.5 released 2026-09-22).
  - Sonnet 5.5 vs Opus 5.5: Terminal-Bench 4.0 70.6% vs 66.4%; CursorBench 55.5% vs 57.8%; OSWorld 80.1% vs 81.8% (nyu write-up above). DataCamp's Haiku piece lists Sonnet 5.5 OSWorld as 83.9%, so the two secondary write-ups disagree; check the launch posts before quoting.
  - Haiku 5.5 vs Sonnet 5.5: Terminal-Bench 4.0 39.2% vs 70.6%; Humanity's Last Exam 45.9% vs 56.9%; GDPval-AA 1620 vs 1840. Source: https://www.datacamp.com/blog/claude-haiku-5-5 (updated 2026-10-07).
- Practitioner write-up (secondary): https://www.developersdigest.tech/blog/claude-opus-5-5-vs-sonnet-5-5-vs-haiku-5-5 (2026-10-08) recommends Sonnet default, Opus for open-ended long-horizon work, Haiku for bounded steps. It claims all three models default to medium effort in Claude Code. I did not verify that against Anthropic docs.

### A4. Routing and cascade research

- FrugalGPT (Chen et al.), https://arxiv.org/abs/2305.05176, 2023. Cascade from cheap to expensive models. Up to 98% cost cut matching GPT-4, or +4% accuracy at the same cost. Older models (GPT-4 era).
- RouteLLM (Ong et al.), https://arxiv.org/abs/2406.18665, ICLR 2025 (PDF dated 2025-02-25). A trained router picks a strong or weak model per query. Over 2x cost cut with no quality loss in some cases; best routers reached 3.66x on MT Bench at 95% of GPT-4 quality, but only 1.49x on GSM8K at 87%. GPT-4 and Mixtral era. Savings depend heavily on the task mix.
- LLMRouterBench, https://aclanthology.org/2026.findings-acl.1881.pdf (2026-06-09). 400K+ instances, 33 recent models. Models are complementary, but several routing methods, including the commercial OpenRouter router, did not beat the best single model, and did not reliably cut cost without losing performance. This is the strongest recent caution.
- Survey, "Dynamic Model Routing and Cascading for Efficient LLM Inference", https://arxiv.org/pdf/2603.04445v3 (TMLR, 2026-08). Overview; no single Claude result.
- AgentRouter, https://arxiv.org/pdf/2609.22951v1 (preprint, 2026-09, not peer reviewed; the vendor of the method is the author). Says per-step routing for multi-step agents works better than single-query routers: 71.8% cost cut at 97.3% quality, against 31.4% for RouteLLM and 44.1% for FrugalGPT on its tests. Treat as a claim to verify.
- RouteNLP, https://arxiv.org/html/2604.23577v1 (2026-04, preprint). 40% to 85% cost cut. Structured tasks (extraction, intent) lose under 1% quality; generation tasks save only 40% to 47% with bigger drops.
- Pattern across all of them: structured, narrow, high-volume tasks route down safely. Open-ended generation and long agent chains save less. None of these papers tests Claude 5.5.

### A5. Not checked

I did not open primary pages for LMArena, SWE-bench, Aider, Epoch AI, Vellum, a16z, Menlo or Thoughtworks Radar for the Claude 5.5 family. Where they appear above it is only through aggregators. See Open questions.

---

## B. Existing tools that pick a model automatically

I did not install or run any of these, and I did not read their code. Descriptions come from each README as shown in search results. Stars and last-push dates are from the GitHub API on 2026-10-20.

| Name | URL | What it does | Licence | Stars / last push | Install |
|---|---|---|---|---|---|
| Anthropic built-in: subagent `model` field, `opusplan`, `CLAUDE_CODE_SUBAGENT_MODEL`, `--advisor` | https://code.claude.com/docs/en/sub-agents, /model-config, /advisor | Fixed or chosen model per subagent; Opus plans then Sonnet executes; advisor escalation | Part of Claude Code | n/a, docs current | Already in Claude Code. No install. |
| tzachbon/claude-model-router-hook | https://github.com/tzachbon/claude-model-router-hook | Hooks classify each prompt by task and effort, recommend a model, warn by default; autoswitch is opt-in and applies to new sessions; routes Agent/Task subagents at spawn (explicit model always wins). Mechanical work goes to Haiku, code work to Opus. Uses `claude -p --model haiku` for ambiguous prompts. Config in `~/.claude/model-router.json`. | MIT | 105 stars / 2026-09-02 | `claude plugin marketplace add tzachbon/claude-model-router-hook` then `claude plugin install claude-model-router-hook@claude-model-router-hook`; or a curl-pipe install script; or manual clone. |
| nedjamez/claude-code-model-router | https://github.com/nedjamez/claude-code-model-router | One Python PreToolUse hook. Fills in a default `model` (haiku/sonnet/opus) for Task/Agent subagent calls only when none was given. "A floor, not a cage." Needs a CLAUDE.md policy to guide the choice. Python 3.10+, no other dependencies. | MIT | 2 stars / 2026-08-26 | Copy one script into `~/.claude/hooks/` and add a PreToolUse entry in `settings.json`. |
| 0dust/ClaudeRouter | https://github.com/0dust/ClaudeRouter | Claude Code plugin. A UserPromptSubmit hook classifies each prompt (LOW/MEDIUM/HIGH) and injects a directive so Claude delegates to a Haiku or Sonnet subagent, or handles it directly (Opus). Stats command. Default tiers use 4.x model IDs. Needs `jq`. | MIT | 1 star / 2026-04-05 | `npm install -g @0dust/claude-router` then `claude-router init`. |
| mpandzo/claude-router | https://github.com/mpandzo/claude-router | Plugin that classifies task complexity and runs subagent work on a cost-appropriate model. | Not stated in API | 2 stars / 2026-07-30 | Not read. |
| bmersereau/claude-router | https://github.com/bmersereau/claude-router | Routes queries to Haiku/Sonnet/Opus by complexity; claims up to 98% cost cut (unverified claim). | MIT | 1 star / 2026-01-05 | Not read. |
| oharveyoh-web/model-router | https://github.com/oharveyoh-web/model-router | Plugin choosing the cheapest capable model per task. | Not stated | 0 stars / 2026-03-02 | Not read. |
| musistudio/claude-code-router | https://github.com/musistudio/claude-code-router | A local gateway between Claude Code and many providers. Rules route by task type (background, thinking, long context) and can fall back. Mainly for using non-Anthropic models and several accounts, not for choosing between Claude tiers. | MIT | 37,769 stars / 2026-10-10 | `npm install -g @musistudio/claude-code-router` (Node 22+) then `ccr ui`; or a desktop app. |
| victorwhale/claude-multi-model-router | https://github.com/victorwhale/claude-multi-model-router | A TypeScript library for your own API code (rules, caching, budget, fallback). Not a Claude Code plugin. Uses 4.x model IDs. | Apache 2.0 in README; API reports none | 0 stars / 2026-05-25 (one commit) | `npm install @ai-native-agency/claude-router`. |
| wshobson/agents | https://github.com/wshobson/agents | Large collection of subagents, each with a preset model by task difficulty (static, not dynamic). I did not open its repo or check which of its agents set Haiku/Sonnet/Opus. | MIT | 41,220 stars / 2026-10-19 | Plugin marketplace or clone (not verified). |
| lm-sys/RouteLLM | https://github.com/lm-sys/RouteLLM | The research router behind the RouteLLM paper; a general library, not for Claude Code. | Apache-2.0 | 5,622 stars / 2024-08-10 (stale) | Python package (not verified). |

Notes on maintenance: apart from the Anthropic features and the big gateway project, every Claude-tier router is small (0 to 105 stars) and has had few commits. None was checked against the Claude 5.5 aliases. 0dust and victorwhale ship defaults for 4.x model IDs.

Security note: any hook or plugin you add runs commands on this machine and sees your prompts. The curl-pipe-to-bash installer for tzachbon's tool also offers to star the repo using your `gh` login. Read the code before installing.

---

## Open questions / unverified

1. Primary pages for LMArena, SWE-bench, Aider, Epoch AI and Vellum were not fetched. Aggregator numbers for Arena Elo are second-hand.
2. No study found by Thoughtworks Radar, a16z, Menlo or a consultancy on the 5.5 family. Not found does not mean none exists.
3. Sonnet 5.5 OSWorld differs between secondary write-ups (80.1% vs 83.9%). Terminal-Bench 4.0 differs between Anthropic (Sonnet 70.6%, Opus 66.4%) and AA (63.6%, 59.6%): different harnesses.
4. Whether Sonnet 5.5 beating Opus 5.5 on terminal coding holds on your own repo is untested. Anthropic's advice is to run your own evals.
5. The claim that Claude Code defaults all three models to medium effort comes from one blog and is unverified.
6. No tool in section B has independent evidence that it saves money without losing quality on Claude 5.5. Savings figures in their READMEs are their own claims. Only the research in A4 gives evidence, and none of it uses Claude 5.5.
7. The `optimizing-for-cost-and-intelligence` page was read only to character 100,000 of 181,548. Both Claude Code pages were read to about 100,000 characters (model-config 121,250 in total, sub-agents 109,506). The unread tails may add detail.
8. Dates: Anthropic doc pages show no publish dates. The dates I give for them are read dates.
9. Usage-limit effects on subscription plans (how fast Opus uses the quota compared with Sonnet) were not researched.

## Source list

Anthropic and Claude Code docs (read 2026-10-20, pages undated unless shown):
- https://platform.claude.com/docs/en/about-claude/models/choosing-a-model
- https://platform.claude.com/docs/en/models/overview
- https://platform.claude.com/docs/en/about-claude/models/optimizing-for-cost-and-intelligence
- https://platform.claude.com/docs/en/agents-and-tools/tool-use/advisor-tool
- https://code.claude.com/docs/en/model-config
- https://code.claude.com/docs/en/sub-agents
- https://code.claude.com/docs/en/advisor
- https://code.claude.com/docs/en/settings-reference
- https://www.anthropic.com/claude-sonnet-5-5 (2026-09-28)
- https://www.anthropic.com/claude-haiku-5-5 (2026-10-07)
- https://www.anthropic.com/claude/haiku

Independent or third party:
- https://artificialanalysis.ai/models/claude-haiku-5-5 (released 2026-10-07; page read 2026-10-20)
- https://artificialanalysis.ai/evaluations/artificial-analysis-intelligence-index (v4.3.2)
- https://metr.org/blog/2026-09-22-claude-opus-5-5/ (2026-09-22)
- https://toloka.ai/blog/claude-models-explained/ (leaderboard as of 2026-09-29)
- https://rits.shanghai.nyu.edu/ai/claude-sonnet-5-5-ranks-2-at-56-behind-only-opus-5-5 (secondary, about 2026-09-28)
- https://www.datacamp.com/blog/opus-5-5 (secondary, about 2026-09-22)
- https://www.datacamp.com/blog/claude-haiku-5-5 (secondary, updated 2026-10-07)
- https://www.developersdigest.tech/blog/claude-opus-5-5-vs-sonnet-5-5-vs-haiku-5-5 (secondary, 2026-10-08)
- https://tech-insider.org/claude-opus-5-5-fable-5-1-cost-2026/ (secondary, 2026-09-22; not relied on)
- https://www.swfte.com/zh/ai/lm/leaderboard (aggregator, 2026-10-18)
- https://benchlm.ai/compare/claude-fable-vs-claude-opus-5-5 (aggregator, 2026-10-16)
- https://www.benchleader.com/models/claude-fable-5-1 (aggregator, undated)

Research papers:
- https://arxiv.org/abs/2305.05176 (FrugalGPT, 2023)
- https://arxiv.org/abs/2406.18665 (RouteLLM, ICLR 2025)
- https://aclanthology.org/2026.findings-acl.1881.pdf (LLMRouterBench, 2026-06-09)
- https://arxiv.org/pdf/2603.04445v3 (survey, TMLR 2026-08)
- https://arxiv.org/pdf/2609.22951v1 (AgentRouter, preprint 2026-09)
- https://arxiv.org/html/2604.23577v1 (RouteNLP, preprint 2026-04)

Tools (GitHub API read 2026-10-20): the repo URLs in the section B table.
