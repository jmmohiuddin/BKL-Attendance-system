"""Generate project-memory/MASTER_REQUIREMENTS.md from the REG-002 Requirements sheet (all 454 rows)."""
from __future__ import annotations

import os
from collections import Counter, defaultdict

import common as c
import work_packages as w

OUT = os.path.join(c.PM_DIR, "MASTER_REQUIREMENTS.md")

TYPE_NAMES = {
    "BIZ": "Business objectives (BIZ)",
    "FR": "Functional requirements (FR)",
    "BR-ATT": "Attendance business rules (BR-ATT)",
    "NFR": "Non-functional requirements (NFR)",
    "UX": "User-experience requirements (UX)",
    "DATA": "Data requirements (DATA)",
    "API": "API requirements (API)",
    "HW": "Hardware and scanner requirements (HW)",
    "SEC": "Security, privacy and child-protection requirements (SEC)",
    "OPS": "Operations requirements (OPS)",
    "TEST": "Test and validation requirements (TEST)",
}

TYPE_AUTHORITY = {
    "BIZ": "DOC-002 (Product Charter)", "FR": "DOC-003 (PRD) and DOC-004 (SRS)", "BR-ATT": "DOC-005 (Business Rules; Track 9 authority)",
    "NFR": "DOC-018 (NFR Specification)", "UX": "DOC-007 (PDD), DOC-010 (Design System), DOC-052 (Bangla content)",
    "DATA": "DOC-013 (Database Design) and DOC-014 (Data Dictionary)", "API": "DOC-015 (API Specification; Track 18 authority, CNF-17)",
    "HW": "DOC-016 (Scanner and Hardware Spec) and DOC-012 (TRD)", "SEC": "DOC-017 (Security, Privacy and Child Protection)",
    "OPS": "DOC-022/DOC-024 (Deployment, DevOps and Operations)", "TEST": "DOC-020 (QA Strategy) and DOC-021 (Test Catalogue/RTM)",
}


def primary_wp_map():
    out = {}
    for wp in w.WORK_PACKAGES:
        for rid in wp.primary:
            out[rid] = wp.id
    return out


def build() -> dict:
    reqs = c.load_requirements()
    pwp = primary_wp_map()
    by_type = defaultdict(list)
    for r in reqs:
        by_type[r.type].append(r)

    lines = [c.GENERATED_BANNER.format(gen="tools/gen_master_requirements.py"), "",
             "# Master Requirements Register", "",
             "Source: `docs/source/v2/csv/BKL-REG-002_Master-Requirements-Traceability-Matrix__Requirements.csv` "
             "(BKL-REG-002 v1.0, 1 Dec 2026, *Issued for BKL review - not yet approved by BKL*). "
             "Requirement text is reproduced verbatim with the inline `[Source: Track ...]` citations removed; the research "
             "citations remain in the CSV. Nothing here is invented: an ID that is not in REG-002 is not a requirement.", "",
             "Scope classification (IMP-019, DOC-031 s.3/s.5): **In scope (P1/P1P)** = phase P1 (pilot release) or P1P "
             "(production release, before national rollout); **Deferred (P2/P3)** = not built in this delivery (design hooks only "
             "where a requirement says so); **Business-level (BIZ)** = objectives accepted through UAT/pilot evidence, phase '-'.", "",
             "Basis values: *BKL-confirmed* (stated in the BKL brief), *Baseline (BKL requirement X)*, *Research-recommended*, "
             "*Proposed - awaiting BKL approval* (implemented as configurable defaults, IMP-019), *Nimikh internal standard*, "
             "*Nimikh technical rule*. Test status in REG-002 is 'Not run' for every row; execution evidence is tracked in "
             "REQUIREMENTS_TRACEABILITY.md.", ""]

    # summary
    lines += ["## Summary", ""]
    rows = []
    tot = Counter()
    for t in c.REQ_TYPE_ORDER:
        rs = by_type.get(t, [])
        sc = Counter(c.scope_of(r.type, r.phase) for r in rs)
        ph = Counter(r.phase for r in rs)
        tot.update(sc)
        rows.append([t, len(rs), sc[c.SCOPE_IN], sc[c.SCOPE_DEFERRED], sc[c.SCOPE_BIZ],
                     ", ".join(f"{k} {v}" for k, v in sorted(ph.items())), TYPE_AUTHORITY[t]])
    rows.append(["**Total**", f"**{len(reqs)}**", f"**{tot[c.SCOPE_IN]}**", f"**{tot[c.SCOPE_DEFERRED]}**", f"**{tot[c.SCOPE_BIZ]}**", "", ""])
    lines += [c.md_table(["Type", "Count", "In scope (P1/P1P)", "Deferred (P2/P3)", "Business-level", "Phases", "Authoritative document"], rows), ""]

    deferred = [r for r in reqs if c.scope_of(r.type, r.phase) == c.SCOPE_DEFERRED]
    lines += ["### Deferred requirements (not built in this delivery)", "",
              c.md_table(["ID", "Phase", "Title", "Primary WP"], [[r.id, r.phase, r.title, pwp.get(r.id, "")] for r in deferred]), ""]
    p1p = [r for r in reqs if r.phase == "P1P"]
    lines += ["### Production-release requirements (P1P: required before national rollout, not for pilot start)", "",
              ", ".join(r.id for r in p1p), ""]
    proposed = [r for r in reqs if r.basis.lower().startswith("proposed")]
    lines += [f"### Requirements whose values await BKL approval ({len(proposed)})", "",
              "Implemented as configurable defaults; see MISSING_INFORMATION_REGISTER.md for the linked open questions.", "",
              ", ".join(r.id for r in proposed), ""]

    for t in c.REQ_TYPE_ORDER:
        rs = by_type.get(t, [])
        lines += [f"## {TYPE_NAMES[t]} - {len(rs)}", ""]
        rows = []
        for r in rs:
            rows.append([r.id, r.title, c.strip_citations(r.text), r.phase, r.priority, c.scope_of(r.type, r.phase), r.basis,
                         ", ".join(r.tests) or "-", pwp.get(r.id, "UNASSIGNED")])
        lines += [c.md_table(["ID", "Title", "Requirement", "Phase", "Priority", "Scope", "Basis", "Test cases", "Primary WP"], rows), ""]

    c.write_file(OUT, "\n".join(lines))
    return {"requirements": len(reqs), "in_scope": tot[c.SCOPE_IN], "deferred": tot[c.SCOPE_DEFERRED], "biz": tot[c.SCOPE_BIZ]}


if __name__ == "__main__":
    print(build())
