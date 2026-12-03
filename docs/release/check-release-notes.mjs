/**
 * Release documentation gate (WP-J4; OPS-004 release rules, DOC-048 REL-03 release notes before
 * deployment, "checklist completed with real evidence only").
 *
 *   node docs/release/check-release-notes.mjs                 # every release-notes file + checklist
 *   node docs/release/check-release-notes.mjs --tag v1.2.3    # also: the notes of this tag exist
 *
 * Checks, per release-notes file:
 *  1. the file name is release-notes-v<semantic version>.md and the title and "Version" row name the
 *     same version (OPS-004: semantic versions);
 *  2. the sections OPS-004 and DOC-048 ask for are present and not empty (scope, contents, test
 *     evidence, known limitations, compatibility, BKL approval, blockers, deployment notes);
 *  3. every repository path quoted as evidence exists (no evidence that is not in the repository).
 * The go-live readiness checklist gets check 3 as well.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const HERE = dirname(fileURLToPath(import.meta.url));
export const ROOT = resolve(HERE, '../..');

// semver 2.0.0 core with an optional pre-release (build metadata is not used in tags here).
const SEMVER =
  '(0|[1-9]\\d*)\\.(0|[1-9]\\d*)\\.(0|[1-9]\\d*)(?:-[0-9A-Za-z-]+(?:\\.[0-9A-Za-z-]+)*)?';
export const NOTES_FILE_RE = new RegExp(`^release-notes-v(${SEMVER})\\.md$`);
export const TAG_RE = new RegExp(`^v${SEMVER}$`);

/** Sections every release-notes file has (heading text, matched case-insensitively). */
export const REQUIRED_SECTIONS = [
  { heading: 'Scope', why: 'release scope' },
  { heading: 'What is in this release', why: 'contents' },
  { heading: 'Test and evidence', why: 'DOC-048 REL-01/REL-02 test evidence' },
  { heading: 'Known limitations', why: 'DOC-048 REL-03' },
  { heading: 'Compatibility', why: 'OPS-004 versions and station formats' },
  { heading: 'BKL approval', why: 'OPS-004 / DOC-048 REL-04 workflow-changing releases' },
  { heading: 'Blockers', why: 'external blockers' },
  { heading: 'Deployment notes', why: 'DOC-048 REL-05..REL-09' },
];

/** Top-level directories whose quoted paths must exist. */
const REPO_DIRS = [
  '.github/',
  'apps/',
  'docs/',
  'e2e/',
  'infra/',
  'packages/',
  'project-memory/',
  'scripts/',
  'tools/',
];

/** `## 3. Heading` -> { title: 'Heading', body } for every level-2 section. */
export function sections(markdown) {
  const out = [];
  let current = null;
  for (const line of markdown.split('\n')) {
    const m = /^##\s+(?:\d+\.\s+)?(.+?)\s*$/.exec(line);
    if (m && !line.startsWith('###')) {
      current = { title: m[1], body: [] };
      out.push(current);
    } else if (current) {
      current.body.push(line);
    }
  }
  return out.map((s) => ({ title: s.title, body: s.body.join('\n').trim() }));
}

/** Repository paths quoted in backticks (placeholders, globs and brace lists are skipped). */
export function quotedPaths(markdown) {
  const paths = new Set();
  for (const m of markdown.matchAll(/`([^`\s]+)`/g)) {
    const p = m[1];
    if (!REPO_DIRS.some((d) => p.startsWith(d))) continue;
    if (/[<>{}*$]/.test(p)) continue;
    paths.add(p.replace(/[#:].*$/, ''));
  }
  return [...paths].sort();
}

export function missingPaths(markdown, root = ROOT) {
  return quotedPaths(markdown).filter((p) => !existsSync(join(root, p)));
}

/** Problems of one release-notes file (empty when it passes). */
export function notesProblems(fileName, markdown, root = ROOT) {
  const problems = [];
  const name = NOTES_FILE_RE.exec(fileName);
  if (!name) {
    return [`${fileName}: name must be release-notes-v<semantic version>.md (OPS-004)`];
  }
  const version = name[1];
  const title = markdown.split('\n').find((l) => l.startsWith('# '));
  if (!title || !title.includes(`v${version}`)) {
    problems.push(`${fileName}: the title must name v${version}`);
  }
  const versionRow = /^\|\s*Version\s*\|\s*([^\s|]+)/m.exec(markdown);
  if (!versionRow || versionRow[1] !== version) {
    problems.push(`${fileName}: the "Version" row must be ${version}`);
  }
  const found = sections(markdown);
  for (const req of REQUIRED_SECTIONS) {
    const s = found.find((f) => f.title.toLowerCase().includes(req.heading.toLowerCase()));
    if (!s) problems.push(`${fileName}: missing section "${req.heading}" (${req.why})`);
    else if (s.body.length === 0) problems.push(`${fileName}: section "${s.title}" is empty`);
  }
  for (const p of missingPaths(markdown, root)) {
    problems.push(`${fileName}: quoted evidence path does not exist: ${p}`);
  }
  return problems;
}

/** Runs every check; `tag` additionally requires that tag's notes file. */
export function runChecks({ root = ROOT, tag } = {}) {
  const dir = join(root, 'docs', 'release');
  const problems = [];
  if (tag !== undefined) {
    if (!TAG_RE.test(tag)) problems.push(`tag ${tag} is not v<semantic version> (OPS-004)`);
    else if (!existsSync(join(dir, `release-notes-${tag}.md`))) {
      problems.push(
        `missing docs/release/release-notes-${tag}.md: release notes come before deployment (OPS-004, DOC-048 REL-03)`,
      );
    }
  }
  const files = existsSync(dir)
    ? readdirSync(dir).filter((f) => f.startsWith('release-notes'))
    : [];
  for (const f of files.sort()) {
    problems.push(...notesProblems(f, readFileSync(join(dir, f), 'utf8'), root));
  }
  const checklist = join(dir, 'go-live-readiness.md');
  if (existsSync(checklist)) {
    for (const p of missingPaths(readFileSync(checklist, 'utf8'), root)) {
      problems.push(`go-live-readiness.md: quoted evidence path does not exist: ${p}`);
    }
  }
  return { problems, checked: files.length };
}

function main() {
  const { values } = parseArgs({ options: { tag: { type: 'string' } } });
  const { problems, checked } = runChecks({ tag: values.tag });
  if (problems.length > 0) {
    console.error(problems.join('\n'));
    console.error(`\nRelease documentation check FAILED (${problems.length} problem(s))`);
    return 1;
  }
  console.warn(`Release documentation check passed: ${checked} release-notes file(s)`);
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main();
}
