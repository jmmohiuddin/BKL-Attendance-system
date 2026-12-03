"""Generate WORK_ASSIGNMENTS.md and AGENT_REGISTRY.md from work_packages.py."""
from __future__ import annotations

import os
import re
from collections import OrderedDict
from typing import Dict, List

import common as c
import trace_data as td
import work_packages as w

WA = os.path.join(c.PM_DIR, "WORK_ASSIGNMENTS.md")
AR = os.path.join(c.PM_DIR, "AGENT_REGISTRY.md")


def doc_names() -> Dict[str, str]:
    names: Dict[str, str] = {}
    for k, v in c.load_doc000_register().items():
        names[k.replace("BKL-", "")] = v["Document name"]
    names.update({
        "QA-001": "Cross-Document Consistency Audit Report", "QA-002": "Project Readiness and Professional Review Report",
        "REG-001": "Research Coverage Matrix", "REG-002": "Master Requirements Traceability Matrix",
        "BRIEF": "Client documents brief (BKL requirements and precedence rules)", "MEETING": "BKL meeting pack (internal)",
    })
    for n in sorted(os.listdir(c.RESEARCH_DIR)):
        m = re.match(r"^(\d{2})\s*-\s*(.*?)(?: - BKL Student Attendance System)?\.(md|txt)$", n) or re.match(r"^(\d{2})-(.*)\.(md|txt)$", n)
        if m:
            names[f"T{m.group(1)}"] = f"Research Track {int(m.group(1))}: {m.group(2).replace('-', ' ')}"
    return names


def doc_path(key: str) -> str:
    if key == "BRIEF":
        return c.rel(os.path.join(c.BRIEF_DIR, "00 - Documents brief (ChatGPT master prompt) - BKL Student Attendance System.md"))
    if key == "MEETING":
        return c.rel(os.path.join(c.BRIEF_DIR, "BKL Meeting Pack - Student Attendance System Script, Questions and Cheat Sheet.txt"))
    if key.startswith("T"):
        for n in sorted(os.listdir(c.RESEARCH_DIR)):
            if n.startswith(key[1:]):
                return c.rel(os.path.join(c.RESEARCH_DIR, n))
    if key == "REG-002":
        return "docs/source/v2/csv/BKL-REG-002_Master-Requirements-Traceability-Matrix__Requirements.csv"
    if key == "REG-001":
        return "docs/source/v2/BKL-REG-001_Research-Coverage-Matrix-25-Tracks-x-54-Documents.xlsx.md"
    return c.rel(c.v2_doc_path(key))


def build() -> dict:
    reqs = {r.id: r for r in c.load_requirements()}
    problems = td.validate_assignment(list(reqs.values()))
    if problems:
        raise SystemExit("Work-package assignment invalid:\n  " + "\n  ".join(problems))
    names = doc_names()
    groups = w.group_by_code()
    wps = w.WORK_PACKAGES
    for wp in wps:
        for d in wp.reading:
            if d not in names:
                raise SystemExit(f"{wp.id}: reading-list key {d} unknown")

    # ------------------------------------------------------------------ WORK_ASSIGNMENTS
    L = [c.GENERATED_BANNER.format(gen="tools/gen_work_assignments.py (data: tools/work_packages.py)"), "",
         "# Work Assignments", "",
         "Work packages (WPs) for the BKL Student Attendance System build, grouped A-J. Every one of the "
         f"{len(reqs)} REG-002 requirements has exactly one **primary** WP (owner of implementation and evidence); "
         "*supporting* WPs contribute (UI for an API feature, tests, docs). Requirement scope (In scope / Deferred) is in "
         "MASTER_REQUIREMENTS.md. Edit assignments only in `project-memory/tools/work_packages.py`, then run "
         "`python3 project-memory/tools/build_all.py`.", "",
         "Rules for every WP (from INTEGRATION_CONTRACTS.md and ARCHITECTURE_DECISIONS.md):", "",
         "1. Stay inside the owned files/modules; add new numbered migrations only; never edit applied migrations or package manifests.",
         "2. Name tests with TC and requirement IDs (e.g. `it('TC-ARR-001 FR-018 ...')`) so traceability finds them.",
         "3. 'Proposed - awaiting BKL approval' values are configuration with the documented default, never constants (IMP-019).",
         "4. Do not invent requirements, Bangla strings, BKL answers or test results; record gaps in MISSING_INFORMATION_REGISTER.md via the handoff.",
         "5. Handoff lists requirement IDs implemented, files, exact test commands with pass/fail counts, deviations and blockers.", "",
         "## Summary", ""]
    rows = []
    for wp in wps:
        tcs = sorted({t for rid in wp.primary for t in reqs[rid].tests})
        rows.append([wp.id, wp.group, wp.title, wp.owner_role, wp.wave, wp.status, len(wp.primary), len(tcs),
                     ", ".join(wp.depends_on) or "-"])
    L += [c.md_table(["WP", "Group", "Title", "Owner role", "Wave", "Status", "Primary reqs", "TCs", "Depends on"], rows), ""]
    L += ["Waves: 0 = foundation (running now); 1 = core capture path and registers; 2 = staff operations; 3 = reporting, "
          "hardening and quality; 4 = pilot readiness. A WP may start when its dependencies have delivered their contracts "
          "(not necessarily finished).", ""]

    for g in w.GROUPS:
        gwps = [x for x in wps if x.group == g.code]
        L += [f"## Group {g.code} - {g.name}", "", f"Lead: **{g.lead_id}** ({g.lead_role}). {g.mandate}", ""]
        for wp in gwps:
            tcs = sorted({t for rid in wp.primary for t in reqs[rid].tests})
            sup_tcs = sorted({t for rid in wp.supports for t in reqs[rid].tests} - set(tcs))
            deferred = [rid for rid in wp.primary if c.scope_of(reqs[rid].type, reqs[rid].phase) == c.SCOPE_DEFERRED]
            L += [f"### {wp.id} - {wp.title}", "",
                  c.md_table(["Field", "Value"], [
                      ["Owner role", wp.owner_role], ["Group lead", f"{g.lead_id} ({g.lead_role})"], ["Wave / status", f"{wp.wave} / {wp.status}"],
                      ["Primary requirements", ", ".join(wp.primary) or "- (coordination package)"],
                      ["Deferred among them", ", ".join(deferred) or "-"],
                      ["Supporting requirements", ", ".join(wp.supports) or "-"],
                      ["Product modules", td.modules_of(wp)],
                      ["Owned files / modules", "<br>".join(f"`{p}`" for p in wp.owned_paths) or "-"],
                      ["Depends on", ", ".join(wp.depends_on) or "-"],
                      ["Test cases (primary)", ", ".join(tcs) or "-"],
                      ["Test cases (supporting)", ", ".join(sup_tcs) or "-"],
                      ["Acceptance criteria", "<br>".join(f"{i}. {a}" for i, a in enumerate(wp.acceptance, 1))],
                      ["Notes", wp.notes or "-"],
                  ]), "", "Reading list:", ""]
            L += [f"- {d} - {names[d]} (`{doc_path(d)}`)" for d in wp.reading]
            L += ["- Always: " + ", ".join(f"`project-memory/{d}`" for d in w.DOC_CORE) + ", the WP's rows in "
                  "`project-memory/REQUIREMENTS_TRACEABILITY.md`", ""]
    c.write_file(WA, "\n".join(L))

    # ------------------------------------------------------------------ AGENT_REGISTRY
    A = [c.GENERATED_BANNER.format(gen="tools/gen_work_assignments.py (data: tools/work_packages.py)"), "",
         "# Agent Registry", "",
         "Engineering organisation for the build: ten groups (A-J), each with a lead role, and one agent per work package. "
         "Agent IDs are `AG-` + WP ID. Leads review their group's handoffs and resolve cross-WP contract questions; the "
         "orchestrator owns package manifests, commits and the integration branch.", "", "## Group leads", ""]
    A += [c.md_table(["Group", "Name", "Lead ID", "Lead role", "Mandate", "Work packages"],
                     [[g.code, g.name, g.lead_id, g.lead_role, g.mandate, ", ".join(x.id for x in wps if x.group == g.code)]
                      for g in w.GROUPS]), ""]
    A += ["## Agents", "", c.md_table(["Agent", "Work package", "Group", "Role", "Status", "Owned files / modules", "Reports to"],
                                      [[f"AG-{x.id}", f"{x.id} {x.title}", x.group, x.owner_role, x.status,
                                        "<br>".join(f"`{p}`" for p in x.owned_paths) or "-", groups[x.group].lead_id] for x in wps]), ""]
    # document-to-agent matrix
    keys: "OrderedDict[str, None]" = OrderedDict()
    for k in ["BRIEF", "MEETING"] + [f"DOC-{i:03d}" for i in range(0, 55)] + ["QA-001", "QA-002", "REG-001", "REG-002"] + \
             [f"T{i:02d}" for i in range(1, 26)]:
        keys[k] = None
    rows = []
    for k in keys:
        readers = [x for x in wps if k in x.reading]
        cells = []
        for g in w.GROUPS:
            ids = [x.id for x in readers if x.group == g.code]
            cells.append(", ".join(i.replace("WP-", "") for i in ids) if ids else "")
        rows.append([k, names.get(k, k)] + cells)
    A += ["## Document-to-agent matrix", "",
          "Which work packages must read which documents (cells list WP IDs without the `WP-` prefix). Every agent also reads "
          + ", ".join(w.DOC_CORE) + ". Documents with an empty row are reference-only (consult via the reference indexes).", "",
          c.md_table(["Document", "Name"] + [f"{g.code} {g.name}" for g in w.GROUPS], rows), ""]
    unread = [k for k in keys if not any(k in x.reading for x in wps)]
    A += [f"Documents not on any reading list ({len(unread)}): {', '.join(unread)}.", ""]
    c.write_file(AR, "\n".join(A))
    # ------------------------------------------------------------------ PROGRESS_TRACKER status block
    req_refs, tc_refs, _ = td.scan_test_files()
    rows = []
    for x in wps:
        auto = sum(1 for rid in x.primary if rid in req_refs or any(t in tc_refs for t in reqs[rid].tests))
        rows.append([x.id, groups[x.group].code, x.title, x.wave, x.status, len(x.primary), auto, 0, ", ".join(x.depends_on) or "-"])
    c.replace_generated_block(os.path.join(c.PM_DIR, "PROGRESS_TRACKER.md"), "wp-status",
                              "Columns: primary requirements; of those, how many are referenced by an automated test file (grep, "
                              "unverified); how many have accepted evidence.\n\n" +
                              c.md_table(["WP", "Group", "Title", "Wave", "Status", "Primary reqs", "Auto refs (grep)", "Accepted",
                                          "Depends on"], rows))
    return {"groups": len(w.GROUPS), "work_packages": len(wps), "agents": len(wps), "unread_docs": len(unread)}


if __name__ == "__main__":
    print(build())
