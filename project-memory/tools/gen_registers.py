"""Fill the generated blocks of the hand-written registers from the DOC-030 workbook and REG-002.

Blocks:
  DOCUMENT_CONFLICT_REGISTER.md      <!-- GENERATED:cnf -->   CNF-01..CNF-30 (DOC-030 'Conflicts')
  MISSING_INFORMATION_REGISTER.md    <!-- GENERATED:oq -->    OQ-001..OQ-055 + implementation handling (OQ_HANDLING below)
  ASSUMPTIONS_AND_BLOCKERS.md        <!-- GENERATED:asm -->   ASM-* ; <!-- GENERATED:dep --> DEP-* ; <!-- GENERATED:risk --> RISK-*
  PRODUCT_KNOWLEDGE_BASE.md          <!-- GENERATED:nfr -->   NFR-001..NFR-109 targets ; <!-- GENERATED:dec --> DEC-*
"""
from __future__ import annotations

import os
from collections import Counter

import common as c

# Implementation handling of each open question (OQ text and status come from DOC-030; this column is ours).
# Impact: Blocks = a deliverable cannot be completed until answered; Parameterises = built now as a configurable
# default (IMP-019) that BKL's answer changes without code; Process = no product-code impact (tracked by the named WP).
OQ_HANDLING = {
    "OQ-001": ("Blocks + Parameterises", "Per-center validation pattern and length bounds are configuration (FR-003, default accepts any printable value 1-64 chars until BKL answers); opaque card codes >= 64 bits available (FR-068). Scanner purchase and bench test blocked (WP-HI1).", "WP-HI1, WP-C6, WP-D1"),
    "OQ-002": ("Blocks", "Credential values stored only as keyed hash + encrypted value (IMP-016); real worksheet codes are not used in any environment until BKL answers. Opaque-card fallback built (FR-068).", "WP-C6, WP-A1"),
    "OQ-003": ("Parameterises", "Pairing by student, not by identifier (BR-ATT-009); several Active codes per student (FR-067); revoke/replace flow for lost codes (FR-066).", "WP-F2, WP-C6"),
    "OQ-004": ("Parameterises", "Station durable queue sized for >= 7 days with 80% warning (DOC-016/DOC-018 provisional); maximum offline duration is a setting, not a constant (FR-096).", "WP-D2"),
    "OQ-005": ("Parameterises", "Capacity tests use the DOC-039 workload model H-1..H-6 (30 scans/s, 630 dashboards); hosting sizing is configuration in infra.", "WP-G3, WP-I2"),
    "OQ-006": ("Parameterises", "Debounce ~2 s, arrival guard 5 min, departure guard 2 min, max stay example 3 h, day close local midnight Asia/Dhaka: all per-center settings (DEC-005, QA-001 s.5.3).", "WP-F2, WP-F1"),
    "OQ-007": ("Parameterises", "Keyboard-wedge 'last scan received' + daily test card is the baseline; Web Serial 'connected' mode optional (IMP-020); no local agent (HW-018 P3).", "WP-D3"),
    "OQ-008": ("Process", "No code impact; support tier in DOC-025.", "WP-A1"),
    "OQ-009": ("Blocks", "Pilot plan and pilot reconciliation dates cannot be fixed; software is center-agnostic.", "WP-A1, WP-G7"),
    "OQ-010": ("Blocks", "Production data and hosting region blocked; consent gate built OFF by default (FR-114); data minimisation enforced (DATA-003).", "WP-H3, WP-I2"),
    "OQ-011": ("Parameterises", "Attendance per visit, not per program (BR-ATT-033); enrollment kept so a per-program report can be added without schema change.", "WP-C2, WP-C14"),
    "OQ-012": ("Parameterises", "Seven provisional roles (FR-072); role-permission matrix is data in packages/contracts/src/permissions.ts; 'Center Lead manages own staff' is a switch (default off).", "WP-F1, WP-H2"),
    "OQ-013": ("Parameterises", "Statuses Active / Inactive (reason) / Withdrawn + system Merged (FR-059); only Active can scan.", "WP-C5"),
    "OQ-014": ("Parameterises", "Monthly summary columns per FR-088 (attended days, sessions, total time, unresolved, provisional flag, revision); manual period lock (BR-ATT-027).", "WP-C14, WP-C11"),
    "OQ-015": ("Parameterises", "Authority matrix by role and record age (BR-ATT-026, DEC-021) stored as configuration; single-staff self-approval flagged.", "WP-C10"),
    "OQ-016": ("Parameterises", "Retention periods per data type are configuration (DATA-019): placeholders attendance 3 y online, audit >= 5 y, rejected scans 90 d; purge jobs disabled in production until BKL sets values.", "WP-C15"),
    "OQ-017": ("Parameterises", "Operating hours per center are settings used by silence alerts and maintenance windows.", "WP-F1, WP-C8"),
    "OQ-018": ("Parameterises", "Multi-visit policy per center P1-P4, default P2 several sessions (BR-ATT-011); P3 gap configurable.", "WP-F2"),
    "OQ-019": ("Parameterises", "Other-center scans rejected by default (BR-ATT-004); manual guest session behind a switch; effective-dated assignments (FR-060).", "WP-C5, WP-C10"),
    "OQ-020": ("Parameterises", "Attended day = >= 1 non-voided session with an arrival (BR-ATT-036) as a configurable rule; Incomplete sessions listed as unresolved.", "WP-F2, WP-C14"),
    "OQ-021": ("Parameterises", "Confirmation mode per center: generic / personal symbol / short display name (FR-034); default short display name about 3 s (BR-ATT-035), switchable after usability round 1.", "WP-D1"),
    "OQ-022": ("Parameterises", "Bangla and English complete; per-center default and per-user choice (FR-106); exports ISO 8601 with Latin digits; on-screen digit style per DOC-052 s.8.", "WP-A2"),
    "OQ-023": ("Blocks", "Supported-configuration matrix (NFR-087) cannot be finalised; development targets Chrome/Edge current on Windows 10/11 per DOC-012.", "WP-HI2, WP-G8"),
    "OQ-024": ("Parameterises", "Offline tolerance and UPS assumptions; station behaviour does not depend on the answer.", "WP-D2, WP-HI2"),
    "OQ-025": ("Process", "Procurement; no code impact.", "WP-A1"),
    "OQ-026": ("Parameterises", "Import template per DOC-046 s.4 with dry run; IMS export mapping deferred until a sample exists.", "WP-C7"),
    "OQ-027": ("Parameterises", "Hybrid ownership switch: center staff add students, optional HQ approval (default off).", "WP-C5"),
    "OQ-028": ("Parameterises", "Minimum fields only (DATA-003); optional BKL number held in external_identifier (DATA-014), format unvalidated until known.", "WP-C5, WP-B2"),
    "OQ-029": ("Blocks", "Production go-live blocked; consent reference field and gate built (FR-114).", "WP-H3"),
    "OQ-030": ("Blocks", "Legal classification needs counsel; present list access limited to center roles (center isolation).", "WP-H3"),
    "OQ-031": ("Blocks", "Hosting region undecided (IMP-018, DEC-009): infrastructure is region-agnostic; no production environment is created.", "WP-I2"),
    "OQ-032": ("Process", "Cloud account ownership; no code impact.", "WP-I2"),
    "OQ-033": ("Parameterises", "RPO 15 min / RTO 4 h are drill targets, not commitments (NFR-033/034); backup retention 35/12/12 configurable.", "WP-H4"),
    "OQ-034": ("Process", "Key custody procedure in DOC-045; no code impact.", "WP-H4"),
    "OQ-035": ("Process", "Support model; no code impact.", "WP-A1"),
    "OQ-036": ("Process (P2)", "IMS integration deferred; dormant boundary only (API-013, FR-110..112).", "WP-B2"),
    "OQ-037": ("Parameterises", "HQ aggregate view is P2 (FR-091) and not built; HQ Viewer role exists only if BKL approves (feature flag).", "WP-C13"),
    "OQ-038": ("Process", "Commercial; no code impact.", "WP-A1"),
    "OQ-039": ("Process", "Card printing workflow; opaque code generation built (FR-068).", "WP-C6"),
    "OQ-040": ("Process", "Departure is not a safe-handover record; UI wording must not imply pickup confirmation.", "WP-A2"),
    "OQ-041": ("Process (P3)", "Parent notifications out of scope.", "WP-A1"),
    "OQ-042": ("Blocks (usability)", "Child usability rounds need the age range; HW-007 placement guidance used meanwhile.", "WP-G6, WP-HI2"),
    "OQ-043": ("Blocks (gates)", "Gate sign-off names unknown; templates in DOC-049.", "WP-A1, WP-G7"),
    "OQ-044": ("Blocks (pilot exit)", "Pilot thresholds set after week-1 baseline.", "WP-G7"),
    "OQ-045": ("Process", "Parallel paper run and fallback; paper back-entry built (FR-105).", "WP-G7, WP-C11"),
    "OQ-046": ("Process", "Rollout funding; no code impact.", "WP-A1"),
    "OQ-047": ("Process", "Training plan; Bangla-first UI already planned.", "WP-J2"),
    "OQ-048": ("Process", "Historical migration not in scope unless contracted.", "WP-C7"),
    "OQ-049": ("Process", "Incident contacts for DOC-054.", "WP-H5"),
    "OQ-050": ("Process", "Approval turnaround; timeline risk only.", "WP-A1"),
    "OQ-051": ("Process", "Procurement and VAT; no code impact.", "WP-A1"),
    "OQ-052": ("Process (P2)", "Phase 2 discovery.", "WP-B2"),
    "OQ-053": ("Process (P2)", "HQ reports after pilot.", "WP-C13"),
    "OQ-054": ("Parameterises", "Maintenance window setting (OPS-005 proposal: outside center hours, 48 h notice).", "WP-I4"),
    "OQ-055": ("Process", "Package and budget choice; no code impact.", "WP-A1"),
}

DOC030_SRC = "DOC-030 workbook (`docs/source/v2/csv/BKL-DOC-030_...__{}.csv`)"


def table(items, cols):
    return c.md_table(cols, [[c.strip_citations(i.get(k, "")) for k in cols] for i in items])


def build() -> dict:
    oqs = c.load_doc030_items("Open questions")
    missing = [o["ID"] for o in oqs if o["ID"] not in OQ_HANDLING]
    if missing:
        raise SystemExit(f"OQ_HANDLING lacks entries for {missing}")
    rows = []
    for o in oqs:
        impact, default, wps = OQ_HANDLING[o["ID"]]
        rows.append([o["ID"], o["Priority"], o["Owner"], c.strip_citations(o["Description"]), c.strip_citations(o["Dependency"]),
                     o["Due point"], o["Status"], impact, default, wps])
    oq_block = (f"Source: {DOC030_SRC.format('Open questions')}. {len(oqs)} open questions; all status 'Open' "
                f"(no BKL answers recorded as of 2026-12-03). Impact counts: "
                + ", ".join(f"{k} {v}" for k, v in sorted(Counter(OQ_HANDLING[o['ID']][0] for o in oqs).items())) + ".\n\n"
                + c.md_table(["OQ", "Priority", "Owner", "Question", "Drives", "Due", "Status", "Impact on build",
                              "Implemented meanwhile (configurable default)", "WPs"], rows))
    c.replace_generated_block(os.path.join(c.PM_DIR, "MISSING_INFORMATION_REGISTER.md"), "oq", oq_block)

    # embedded figures that the mechanical conversion did not extract
    import re as _re
    img_rows, img_total = [], 0
    for key, path in c.list_v2_word_docs():
        with open(path, encoding="utf-8") as fh:
            lines = fh.read().split("\n")
        hits = [i for i, l in enumerate(lines, start=1) if _re.search(r"<img\s", l)]
        if hits:
            caps = []
            for i in hits:
                cap = next((lines[j].strip("* ") for j in range(i, min(i + 4, len(lines))) if lines[j].startswith("*Figure")), "")
                caps.append(f"L{i}" + (f" {c.strip_citations(cap)}" if cap else ""))
            img_rows.append([key, len(hits), f"`{c.rel(path)}`", "<br>".join(caps)])
            img_total += len(hits)
    c.replace_generated_block(os.path.join(c.PM_DIR, "MISSING_INFORMATION_REGISTER.md"), "img",
                              f"{img_total} embedded figures in {len(img_rows)} converted v2 documents are referenced as "
                              "`<img src=\"media/...\">` but the image files were not extracted. Each figure has a caption and, "
                              "for wireframes, a text specification table that is authoritative.\n\n" +
                              c.md_table(["Document", "Figures", "File", "Lines and captions"], img_rows))

    cnf = c.load_doc030_conflicts()
    cnf_block = (f"Source: {DOC030_SRC.format('Conflicts')}. {len(cnf)} conflicts between research tracks, each with the "
                 "resolution adopted by the v2 package. The resolution column is binding for engineering unless BKL decides otherwise.\n\n"
                 + table(cnf, ["ID", "Topic", "Tracks involved", "Resolution", "Basis", "Residual note", "BKL / counsel confirmation"]))
    c.replace_generated_block(os.path.join(c.PM_DIR, "DOCUMENT_CONFLICT_REGISTER.md"), "cnf", cnf_block)

    asb = os.path.join(c.PM_DIR, "ASSUMPTIONS_AND_BLOCKERS.md")
    asm = c.load_doc030_items("Assumptions")
    c.replace_generated_block(asb, "asm", f"Source: {DOC030_SRC.format('Assumptions')}. {len(asm)} assumptions.\n\n" +
                              table(asm, ["ID", "Description", "Impact", "Priority", "Owner", "Mitigation / validation", "Due point",
                                          "Status", "Affected documents"]))
    dep = c.load_doc030_items("Dependencies")
    c.replace_generated_block(asb, "dep", f"Source: {DOC030_SRC.format('Dependencies')}. {len(dep)} dependencies.\n\n" +
                              table(dep, ["ID", "Description", "Owner", "Dependency", "Due point", "Status", "Affected documents"]))
    risks = c.load_doc030_items("Risks")
    top = [r for r in risks if r["Priority"] in ("Critical", "High")]
    c.replace_generated_block(asb, "risk", f"Source: {DOC030_SRC.format('Risks')}. {len(risks)} risks; the {len(top)} rated "
                              "Critical or High are listed.\n\n" +
                              table(top, ["ID", "Description", "Probability", "Impact", "Priority", "Owner", "Mitigation / validation",
                                          "Dependency", "Status"]))

    kb = os.path.join(c.PM_DIR, "PRODUCT_KNOWLEDGE_BASE.md")
    nfr = [r for r in c.load_requirements() if r.type == "NFR"]
    c.replace_generated_block(kb, "nfr", f"Source: REG-002 Requirements (NFR rows; definitions in DOC-018). {len(nfr)} targets.\n\n" +
                              c.md_table(["ID", "Title", "Target and validation", "Phase", "Basis"],
                                         [[r.id, r.title, c.strip_citations(r.text), r.phase, r.basis] for r in nfr]))
    dec = c.load_doc030_items("Decisions")
    c.replace_generated_block(kb, "dec", f"Source: {DOC030_SRC.format('Decisions')}. {len(dec)} decisions; adopted as written "
                              "for engineering (ARCHITECTURE_DECISIONS.md), still awaiting BKL approval where marked.\n\n" +
                              table(dec, ["ID", "Description", "Mitigation / validation", "Dependency", "Status"]))
    return {"figures_not_extracted": img_total, "open_questions": len(oqs), "conflicts": len(cnf), "assumptions": len(asm), "dependencies": len(dep),
            "risks": len(risks), "decisions": len(dec), "nfr": len(nfr)}


if __name__ == "__main__":
    print(build())
