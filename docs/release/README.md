# Release documentation

Owner: WP-J4 (Release Manager / Technical Writer). Supporting requirements: OPS-004 (release notes
before deployment, semantic versions), TEST-014 (UAT sign-off before go-live). Source checklist:
DOC-048 (Release and Go-Live Readiness Checklist).

| File                                                         | What it is                                                                                     |
| ------------------------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| [`../../CHANGELOG.md`](../../CHANGELOG.md)                   | Change log of the whole history, grouped by feature area                                       |
| [`release-notes-v1.0.0-rc1.md`](release-notes-v1.0.0-rc1.md) | Release notes of the first release candidate: scope, limitations, pending decisions, blockers  |
| [`go-live-readiness.md`](go-live-readiness.md)               | DOC-048 checklist items and quality/rollout gates mapped to evidence or to an external blocker |
| [`check-release-notes.mjs`](check-release-notes.mjs)         | Release documentation gate (CI `docs` job, release `verify` job) and its tests                 |

## Rules

1. One release-notes file per version, named `release-notes-v<version>.md` after the git tag. The
   release workflow (`.github/workflows/release.yml`, job `verify`) fails a tag whose notes file is
   missing or incomplete, so the notes exist before the image is built and can be sent to BKL before
   deployment (DOC-048 REL-03). `check-release-notes.mjs` (also run by the CI `docs` job) requires
   the title and "Version" row to match the file name, the sections Scope, What is in this release,
   Test and evidence, Known limitations, Compatibility (OPS-004 versions and station formats), BKL
   approval (workflow-changing releases), Blockers and Deployment notes, and that every repository
   path quoted in the notes or in `go-live-readiness.md` exists.
2. The draft GitHub release text is generated from the commits since the previous tag
   (`scripts/ops/release-notes.sh`); the committed notes add what commits cannot say: scope, known
   limitations, BKL-pending decisions with their defaults, and blockers.
3. Numbers in release notes come from a real run (RTM tool, test runners, CI artifacts), with the
   command and the commit they came from. Nothing is marked done without evidence in the repository
   or a signed record; items that need BKL, counsel, hardware or a pilot are listed as blocked with
   the blocker ID from `project-memory/ASSUMPTIONS_AND_BLOCKERS.md`.
4. The go-live checklist is filled in only with real evidence. A checklist row is never ticked on
   behalf of a BKL approver.

## Producing the evidence for a release

```bash
# RTM evidence and the NFR-097 regression gate (CI job rtm-evidence does the same and uploads the
# artifact "rtm-evidence"). Use your own test namespace.
BKL_TEST_NS=<ns> node tools/rtm/src/cli.ts --gate \
  --baseline tools/rtm/evidence-baseline.json \
  --out test-results/RTM_EVIDENCE.md --summary test-results/rtm-summary.json

# After a full run that includes the Playwright report, protect newly passing requirements:
BKL_TEST_NS=<ns> node tools/rtm/src/cli.ts --baseline tools/rtm/evidence-baseline.json --update-baseline

# Release notes and checklist rules (tests, then the check; --tag also requires that tag's notes)
node --test docs/release/check-release-notes.test.mjs
node docs/release/check-release-notes.mjs --tag v1.0.0-rc1

# Changelog section for a tag
scripts/ops/release-notes.sh v1.0.0-rc1
```
