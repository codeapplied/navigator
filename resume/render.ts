// The render seam (issue #30): turns a Selection that has already passed
// check() (./check.ts) into a compiled PDF, using confirmed Portfolio data
// (read through db, a Database already open against portfolio.db) and the
// profile row. This is the first half of the render seam described in issue
// #26 -- build_log, the permanent filename and the hold-back gate are #31.
//
// Access contract (portfolio.md, wayfinder issue #11): like check.ts, this
// file may only query builder_* views, never a base table.
import type { Database } from "bun:sqlite";
import { check, type CheckOptions, type CheckReport } from "./check";
import type { Selection } from "./selection";
import { compile, type BuildResult, type EntryBlock, type ResumeContent } from "./build";

interface ExperienceRow {
  id: number;
  kind: string;
  org: string;
  title: string;
  start_date: string | null;
  end_date: string | null;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// experience.start_date/end_date are free-text 'YYYY', 'YYYY-MM' or
// 'YYYY-MM-DD' (schema.ts) -- the length is the granularity, same convention
// as fact.happened_on.
function formatDate(d: string): string {
  const [y, m] = d.split("-");
  if (!m) return y;
  return `${MONTHS[Number(m) - 1]} ${y}`;
}

function formatRange(start: string | null, end: string | null): string {
  if (start && end && start === end) return formatDate(start);
  return `${start ? formatDate(start) : "?"} - ${end ? formatDate(end) : "Present"}`;
}

// Which of the Template's fixed sections (issue #27) an experience.kind
// belongs to. 'job' and 'internship' both read as Experience -- the spec's
// six sections don't distinguish them, and the Selection shape (issue #28)
// carries no field that would.
const SECTION_BY_KIND: Record<string, "experience" | "projects" | "positions" | "extracurricular" | "education"> = {
  job: "experience",
  internship: "experience",
  project: "projects",
  position: "positions",
  achievement: "extracurricular",
  education: "education",
};

// Maps a Selection onto a ResumeContent (build.ts) using each cited
// experience's confirmed Portfolio row (org/title/dates, via builder_experience)
// and the profile row. Bullet text is taken verbatim from the Selection --
// check() has already verified every claim in it.
//
// Skills are never populated here: the Selection shape (issue #28) has no
// field naming which skills to print, and there is no builder_skill view to
// derive them from cited Facts without naming skill_fact (a base table)
// directly. Left for a future ticket; omitting SkillsBlock is a Template
// no-op, not a missing feature of this seam.
export function buildResumeContent(db: Database, selection: Selection, profile: Record<string, unknown>): ResumeContent {
  const content: ResumeContent = {
    person: {
      name: String(profile.full_name ?? ""),
      addressLine: String(profile.address ?? ""),
      contactLine: [profile.email, profile.phone].filter(Boolean).join(" | "),
      linkLine: String(profile.linkedin ?? ""),
    },
  };

  const buckets: Record<"experience" | "projects" | "positions" | "extracurricular", EntryBlock[]> = {
    experience: [],
    projects: [],
    positions: [],
    extracurricular: [],
  };
  const education: { school: string; degreeField: string; dates: string }[] = [];
  const educationOtherLines: string[] = [];

  for (const exSel of selection.experiences) {
    const ex = db.query("SELECT id, kind, org, title, start_date, end_date FROM builder_experience WHERE id = ?").get(exSel.id) as
      | ExperienceRow
      | null;
    if (!ex) throw new Error(`render: experience ${exSel.id} not found in the Portfolio`);

    const dates = formatRange(ex.start_date, ex.end_date);
    const section = SECTION_BY_KIND[ex.kind];

    if (section === "education") {
      // EduRow (template.tex) prints org/degree/dates only -- a selected
      // education experience's bullets are checked by check() (so a cited
      // number, e.g. a GPA, still needs Fact/fact_number backing) but folded
      // into the degree line as a suffix here, rather than printed as
      // separate lines the way an Experience entry's bullets are.
      const suffix = exSel.bullets.length ? `, ${exSel.bullets.map((b) => b.text).join(" | ")}` : "";
      if (exSel.deemphasized) {
        educationOtherLines.push(`${ex.org} - ${ex.title}${suffix}, ${dates}`);
      } else {
        education.push({ school: ex.org, degreeField: `${ex.title}${suffix}`, dates });
      }
      continue;
    }

    buckets[section].push({ org: ex.org, title: ex.title, dates, bullets: exSel.bullets.map((b) => b.text) });
  }

  if (buckets.experience.length) content.experience = buckets.experience;
  if (buckets.projects.length) content.projects = buckets.projects;
  if (buckets.positions.length) content.positions = buckets.positions;
  if (buckets.extracurricular.length) content.extracurricular = buckets.extracurricular;
  if (education.length) content.education = education;
  if (educationOtherLines.length) content.educationOther = educationOtherLines.join(" | ");

  return content;
}

export interface RenderResult {
  report: CheckReport;
  build?: BuildResult;
}

// Composes check() and compile(): a selection check() blocks is never sent
// to Tectonic (issue #30's acceptance criterion 4). Shared by render() and
// renderBase() (issue #52), which differ only in the check() options they pass.
function runRender(db: Database, selection: Selection, profile: Record<string, unknown>, outDir: string, checkOpts: CheckOptions): RenderResult {
  const report = check(db, selection, profile, checkOpts);
  if (report.blocked) return { report };
  const content = buildResumeContent(db, selection, profile);
  return { report, build: compile(content, outDir, selection.name) };
}

export function render(db: Database, selection: Selection, profile: Record<string, unknown>, outDir: string): RenderResult {
  return runRender(db, selection, profile, outDir, {});
}

// The base-Resume render entry point (issue #52): identical to render()
// except it tells check() to skip the one-page-budget Fit rule -- every
// other Fit rule (Fact citation, verb ceiling, Claim limits, Derived
// figures) still runs and can still block, exactly as the tailored path.
// Not reached through Selection or any flag on render(); a base Resume is
// built by calling this entry point instead, conversationally triggered
// (CLAUDE.md), not via a command.
export function renderBase(db: Database, selection: Selection, profile: Record<string, unknown>, outDir: string): RenderResult {
  return runRender(db, selection, profile, outDir, { skipPageBudget: true });
}
