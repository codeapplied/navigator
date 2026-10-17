// Fig: life of one chat on navigator-vm, as a disc music box (#366). The disc
// turns once per chat; each of the 11 comb teeth is one hook; a pin on a
// tooth's track plucks it when its event comes round. Drawn with the anatomy
// skill's kit (~/.claude/skills/anatomy, installs.md 2026-10-17).
// Build: node docs/figures/life-of-a-chat/build.mjs [--light]
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { homedir } from "node:os";

const SKILL = join(homedir(), ".claude/skills/anatomy");
const k = await import(join(SKILL, "kit/iso-kit.mjs"));
const { kitScript } = await import(join(SKILL, "scripts/inline-kit.mjs"));

const HERE = dirname(fileURLToPath(import.meta.url));
const theme = process.argv.includes("--light") ? "light" : "dark";
const WIDTH = 600, HEIGHT = 420;

// The model: hooks are tracks (inner to outer), events are times on the disc.
// Order and wiring from ~/.claude/settings.json and the managed settings, 2026-10-17.
const HOOKS = ["work-guard", "branch-report", "navigator-refresh", "account-switch-check", "disk-space",
  "claude-waiting", "claude-autocommit", "stop-check", "data-snapshot", "workaround-check", "settings-history"];
const ROOT = 0;
const EVENTS = [
  { at: 22, name: "SessionStart", hooks: [0, 1, 2, 3, 4] },
  { at: 62, name: "UserPromptSubmit", hooks: [5] },
  { at: 96, name: "PreToolUse (Edit)", hooks: [6] },
  { at: 120, name: "Yes/No box", hooks: [5] },
  { at: 146, name: "PostToolUse", hooks: [6, 5] },
  { at: 178, name: "PreToolUse (Edit)", hooks: [6] },
  { at: 204, name: "PostToolUse", hooks: [6, 5] },
  { at: 244, name: "Stop", hooks: [7, 8, 9, 10] },
  { at: 322, name: "SessionEnd", hooks: [0, 5] },
];
const TRACK = (i) => 24 + i * 4.2;

// The case: the disc on the left, the drive (spring barrel, governor, tempo) in a side bay.
const CASE = { x: -92, y: -108, w: 236, d: 200, r: 9 };
const CASE_H = 16, FOOT_H = 4;
const DISC_R = 72, PLATTER_R = 75, BEZEL = [78, 85];
const DISC_TOP = 5, PIN_H = 2.8, PIN_R = 1.35, TOOTH_Z = DISC_TOP + PIN_H, TOOTH_H = 1.2;
const PLATE_Z = TOOTH_Z + TOOTH_H, PLATE_TOP = PLATE_Z + 3.4, BEAM_TOP = PLATE_TOP + 6;
const BLOCK = { x: 8, y: -106, w: 26, d: 20, r: 2 };
const BEAM = { x: 14, y: -102, w: 15, d: 84, r: 1.5 };
const COMB = { x: 10, y: -TRACK(10) - 5, w: 20, d: TRACK(10) - TRACK(0) + 10, r: 1 };
const BAY_X = 96;
const BARREL = [118, 44], KEY = BARREL;
const GOVERNOR = { x: 102, y: -38, w: 32, d: 30, r: 2.5 };
const TEMPO = { x: 102, y: -88, w: 34, d: 9, r: 1.5 };

const P = k.fitProjection(
  [...k.boxCorners(CASE, -CASE_H - FOOT_H, 0), [BEAM.x, BEAM.y, BEAM_TOP], [KEY[0], KEY[1], 34]],
  WIDTH, HEIGHT, { pad: 22, azimuth: 32 },
);
const at = (p) => k.iso(p, P);
const S = (paths, style) => k.solidSvg(paths, style);
const L = (d, style) => k.lineSvg(d, style);
const D = (points, style) => k.dotsSvg(points, style);
const byDepth = (pts) => [...pts].sort((a, b) => k.depthOf([a[0], a[1], 0], P) - k.depthOf([b[0], b[1], 0], P));

function caseBox() {
  const out = [`<path class="iso-halo" d="${k.haloOf(CASE, -CASE_H - FOOT_H, CASE_H, P)}"/>`];
  for (const [x, y] of byDepth(k.corners(CASE, 18))) {
    out.push(S(k.cylinder(x, y, 7, -CASE_H - FOOT_H, 1.4, P, 28), { tone: "lo" }));
    out.push(S(k.cylinder(x, y, 5.2, -CASE_H - FOOT_H + 1.4, FOOT_H - 1.4, P, 28), { tone: "mid" }));
  }
  const seam = k.sideSeam(CASE, -5, P, 9);
  out.push(S(k.slabOf(CASE, -CASE_H, CASE_H, P, 9, 1.4), { tone: "mid", inner: L(seam, { tone: "faint" }) }));
  out.push(L(k.planOutline(k.insetPlan(CASE, 5), 0, P), { tone: "lo" }));
  const screws = k.corners(CASE, 9);
  out.push(L(screws.map(([x, y]) => k.ring(x, y, 2.2, 0, P, 16)).join(""), { tone: "lo" }));
  out.push(D(screws.map(([x, y]) => at([x, y, 0])), { size: 0.5 }));
  // Label plate in the front corner: three rule lines stand for engraved text.
  const label = { x: -84, y: 62, w: 26, d: 22, r: 1.5 };
  out.push(S(k.slabOf(label, 0, 0.6, P, 3), { tone: "lo", crease: "none" }));
  for (const [i, y] of [68, 73, 78].entries())
    out.push(L(k.lineOnTop([label.x + 4, y], [label.x + (i === 2 ? 13 : 21), y], 0.6, P), { tone: "faint", free: true }));
  out.push(D(k.corners(label, 2.2).map(([x, y]) => at([x, y, 0.6])), { size: 0.4 }));
  // Fixed scale ring round the platter: where in the chat the disc stands, read at the comb.
  out.push(L(k.ring(0, 0, BEZEL[0], 0, P, 96) + k.ring(0, 0, BEZEL[1], 0, P, 96), { tone: "lo" }));
  const scale = k.radialTicks(0, 0, BEZEL[1] - 0.4, 72, 6, 0, [2, 4.2], P);
  out.push(L(scale.minor, { tone: "faint" }), L(scale.major, { tone: "lo" }));
  out.push(L(k.lineOnTop([0, -BEZEL[0]], [0, -BEZEL[1]], 0, P), { tone: "hi" }));
  // Lid hinges on the back edge (the lid is off).
  for (const y of [-70, 40]) {
    const knuckle = { x: CASE.x + 1, y, w: 7, d: 22, r: 1.2 };
    out.push(S(k.slabOf(knuckle, 0, 3.2, P, 3, 0.3), { tone: "mid", inner: L(k.sideSeam(knuckle, 1.6, P, 3), { tone: "faint" }) }));
    out.push(D([[knuckle.x + 3.5, y + 4], [knuckle.x + 3.5, y + 18]].map(([a, b]) => at([a, b, 3.2])), { size: 0.4 }));
  }
  // The drive bay: a raised rail divides it from the disc.
  const rail = { x: BAY_X - 4, y: CASE.y + 8, w: 3, d: CASE.d - 16, r: 1 };
  out.push(S(k.slabOf(rail, 0, 2.2, P, 2, 0.3), { tone: "mid" }));
  out.push(D([CASE.y + 14, CASE.y + CASE.d - 14].map((y) => at([rail.x + 1.5, y, 2.2])), { size: 0.4 }));
  return out.join("");
}

function drive() {
  const out = [];
  // Tempo slot with its scale and lever.
  out.push(L(k.planOutline(TEMPO, 0, P, 3), { tone: "lo" }));
  const t = k.topTicks(TEMPO.x + 3, TEMPO.x + TEMPO.w - 3, 2, 4, TEMPO.y + TEMPO.d, 0, [1.6, 3], P);
  out.push(L(t.minor, { tone: "faint" }), L(t.major, { tone: "lo" }));
  out.push(S(k.slabOf({ x: TEMPO.x + 20, y: TEMPO.y + 3, w: 3, d: 3, r: 0.6 }, 0, 4, P, 2), { tone: "mid" }));
  out.push(S(k.cylinder(TEMPO.x + 21.5, TEMPO.y + 4.5, 2.6, 4, 3, P, 18), { tone: "mid" }));
  out.push(L(k.knurl(TEMPO.x + 21.5, TEMPO.y + 4.5, 2.6, 4, 7, 16, P), { tone: "lo" }));
  // Governor: a housing with vent slots, a shaft and a two-vane air brake on top.
  const g = GOVERNOR;
  out.push(S(k.slabOf(g, 0, 9, P, 3, 0.6), { tone: "mid", inner: L(k.sideSeam(g, 3, P, 3), { tone: "faint" }) }));
  out.push(L([0, 1, 2, 3].map((i) => k.planOutline({ x: g.x + 4, y: g.y + 4 + i * 4, w: 12, d: 1.6, r: 0.8 }, 9, P, 2)).join(""), { tone: "lo" }));
  out.push(D(k.corners(g, 2.4).map(([x, y]) => at([x, y, 9])), { size: 0.45 }));
  const shaft = [g.x + 24, g.y + 15];
  out.push(S(k.cylinder(shaft[0], shaft[1], 3, 9, 1.4, P, 18), { tone: "mid" }));
  out.push(S(k.cylinder(shaft[0], shaft[1], 1, 10.4, 12, P, 12), { tone: "mid", crease: "none" }));
  out.push(S(k.slabOf({ x: shaft[0] - 6, y: shaft[1] - 0.4, w: 12, d: 0.8, r: 0.3 }, 14, 6, P, 2), { tone: "mid" }));
  out.push(S(k.cylinder(shaft[0], shaft[1], 1.6, 22.4, 1.2, P, 12), { tone: "mid" }));
  // Spring barrel: the chat's power, with the winding key on its arbor.
  const [bx, by] = BARREL;
  out.push(`<path class="iso-halo" d="${k.haloOf({ x: bx - 16, y: by - 16, w: 32, d: 32, r: 16 }, 0, 0.1, P)}" style="filter:blur(3px)"/>`);
  out.push(S(k.cylinder(bx, by, 16, 0, 1.6, P, 48, 0.4), { tone: "lo" }));
  out.push(S(k.cylinder(bx, by, 14, 1.6, 11, P, 56, 0.6), { tone: "mid" }));
  out.push(L([4.5, 8.5].map((z) => k.sideArc(bx, by, 14, z, P, 32)).join(""), { tone: "faint" }));
  out.push(L(k.ring(bx, by, 11, 12.6, P, 48), { tone: "lo" }));
  const teethRing = k.radialTicks(bx, by, 14, 48, 4, 12.6, [1.4, 1.4], P);
  out.push(L(teethRing.minor + teethRing.major, { tone: "lo" }));
  out.push(D([0, 120, 240].map((a) => at([bx + 7 * Math.sin(a * Math.PI / 180), by - 7 * Math.cos(a * Math.PI / 180), 12.6])), { size: 0.45 }));
  out.push(S(k.cylinder(bx, by, 2.4, 12.6, 9, P, 18), { tone: "mid" }));
  out.push(S(k.cylinder(bx, by, 3.6, 21.6, 2, P, 20), { tone: "mid" }));
  out.push(S(k.slabOf({ x: bx - 8, y: by - 1, w: 16, d: 2, r: 0.9 }, 23.6, 10, P, 3, 0.3), { tone: "mid", inner: L(k.sideSeam({ x: bx - 8, y: by - 1, w: 16, d: 2, r: 0.9 }, 28.6, P, 3), { tone: "faint" }) }));
  return out.join("");
}

function discArt() {
  const out = [`<path class="iso-halo" d="${k.haloOf({ x: -PLATTER_R, y: -PLATTER_R, w: 2 * PLATTER_R, d: 2 * PLATTER_R, r: PLATTER_R }, 1, 0.1, P)}" style="filter:blur(4px)"/>`];
  out.push(S(k.cylinder(0, 0, PLATTER_R, 1, 3, P, 72, 0.6), { tone: "mid" }));
  out.push(L(k.sideArc(0, 0, PLATTER_R, 2.5, P, 48), { tone: "faint" }));
  out.push(S(k.cylinder(0, 0, DISC_R, 4, 1, P, 72, 0.5), { tone: "hi", crease: "lo" }));
  // One faint groove per track: the 11 hooks.
  out.push(L(HOOKS.map((_, i) => k.ring(0, 0, TRACK(i), DISC_TOP, P, 72)).join(""), { tone: "faint" }));
  out.push(L(k.ring(0, 0, DISC_R - 4, DISC_TOP, P, 72), { tone: "lo" }));
  // The disc's paper label between hub and first track.
  out.push(L(k.ring(0, 0, 12.5, DISC_TOP, P, 40) + k.ring(0, 0, 20, DISC_TOP, P, 48), { tone: "lo" }));
  return out.join("");
}

const ticksAt = (turn) => {
  const t = k.radialTicks(0, 0, DISC_R - 0.6, 72, 6, DISC_TOP, [1.4, 3], P, turn);
  return L(t.minor, { tone: "lo" }) + L(t.major, { tone: "mid" });
};

function hub() {
  const out = [];
  out.push(S(k.cylinder(0, 0, 11, DISC_TOP, 1.6, P, 40, 0.4), { tone: "mid" }));
  out.push(D([0, 90, 180, 270].map((a) => at([8 * Math.sin(a * Math.PI / 180), -8 * Math.cos(a * Math.PI / 180), DISC_TOP + 1.6])), { size: 0.45 }));
  out.push(S(k.cylinder(0, 0, 5, DISC_TOP + 1.6, 4, P, 28), { tone: "mid" }));
  out.push(L(k.knurl(0, 0, 5, DISC_TOP + 1.6, DISC_TOP + 5.6, 30, P), { tone: "lo" }));
  out.push(L(k.ring(0, 0, 1.6, DISC_TOP + 5.6, P, 16), { tone: "mid" }));
  return out.join("");
}

const toothPlan = (i) => ({ x: -4, y: -TRACK(i) - 1.3, w: 18, d: 2.6, r: 0.5 });
function teeth() {
  return HOOKS.map((_, i) => {
    const plan = toothPlan(i);
    const plain = S(k.slabOf(plan, TOOTH_Z, TOOTH_H, P, 2, 0.3), { tone: i === ROOT ? "lo" : "hi", crease: "lo" });
    const lit = S(k.slabOf(plan, TOOTH_Z, TOOTH_H, P, 2, 0.3), { tone: "hi", lit: true });
    return `<g data-tooth="${i}"><g data-look="plain">${plain}</g><g data-look="lit" style="display:none">${lit}</g></g>`;
  }).join("");
}

function comb() {
  const out = [];
  out.push(S(k.slabOf(BLOCK, 0, BEAM_TOP, P, 3, 0.6), { tone: "mid", inner: L(k.sideSeam(BLOCK, 4, P, 3), { tone: "faint" }) }));
  out.push(D([[BLOCK.x + 4, BLOCK.y + 4], [BLOCK.x + BLOCK.w - 4, BLOCK.y + 4]].map(([x, y]) => at([x, y, BEAM_TOP])), { size: 0.5 }));
  return out.join("");
}
function combFront() {
  const out = [];
  out.push(S(k.slabOf(COMB, PLATE_Z, PLATE_TOP - PLATE_Z, P, 2, 0.4), { tone: "mid" }));
  out.push(S(k.slabOf(BEAM, PLATE_TOP, BEAM_TOP - PLATE_TOP, P, 3, 0.6), { tone: "mid" }));
  // A tick and a screw per tooth on the beam; the root-owned tooth gets a square seal.
  out.push(L(HOOKS.map((_, i) => k.lineOnTop([BEAM.x, -TRACK(i)], [BEAM.x + 3, -TRACK(i)], BEAM_TOP, P)).join(""), { tone: "lo" }));
  out.push(D(HOOKS.map((_, i) => i).filter((i) => i !== ROOT).map((i) => at([BEAM.x + 7, -TRACK(i), BEAM_TOP])), { size: 0.45 }));
  out.push(S(k.slabOf({ x: BEAM.x + 5.4, y: -TRACK(ROOT) - 1.6, w: 3.2, d: 3.2, r: 0.3 }, BEAM_TOP, 0.9, P, 2), { tone: "hi", crease: "lo" }));
  out.push(D([[BEAM.x + 6, BEAM.y + 5], [BEAM.x + 6, BEAM.y + BEAM.d - 4]].map(([x, y]) => at([x, y, BEAM_TOP])), { size: 0.5, tone: "lo" }));
  return out.join("");
}

const svg = k.figureSvg({
  width: WIDTH, height: HEIGHT,
  label: "A disc music box. The disc turns once per Claude chat; its 11 grooves are the 11 hooks, and pins on them pluck the comb's teeth as each event comes round: SessionStart, a prompt, two tool calls with a Yes/No box, Stop, SessionEnd.",
  body: [
    caseBox(),
    discArt(),
    `<g data-part="ticks">${ticksAt(0)}</g>`,
    `<g data-part="pins-back"></g>`,
    hub(),
    `<g data-part="pins-mid"></g>`,
    comb(),
    teeth(),
    combFront(),
    `<g data-part="pins-front"></g>`,
    drive(),
  ],
});

const live = `
const P = ${JSON.stringify(P)};
const HOOKS = ${JSON.stringify(HOOKS)};
const EVENTS = ${JSON.stringify(EVENTS)};
const TRACK = ${TRACK.toString()};
const DISC_R = ${DISC_R}, DISC_TOP = ${DISC_TOP}, PIN_H = ${PIN_H}, PIN_R = ${PIN_R}, FRONT_X = ${BEAM.x + BEAM.w + 1};
const stage = document.querySelector(".iso-stage");
const svg = stage.querySelector("svg");
const part = (name) => svg.querySelector('[data-part="' + name + '"]');
const ticks = part("ticks"), pinsBack = part("pins-back"), pinsMid = part("pins-mid"), pinsFront = part("pins-front");
const teeth = [...svg.querySelectorAll("[data-tooth]")];
const readout = document.querySelector("[data-readout]");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const rad = (d) => d * Math.PI / 180;
const HUB_DEPTH = depthOf([0, 0, 0], P);
const pins = EVENTS.flatMap((e) => e.hooks.map((h) => ({ at: e.at, track: h })));
// Tour: one chat; the first Stop finds work left, so Claude goes back for one more tool call.
const TOUR = [[0, 0], [250, 9], [168, 11.5], [360, 19], [360, 21]];
const tourAt = (t) => {
  t = t % TOUR[TOUR.length - 1][1];
  for (let i = 1; i < TOUR.length; i++) {
    const [a, ta] = TOUR[i - 1], [b, tb] = TOUR[i];
    if (t <= tb) { const u = (t - ta) / (tb - ta || 1); return a + (b - a) * (u * u * (3 - 2 * u)); }
  }
  return 0;
};
let turn = 0, target = 0, clock = 0, last = 0, frame = 0, touring = true, visible = false, idle = 0, sentBack = false;
const springs = HOOKS.map(() => ({ lift: 0, rate: 0, glow: 0, was: 0 }));
function eventNear(t) {
  let best = null;
  for (const e of EVENTS) { const d = t - e.at; if (d >= -3 && d <= 16 && (!best || Math.abs(d) < Math.abs(t - best.at))) best = e; }
  return best;
}
function draw() {
  ticks.innerHTML = (() => {
    const r = radialTicks(0, 0, DISC_R - 0.6, 72, 6, DISC_TOP, [1.4, 3], P, rad(turn));
    const a = rad(turn), rule = (rr, half) => { const c = [rr * Math.sin(a), -rr * Math.cos(a)], t = [Math.cos(a) * half, Math.sin(a) * half]; return lineOnTop([c[0] - t[0], c[1] - t[1]], [c[0] + t[0], c[1] + t[1]], DISC_TOP, P); };
    const label = rule(14.5, 4) + rule(16.5, 6) + rule(18.2, 3.5);
    return '<path class="iso-line" data-tone="lo" d="' + r.minor + '"/><path class="iso-line" data-tone="mid" d="' + r.major + '"/><path class="iso-line" data-tone="faint" data-free="true" d="' + label + '"/>';
  })();
  const groups = [[], [], []];
  for (const p of pins) {
    const b = rad(turn - p.at), r = TRACK(p.track);
    const x = r * Math.sin(b), y = -r * Math.cos(b);
    const s = solidSvg(cylinder(x, y, PIN_R, DISC_TOP, PIN_H, P, 14), { tone: "hi", crease: "lo" });
    groups[x > FRONT_X ? 2 : depthOf([x, y, 0], P) < HUB_DEPTH ? 0 : 1].push([depthOf([x, y, 0], P), s]);
  }
  [pinsBack, pinsMid, pinsFront].forEach((g, i) => { g.innerHTML = groups[i].sort((a, b) => a[0] - b[0]).map((p) => p[1]).join(""); });
  teeth.forEach((el, i) => {
    const t = springs[i];
    el.setAttribute("transform", translateAlong(P, [0, 0, t.lift]));
    const lit = t.glow > 0.15;
    el.children[0].style.display = lit ? "none" : "";
    el.children[1].style.display = lit ? "" : "none";
  });
  const e = eventNear(turn);
  const text = e ? e.name + " · " + (e.hooks.length === 1 ? HOOKS[e.hooks[0]] : e.hooks.length + " hooks") : (turn > 250 && turn < 300 && sentBack ? "Stop hook sent Claude back" : "Claude working");
  if (readout.textContent !== text) readout.textContent = text;
  stage.setAttribute("aria-valuenow", String(Math.round(turn)));
  stage.setAttribute("aria-valuetext", text);
}
function pluck(dt) {
  for (let i = 0; i < HOOKS.length; i++) {
    const t = springs[i];
    let press = 0;
    for (const p of pins) if (p.track === i) { const d = turn - p.at; if (d > -4 && d <= 0) press = Math.max(press, (4 + d) / 4 * 1.3); }
    if (press > 0) { t.lift = press; t.rate = 0; t.glow = 1; }
    else {
      if (t.was > 0.6) t.rate = 60;
      for (let s = 0; s < 4; s++) { t.rate += (-t.lift * 2400 - t.rate * 16) * dt / 4; t.lift += t.rate * dt / 4; }
      t.glow = Math.max(0, t.glow - dt / 0.6);
    }
    t.was = press;
  }
}
function tick(now) {
  const dt = last ? Math.min((now - last) / 1000, 1 / 30) : 1 / 60;
  last = now;
  if (touring) { clock += dt; target = tourAt(clock); sentBack = clock % 21 > 9 && clock % 21 < 13; }
  const before = turn;
  turn = still.matches ? target : turn + (target - turn) * (1 - Math.exp(-dt / 0.12));
  if (Math.abs(target - turn) < 0.01) turn = target;
  pluck(Math.abs(turn - before) > 0 || springs.some((r) => r.lift !== 0) ? dt : 0);
  if (still.matches) springs.forEach((r) => { r.lift = 0; r.rate = 0; });
  springs.forEach((r) => { if (Math.abs(r.lift) < 0.004 && Math.abs(r.rate) < 0.05) { r.lift = 0; r.rate = 0; } });
  draw();
  const settled = !touring && turn === target && springs.every((r) => r.lift === 0 && r.glow === 0);
  frame = visible && !settled ? requestAnimationFrame(tick) : 0;
}
const run = () => { if (!frame && visible) { last = 0; frame = requestAnimationFrame(tick); } };
const steer = (to) => { touring = false; sentBack = false; target = Math.max(0, Math.min(359, to)); clearTimeout(idle); idle = setTimeout(() => { touring = !still.matches; clock = 0; turn = 0; run(); }, 4000); run(); };
new IntersectionObserver((es) => { visible = es[es.length - 1].isIntersecting; if (visible) run(); }, { rootMargin: "120px 0px" }).observe(stage);
if (still.matches) { touring = false; turn = target = EVENTS[7].at; }
stage.addEventListener("pointermove", (ev) => { const b = svg.getBoundingClientRect(); steer(Math.max(0, Math.min(1, (ev.clientX - b.left) / b.width)) * 359); });
stage.addEventListener("keydown", (ev) => {
  const i = EVENTS.findIndex((e) => e.at > target + 0.5);
  let to = null;
  if (ev.key === "ArrowRight" || ev.key === "ArrowUp") to = i < 0 ? 359 : EVENTS[i].at;
  if (ev.key === "ArrowLeft" || ev.key === "ArrowDown") { const back = [...EVENTS].reverse().find((e) => e.at < target - 0.5); to = back ? back.at : 0; }
  if (ev.key === "Home") to = 0;
  if (ev.key === "End") to = 359;
  if (to === null) return;
  ev.preventDefault();
  steer(to);
});
draw();
`;

const body = k.plateHtml({
  fig: "Fig 1",
  title: "Life of one chat",
  hint: "Hover or arrow keys to turn",
  readout: "Claude working",
  keys: [
    { mark: "lit", label: "The tooth being plucked: a hook running now" },
    { mark: "raised", label: "Pins: one per hook an event runs; tracks inner to outer: " + HOOKS.join(", ") },
    { mark: "dim", label: "Square-sealed inner tooth: the work guard, root-owned" },
  ],
  caption: "One turn of the disc is one chat. SessionStart plucks five hooks at once (Claude Code runs an event's hooks side by side); each prompt, tool call and Yes/No box plucks the waiting alert or the ~/.claude autocommit; Stop plucks four checks, and when one finds work left behind it sends Claude back for another pass; SessionEnd releases the work guard's board claim. Hooks wired as of 2026-10-17, issue #366.",
  body: `<div class="iso-stage" tabindex="0" role="slider" aria-label="Life of one chat: arrow keys step from event to event" aria-valuemin="0" aria-valuemax="359" aria-valuenow="0">${svg}</div>`,
});

const name = theme === "light" ? "life-of-a-chat-light.html" : "life-of-a-chat.html";
writeFileSync(join(HERE, name), k.pageHtml({ title: "Life of one chat", theme, body, script: kitScript() + live }));
console.log("wrote", name);
