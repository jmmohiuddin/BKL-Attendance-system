"""Regenerate every generated register in project-memory/ and validate the invariants.

Usage:  python3 project-memory/tools/build_all.py           # regenerate and validate
        python3 project-memory/tools/build_all.py --check   # regenerate in place, then fail if git shows changes
                                                             # to generated files (use in CI to detect stale registers)

python3 stdlib only. Exit code 0 = all generators ran and all invariants hold.
"""
from __future__ import annotations

import os
import re
import subprocess
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import common as c  # noqa: E402
import gen_document_register  # noqa: E402
import gen_master_requirements  # noqa: E402
import gen_reference_indexes  # noqa: E402
import gen_registers  # noqa: E402
import gen_traceability  # noqa: E402
import gen_work_assignments  # noqa: E402
import trace_data  # noqa: E402

GENERATED_FILES = [
    "MASTER_REQUIREMENTS.md", "REQUIREMENTS_TRACEABILITY.md", "REQUIREMENT_COVERAGE_MATRIX.md",
    "DRIVE_DOCUMENT_REGISTER.md", "DOCUMENT_INDEX.md", "DESIGN_AND_UX_REFERENCE_INDEX.md",
    "TECHNICAL_REFERENCE_INDEX.md", "TESTING_DOCUMENT_INDEX.md", "WORK_ASSIGNMENTS.md", "AGENT_REGISTRY.md",
]
FILES_WITH_BLOCKS = {
    "DOCUMENT_CONFLICT_REGISTER.md": ["cnf"], "MISSING_INFORMATION_REGISTER.md": ["oq", "img"],
    "ASSUMPTIONS_AND_BLOCKERS.md": ["asm", "dep", "risk"], "PRODUCT_KNOWLEDGE_BASE.md": ["nfr", "dec"],
    "PROGRESS_TRACKER.md": ["wp-status"],
}
HAND_WRITTEN = ["PROJECT_CONTEXT.md", "ENGINEERING_HANDOFF.md"] + list(FILES_WITH_BLOCKS)


def fail(msg: str) -> None:
    print(f"FAIL: {msg}")
    sys.exit(1)


def main() -> None:
    for name in HAND_WRITTEN:
        if not os.path.exists(os.path.join(c.PM_DIR, name)):
            fail(f"hand-written file missing: {name}")

    results = {
        "master_requirements": gen_master_requirements.build(),
        "traceability": gen_traceability.build(),
        "document_register": gen_document_register.build(),
        "reference_indexes": gen_reference_indexes.build(),
        "registers": gen_registers.build(),
        "work_assignments": gen_work_assignments.build(),
    }

    # ---------------------------------------------------------------- invariants
    reqs = c.load_requirements()
    if len(reqs) != 454:
        fail(f"expected 454 REG-002 requirements, found {len(reqs)}")
    problems = trace_data.validate_assignment(reqs)
    if problems:
        fail("work-package assignment: " + "; ".join(problems[:10]))
    files = [i for i in c.load_drive_index() if i.package != "folder"]
    if results["document_register"]["drive_files_registered"] != len(files):
        fail("Drive register count differs from DRIVE_SOURCE_INDEX.md")
    if results["traceability"]["missing_source_pointer"]:
        fail("some requirements have no source pointer")
    with open(os.path.join(c.PM_DIR, "MASTER_REQUIREMENTS.md"), encoding="utf-8") as fh:
        master = fh.read()
    if "UNASSIGNED" in master:
        fail("MASTER_REQUIREMENTS.md contains UNASSIGNED rows")
    rows = re.findall(r"^\| ((?:BIZ|FR|BR-ATT|NFR|UX|DATA|API|HW|SEC|OPS|TEST)-\d{3}) \|", master, flags=re.M)
    if len(set(rows)) != 454:
        fail(f"MASTER_REQUIREMENTS.md lists {len(set(rows))} distinct requirement rows, expected 454")
    for name in GENERATED_FILES:
        with open(os.path.join(c.PM_DIR, name), encoding="utf-8") as fh:
            if not fh.readline().startswith("<!-- GENERATED FILE"):
                fail(f"{name} lacks the generated banner")
    for name, blocks in FILES_WITH_BLOCKS.items():
        with open(os.path.join(c.PM_DIR, name), encoding="utf-8") as fh:
            text = fh.read()
        for b in blocks:
            body = text.split(f"<!-- BEGIN GENERATED:{b} -->", 1)[1].split(f"<!-- END GENERATED:{b} -->", 1)[0]
            if body.count("\n|") < 3:
                fail(f"{name} block {b} is empty")

    for k, v in results.items():
        print(f"{k}: {v}")
    print("OK: all generators ran and invariants hold")

    if "--check" in sys.argv:
        targets = [os.path.join("project-memory", n) for n in GENERATED_FILES + list(FILES_WITH_BLOCKS)]
        proc = subprocess.run(["git", "status", "--porcelain", "--"] + targets, cwd=c.REPO_ROOT,
                              capture_output=True, text=True, check=False)
        changed = [ln for ln in proc.stdout.splitlines() if ln.startswith((" M", "M "))]
        if changed:
            fail("generated registers were stale (regenerated now):\n  " + "\n  ".join(changed))
        print("OK: generated registers are up to date with the committed versions")


if __name__ == "__main__":
    main()
