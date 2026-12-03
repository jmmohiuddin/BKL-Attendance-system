/**
 * Tests of the release documentation gate (WP-J4; OPS-004, DOC-048 REL-03). No database or network.
 *
 *   node --test docs/release/check-release-notes.test.mjs
 */
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import {
  REQUIRED_SECTIONS,
  TAG_RE,
  notesProblems,
  quotedPaths,
  runChecks,
  sections,
} from './check-release-notes.mjs';

/** A minimal release-notes file that passes every rule. */
function goodNotes(version = '1.2.3', extra = '') {
  return [
    `# BKL Student Attendance System v${version}: release notes`,
    '',
    '| Item | Value |',
    '| --- | --- |',
    `| Version | ${version} |`,
    '',
    ...REQUIRED_SECTIONS.flatMap((s, i) => [`## ${i + 1}. ${s.heading}`, '', `Text ${i}.`, '']),
    extra,
  ].join('\n');
}

let root;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'bkl-release-'));
  mkdirSync(join(root, 'docs', 'release'), { recursive: true });
  mkdirSync(join(root, 'docs', 'ops'), { recursive: true });
  writeFileSync(join(root, 'docs', 'ops', 'runbook.md'), '# runbook\n');
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe('TC-OPS-004 OPS-004 release notes per version', () => {
  it('accepts complete notes whose name, title and Version row agree', () => {
    assert.deepEqual(notesProblems('release-notes-v1.2.3.md', goodNotes(), root), []);
    assert.deepEqual(
      notesProblems('release-notes-v1.0.0-rc1.md', goodNotes('1.0.0-rc1'), root),
      [],
    );
  });

  it('rejects a file name that is not a semantic version', () => {
    for (const bad of [
      'release-notes-1.2.3.md',
      'release-notes-v1.2.md',
      'release-notes-v01.2.3.md',
    ]) {
      assert.match(notesProblems(bad, goodNotes(), root).join('\n'), /semantic version/);
    }
  });

  it('rejects a title or Version row naming another version', () => {
    const problems = notesProblems('release-notes-v1.2.4.md', goodNotes('1.2.3'), root);
    assert.ok(problems.some((p) => p.includes('title must name v1.2.4')));
    assert.ok(problems.some((p) => p.includes('"Version" row must be 1.2.4')));
  });

  it('reports every missing or empty OPS-004 / DOC-048 section', () => {
    const noCompat = goodNotes().replace(/## \d+\. Compatibility\n\nText \d+\.\n/, '');
    assert.deepEqual(notesProblems('release-notes-v1.2.3.md', noCompat, root), [
      'release-notes-v1.2.3.md: missing section "Compatibility" (OPS-004 versions and station formats)',
    ]);
    const emptyApproval = goodNotes().replace(/(## \d+\. BKL approval\n)\nText \d+\.\n/, '$1');
    assert.deepEqual(notesProblems('release-notes-v1.2.3.md', emptyApproval, root), [
      'release-notes-v1.2.3.md: section "BKL approval" is empty',
    ]);
  });

  it('rejects evidence paths that do not exist in the repository (real evidence only)', () => {
    const md = goodNotes('1.2.3', 'See `docs/ops/runbook.md` and `docs/ops/made-up-report.md`.');
    assert.deepEqual(notesProblems('release-notes-v1.2.3.md', md, root), [
      'release-notes-v1.2.3.md: quoted evidence path does not exist: docs/ops/made-up-report.md',
    ]);
  });

  it('only checks quoted repository paths, not commands, placeholders or globs', () => {
    assert.deepEqual(
      quotedPaths(
        '`docs/a.md` `docs/b.md#anchor` `pnpm audit --prod` `docs/release/release-notes-v<version>.md` ' +
          '`apps/web/src/{a,b}` `0.1.0` `/api/v1` `permissions.ts` `infra/x.json:12`',
      ),
      ['docs/a.md', 'docs/b.md', 'infra/x.json'],
    );
  });

  it('splits level-2 sections and ignores level-3 headings', () => {
    assert.deepEqual(sections('# T\n## 1. Scope\nA\n### Sub\nB\n## Known limitations\n'), [
      { title: 'Scope', body: 'A\n### Sub\nB' },
      { title: 'Known limitations', body: '' },
    ]);
  });
});

describe('DOC-048 REL-03 a release tag needs its committed notes', () => {
  it('fails a tag without a notes file and passes once it exists', () => {
    let r = runChecks({ root, tag: 'v1.2.3' });
    assert.match(r.problems.join('\n'), /missing docs\/release\/release-notes-v1\.2\.3\.md/);
    writeFileSync(join(root, 'docs/release/release-notes-v1.2.3.md'), goodNotes());
    r = runChecks({ root, tag: 'v1.2.3' });
    assert.deepEqual(r.problems, []);
    assert.equal(r.checked, 1);
  });

  it('rejects a tag that is not v<semantic version>', () => {
    assert.ok(TAG_RE.test('v1.0.0-rc1'));
    assert.ok(!TAG_RE.test('1.0.0'));
    assert.match(runChecks({ root, tag: 'release-1' }).problems.join('\n'), /not v<semantic/);
  });

  it('checks every committed notes file and the checklist evidence even without a tag', () => {
    writeFileSync(join(root, 'docs/release/release-notes-v1.2.3.md'), goodNotes());
    writeFileSync(join(root, 'docs/release/release-notes-v2.0.0.md'), goodNotes('1.2.3'));
    writeFileSync(
      join(root, 'docs/release/go-live-readiness.md'),
      '| REL-01 | `docs/ops/runbook.md` | `docs/qa/missing.md` |\n',
    );
    const { problems, checked } = runChecks({ root });
    assert.equal(checked, 2);
    assert.ok(problems.some((p) => p.startsWith('release-notes-v2.0.0.md: the title')));
    assert.ok(
      problems.includes(
        'go-live-readiness.md: quoted evidence path does not exist: docs/qa/missing.md',
      ),
    );
  });

  it('the committed release documentation passes', () => {
    assert.deepEqual(runChecks({}).problems, []);
  });
});
