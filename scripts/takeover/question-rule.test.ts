import { expect, test } from "bun:test";
import { isGoAsk, rule, score } from "./question-rule.ts";

const ask = (body: string, box: string) => `${body}\n\n**Next move:** ${body}\n\n**Reply with:**\n\`\`\`\n${box}\n\`\`\``;

test("a bare go is a go ask; a round's yes is not", () => {
  expect(isGoAsk(ask("say go and I'll open the pane.", "go"))).toBe(true);
  expect(isGoAsk(ask("on small, go I open it.", "small, go"))).toBe(true);
  expect(isGoAsk(ask("say yes and I'll close it.", "yes, close 705"))).toBe(true);
  expect(isGoAsk(ask("Answer the 6. yes accepts all my picks.", "yes"))).toBe(false);
  expect(isGoAsk(ask("answer Q1 and Q2.", "yes to all, go"))).toBe(false);
});

test("a go is still asked when the plan reverses a decision or installs", () => {
  expect(rule(ask("This reverses #526. Ready to start?", "go"), "").verdict).toBe("ask");
  expect(rule(ask("Ready to start?", "go"), "").verdict).toBe("skip");
});

test("the open question is skipped when the issue holds the story", () => {
  const q = "Walk me through the last time this got in your way.";
  expect(rule(q, '**Scene** (2026-11-10)\n- Doing: x').verdict).toBe("skip");
  expect(rule(q, "**Why**\n\nmake it faster").verdict).toBe("ask");
});

test("the score counts real decisions kept and failures skipped", () => {
  const s = score([{ label: "c", verdict: "ask" }, { label: "c", verdict: "skip" }, { label: "a", verdict: "skip" }, { label: "g", verdict: "skip" }]);
  expect(s).toMatchObject({ cAskedPct: 50, abSkippedPct: 100, gSkippedPct: 100 });
});
