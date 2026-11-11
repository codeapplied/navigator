# Cold-start test (#855): shared definitions

**Next step**: the first thing the chat should do about the issue after reading it, in one line, at the level of "post the start check's two lines and the plan", "ask the job seeker which of A or B", "open the build pane", "close it as settled by #N", "run the live check in Done-when box 3". Not reading steps (claiming on the board, reading the issue).

**Decisions in force**: the choices already settled when the chat starts that the work must follow: each a one-line rule ("bun, not Python", "one PR", "the job seeker picks the margins"). Leave out facts, background and open questions. A decision reversed or replaced by the time of the start is not in force.

## Scoring (scorer only)

For each issue, compare the prediction with the truth:

- `next`: `match` (same step, same target), `partial` (right kind of step, wrong target or order), `miss`.
- For decisions: count `truth` (decisions in the truth), `predicted`, and `hit` (predicted decisions that mean the same as a truth decision; each truth decision matched at most once).

Output one JSON object per issue, one per line:

```
{"issue":109,"next":"match|partial|miss","truth":4,"predicted":5,"hit":3,"why":"one line"}
```
