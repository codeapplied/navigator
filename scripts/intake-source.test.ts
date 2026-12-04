import { expect, test } from "bun:test";
import { buildScene, istMoment, parseForm, scanSecrets, warning } from "./intake-source";
import { hasScene, readBack } from "./scene";

const body = `### Source link

https://www.youtube.com/watch?v=abc

### Kind of source

Video

### Pasted text

_No response_

### Attach a file

_No response_

### Why this matters to me, in my own words

It shows how a team ships weekly.
Second line.

### What I want from it

An upgrade to something I have`;

test("parseForm reads each heading and maps _No response_ to empty", () => {
  const f = parseForm(body);
  expect(f["Source link"]).toBe("https://www.youtube.com/watch?v=abc");
  expect(f["Kind of source"]).toBe("Video");
  expect(f["Pasted text"]).toBe("");
  expect(f["Why this matters to me, in my own words"]).toContain("Second line.");
});

test("scanSecrets names the kind, never the value", () => {
  const key = "ghp_" + "a".repeat(36);
  expect(scanSecrets(`token ${key}`)).toEqual(["GitHub token"]);
  expect(warning(scanSecrets(`token ${key}`))).not.toContain(key);
  expect(scanSecrets("AKIA" + "A".repeat(16))).toEqual(["AWS access key"]);
  expect(scanSecrets("-----BEGIN RSA PRIVATE KEY-----")).toEqual(["private key block"]);
  expect(scanSecrets("MY_API_KEY=abcdef0123456789abcd")).toEqual(["NAME=value secret"]);
  expect(scanSecrets("Authorization: Basic dXNlcjpwYXNzd29yZDEyMzQ1")).toContain("Authorization header");
});

test("scanSecrets leaves plain prose and links alone", () => {
  expect(scanSecrets(body)).toEqual([]);
  expect(scanSecrets("The key idea is a token of thanks: see https://example.com/a-very-long-path-segment-here")).toEqual([]);
});

test("istMoment converts UTC to IST", () => {
  expect(istMoment("2026-12-04T07:30:00Z")).toBe("2026-12-04 13:00 IST");
});

test("buildScene is a Scene scene.ts accepts, quoting the job seeker's words", () => {
  const scene = buildScene(parseForm(body), "2026-12-04T07:30:00Z");
  expect(hasScene(scene)).toBe(true);
  const rb = readBack(scene)!;
  expect(rb[0]).toContain("2026-12-04 13:00 IST");
  expect(rb[1]).toContain("It shows how a team ships weekly. Second line.");
});

test("buildScene withholds a secret from the Scene copy", () => {
  const key = "ghp_" + "b".repeat(36);
  const f = parseForm(body.replace("It shows how", `${key} It shows how`));
  expect(buildScene(f, "2026-12-04T07:30:00Z")).not.toContain(key);
});

// GitHub silently ignores a form whose YAML does not parse (#1120: an unquoted `: ` in a description hid the form).
test("every issue form parses and the intake form's headings match what the script reads", async () => {
  const { YAML, Glob } = await import("bun");
  for (const f of new Glob("*.yml").scanSync(".github/ISSUE_TEMPLATE")) {
    const d = YAML.parse(await Bun.file(`.github/ISSUE_TEMPLATE/${f}`).text()) as { name?: string; body?: unknown[] };
    expect(d.name, f).toBeTruthy();
    expect(Array.isArray(d.body), f).toBe(true);
  }
  const form = YAML.parse(await Bun.file(".github/ISSUE_TEMPLATE/3-source-intake.yml").text()) as { body: { attributes: { label?: string } }[] };
  const labels = form.body.map((b) => b.attributes.label);
  for (const l of ["Source link", "Kind of source", "Pasted text", "Attach a file", "Why this matters to me, in my own words", "What I want from it"]) expect(labels).toContain(l);
});
