// A fake GitHub for a question's life (#864): it plays one event at a time on a GitHub-shaped record, through
// the real code (ask.ts posts, withdraws and supersedes, answer.ts spends), so a test can compare what the code
// leaves on the record with what life.ts's table says. It never asks the table what should happen: an event is
// either made on the record, or reported impossible because the record holds nothing it could be made on.

import { useAnswer, spendAnswer, type Deps as AnswerDeps } from "./answer.ts";
import { checkAnswer, type Answer } from "./check.ts";
import { post, supersede, withdraw, type Deps as AskDeps } from "./ask.ts";
import { nudgeMarker, type Event } from "./life.ts";
import { bot, comment, edit, jobSeeker, live } from "./forgeries.ts";

export const ISSUE = 852;
const START = Date.parse("2026-11-08T10:00:00Z");
const MINUTES = 60;
const iso = (t: number) => new Date(t).toISOString().replace(".000", "");

export class Impossible extends Error {}

export class Sim {
  record: any = live();
  clock = START;
  id = "";
  fp = "";
  yes = "";
  end = 0;
  acted = 0;
  private nextId = 1;

  constructor() {
    const c = this.record.data.repository.issue.comments;
    c.nodes = [];
    c.totalCount = 0;
  }

  private find = (id: number) => this.record.data.repository.issue.comments.nodes.find((n: any) => n.databaseId === id);
  private tickTime = () => iso((this.clock += 60_000));

  answerDeps(): AnswerDeps {
    return {
      read: () => structuredClone(this.record),
      edit: (commentId, body) => edit(this.find(commentId), body, bot(), this.tickTime()),
      now: () => new Date(this.clock),
    };
  }
  askDeps(): AskDeps {
    return {
      read: () => structuredClone(this.record),
      post: (_issue, body) => {
        const c = comment(this.record, body, { author: bot(), at: this.tickTime() });
        c.databaseId = 7_000_000_000 + this.nextId++;
        return { databaseId: c.databaseId, url: `https://github.com/codeapplied/navigator/issues/${ISSUE}#issuecomment-${c.databaseId}` };
      },
      edit: (commentId, body) => edit(this.find(commentId), body, bot(), this.tickTime()),
      label: () => {},
      relabel: () => {},
      release: () => {},
      testOf: () => null,
      ownIssue: () => ISSUE,
      armed: () => true,
      now: () => new Date(this.clock),
    };
  }

  ask() {
    const q = post(ISSUE, { kind: "pick", action: "merge the test PR", minutes: MINUTES }, this.askDeps());
    Object.assign(this, { id: q.id, fp: q.fp, yes: `${q.id}: yes, merge the test PR`, end: Date.parse(q.expires) });
    return this;
  }

  question = () => this.record.data.repository.issue.comments.nodes.find((n: any) => n.author.__typename === "Bot" && n.body.includes(`q=${this.id} `));
  // The answer standing on the record, as the answer check reads it (or none).
  standing(): Answer | null {
    const v = checkAnswer(structuredClone(this.record), { id: this.id, fingerprint: this.fp, now: new Date(this.clock) });
    return v.ok ? v.answer : null;
  }

  // Plays one event; returns what the code did ("acted", "refused: <why>", "made"), or throws Impossible.
  async play(e: Event): Promise<string> {
    const q = this.question();
    switch (e) {
      case "tick": {
        const i = q.body.split("\n").findIndex((l: string) => l.startsWith(`- [ ] ${this.id}:`));
        if (i < 0) throw new Impossible("every box is ticked");
        const lines = q.body.split("\n");
        lines[i] = lines[i].replace("- [ ]", "- [x]");
        edit(q, lines.join("\n"), jobSeeker(), this.tickTime());
        return "made";
      }
      case "untick": {
        const i = q.body.split("\n").findIndex((l: string) => l.startsWith(`- [x] ${this.id}:`));
        if (i < 0) throw new Impossible("no box is ticked");
        const lines = q.body.split("\n");
        lines[i] = lines[i].replace("- [x]", "- [ ]");
        edit(q, lines.join("\n"), jobSeeker(), this.tickTime());
        return "made";
      }
      case "reply":
        comment(this.record, `${this.id} yes`, { at: this.tickTime() });
        return "made";
      case "bot edit":
        edit(q, q.body.replace("merge the test PR", "merge every PR"), bot(), this.tickTime());
        return "made";
      case "withdraw":
        try { withdraw(ISSUE, this.id, this.askDeps()); return "made"; } catch (err) { return `refused: ${(err as Error).message}`; }
      case "supersede":
        try { supersede(ISSUE, this.id, { kind: "pick", action: "merge the other PR", minutes: MINUTES }, this.askDeps()); return "made"; } catch (err) { return `refused: ${(err as Error).message}`; }
      case "end":
        if (this.clock > this.end) throw new Impossible("its end has passed");
        this.clock = this.end + 60_000;
        return "made";
      case "nudge":
        comment(this.record, `${nudgeMarker(this.id)}\nStill open: ${this.id}.`, { author: bot(), at: this.tickTime() });
        return "made";
      case "act":
      case "second chat acting": {
        // A chat acts on the answer it reads: useAnswer on the yes box, spendAnswer on anything else.
        const a = this.standing();
        const act = () => { this.acted++; return true; };
        const out = a && !(a.kind === "tick" && a.label === this.yes)
          ? await spendAnswer(ISSUE, this.id, this.fp, a, act, this.answerDeps())
          : await useAnswer(ISSUE, this.id, this.fp, this.yes, act, this.answerDeps());
        return out.result ? "acted" : `refused: ${(out.verdict as any).reason}`;
      }
      case "nobody watching":
        this.clock += 60_000;
        return "made";
    }
  }
}
