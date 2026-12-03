"""Generate REQUIREMENT_COVERAGE_MATRIX.md and REQUIREMENTS_TRACEABILITY.md.

Chain: source document section -> requirement -> product module (API module / web feature) -> work package
-> test cases (REG-002/DOC-021) -> automated test references (grep of *.test.ts[x]) -> acceptance evidence.
Acceptance evidence is 'pending' until a QA run records it (DOC-049 templates); a grep hit is never evidence.
"""
from __future__ import annotations

import os
from collections import Counter, defaultdict

import common as c
import trace_data as td
import work_packages as w

COVERAGE = os.path.join(c.PM_DIR, "REQUIREMENT_COVERAGE_MATRIX.md")
TRACE = os.path.join(c.PM_DIR, "REQUIREMENTS_TRACEABILITY.md")


def build() -> dict:
    reqs = c.load_requirements()
    tests = c.load_tests()
    problems = td.validate_assignment(reqs)
    if problems:
        raise SystemExit("Work-package assignment invalid:\n  " + "\n  ".join(problems))
    pwp = td.primary_wp()
    swp = td.supporting_wps()
    req_refs, tc_refs, n_files = td.scan_test_files()
    pointers = {r.id: td.source_pointer(r) for r in reqs}
    missing_ptr = [rid for rid, p in pointers.items() if p is None]

    # ------------------------------------------------------------------ traceability
    L = [c.GENERATED_BANNER.format(gen="tools/gen_traceability.py"), "", "# Requirements Traceability", "",
         "Forward chain for every REG-002 requirement: **source document section -> requirement -> product module -> "
         "work package -> test cases -> automated test references -> acceptance evidence**.", "",
         "- *Source* is the first table row defining the ID in the authoritative v2 document for its type "
         "(see MASTER_REQUIREMENTS.md summary), with the enclosing section and the line in the local conversion.",
         "- *Module* comes from the primary work package (INTEGRATION_CONTRACTS.md s.1 module names; `web:` = staff feature "
         "folder or `station`).",
         "- *Automated refs* lists test files under `apps/`, `packages/`, `e2e/` whose text mentions the requirement ID or one of its "
         "test-case IDs. It is a grep result, **unverified**: it does not mean the test exists in final form or passes.",
         "- *Acceptance evidence* is `pending` for every row: no QA execution has been recorded (REG-002 test status 'Not run'). "
         "It changes only when a DOC-049 execution record with real evidence exists.", "",
         f"Test files scanned: {n_files}. Requirements with at least one automated reference: "
         f"{sum(1 for r in reqs if r.id in req_refs or any(t in tc_refs for t in r.tests))} of {len(reqs)}.", ""]
    by_type = defaultdict(list)
    for r in reqs:
        by_type[r.type].append(r)
    for t in c.REQ_TYPE_ORDER:
        L += [f"## {t}", ""]
        rows = []
        for r in by_type[t]:
            p = pointers[r.id]
            wp = pwp[r.id]
            auto = sorted(set(req_refs.get(r.id, []) + [f for tc in r.tests for f in tc_refs.get(tc, [])]))
            rows.append([r.id, r.title, c.scope_of(r.type, r.phase), p.render() if p else "-",
                         td.modules_of(wp), wp.id + (f" (+{', '.join(swp[r.id])})" if r.id in swp else ""),
                         ", ".join(r.tests) or "-", "<br>".join(f"`{a}`" for a in auto) or "-", "pending"])
        L += [c.md_table(["Requirement", "Title", "Scope", "Source", "Module", "WP (+supporting)", "Test cases",
                          "Automated refs (unverified)", "Acceptance evidence"], rows), ""]

    L += ["## Test-case catalogue (reverse trace)", "",
          "All test cases from REG-002 'Tests' enriched with DOC-021 'Test cases'. Result column is the documented status.", ""]
    rows = []
    for tc in tests.values():
        rows.append([tc.id, ", ".join(tc.requirements), tc.objective, tc.type, tc.priority, tc.environment,
                     "<br>".join(f"`{f}`" for f in tc_refs.get(tc.id, [])) or "-", tc.result])
    L += [c.md_table(["Test case", "Requirements", "Objective", "Type", "Priority", "Environment", "Automated refs (unverified)",
                      "Documented result"], rows), ""]
    c.write_file(TRACE, "\n".join(L))

    # ------------------------------------------------------------------ coverage matrix
    C = [c.GENERATED_BANNER.format(gen="tools/gen_traceability.py"), "", "# Requirement Coverage Matrix", "",
         "Roll-up of REQUIREMENTS_TRACEABILITY.md: how the 454 REG-002 requirements are covered by work packages, product "
         "modules and test cases. Every requirement has exactly one primary work package (validated on every build). "
         "Acceptance evidence is pending for all requirements.", ""]
    no_tc = [r for r in reqs if not r.tests]
    C += ["## Totals", "", c.md_table(["Measure", "Value"], [
        ["Requirements registered (REG-002)", len(reqs)],
        ["Requirements with a primary work package", len(pwp)],
        ["Requirements with a source pointer into a v2 document", len(reqs) - len(missing_ptr)],
        ["Requirements with >= 1 documented test case", len(reqs) - len(no_tc)],
        ["Requirements without a documented test case", f"{len(no_tc)} ({', '.join(r.id for r in no_tc) or 'none'})"],
        ["Test cases in catalogue", len(tests)],
        ["Test cases referenced by an automated test file (grep)", sum(1 for t in tests if t in tc_refs)],
        ["Requirements referenced by an automated test file (grep, ID or its TCs)",
         sum(1 for r in reqs if r.id in req_refs or any(t in tc_refs for t in r.tests))],
        ["Requirements with recorded acceptance evidence", 0],
    ]), ""]

    # by type x scope x coverage
    rows = []
    for t in c.REQ_TYPE_ORDER:
        rs = by_type[t]
        rows.append([t, len(rs), sum(1 for r in rs if c.scope_of(r.type, r.phase) == c.SCOPE_IN),
                     sum(1 for r in rs if c.scope_of(r.type, r.phase) == c.SCOPE_DEFERRED),
                     sum(1 for r in rs if r.tests), sum(len(r.tests) for r in rs),
                     sum(1 for r in rs if r.id in req_refs or any(x in tc_refs for x in r.tests)), 0])
    C += ["## By requirement type", "", c.md_table(["Type", "Requirements", "In scope", "Deferred", "With TCs", "TC links",
                                                    "Automated refs (grep)", "Accepted"], rows), ""]

    # by WP
    groups = w.group_by_code()
    rows = []
    for wp in w.WORK_PACKAGES:
        prim = [r for r in reqs if pwp[r.id].id == wp.id]
        tcs = sorted({t for r in prim for t in r.tests})
        types = Counter(r.type for r in prim)
        auto = sum(1 for r in prim if r.id in req_refs or any(t in tc_refs for t in r.tests))
        rows.append([wp.id, groups[wp.group].name, wp.title, len(prim), ", ".join(f"{k} {v}" for k, v in types.items()) or "-",
                     len(wp.supports), len(tcs), auto, wp.status])
    C += ["## By work package", "", c.md_table(["WP", "Group", "Title", "Primary reqs", "Types", "Supporting reqs",
                                                "Distinct TCs", "Automated refs (grep)", "Status"], rows), ""]

    # by module
    mod = defaultdict(list)
    for r in reqs:
        wp = pwp[r.id]
        keys = [f"api:{m}" for m in wp.api_modules] + [f"web:{f}" for f in wp.web_features] or ["(process / documentation)"]
        for k in keys:
            mod[k].append(r.id)
    rows = [[k, len(v), ", ".join(v)] for k, v in sorted(mod.items())]
    C += ["## By product module", "", "A requirement appears under every module of its primary work package.", "",
          c.md_table(["Module", "Requirements", "IDs"], rows), ""]

    # compact matrix
    rows = []
    for r in reqs:
        p = pointers[r.id]
        rows.append([r.id, r.type, r.phase, c.scope_of(r.type, r.phase), p.doc if p else "-", pwp[r.id].id,
                     ", ".join(swp.get(r.id, [])) or "-", len(r.tests),
                     "yes" if (r.id in req_refs or any(t in tc_refs for t in r.tests)) else "no", "pending"])
    C += ["## Requirement matrix", "", c.md_table(["ID", "Type", "Phase", "Scope", "Defined in", "Primary WP", "Supporting WPs",
                                                   "TCs", "Automated ref", "Acceptance"], rows), ""]
    c.write_file(COVERAGE, "\n".join(C))
    return {"requirements": len(reqs), "tests": len(tests), "test_files_scanned": n_files,
            "missing_source_pointer": len(missing_ptr), "requirements_with_auto_refs":
                sum(1 for r in reqs if r.id in req_refs or any(t in tc_refs for t in r.tests))}


if __name__ == "__main__":
    print(build())
