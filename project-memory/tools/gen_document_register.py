"""Generate DRIVE_DOCUMENT_REGISTER.md (one row per Drive file, stable GDRIVE-DOC-NNN IDs) and
DOCUMENT_INDEX.md (one row per logical document, with the authority hierarchy).

GDRIVE-DOC IDs are assigned to the non-folder items of DRIVE_SOURCE_INDEX.md in that file's order, so they are
stable as long as DRIVE_SOURCE_INDEX.md is not re-sorted. New Drive files must be appended there (new numbers).
"""
from __future__ import annotations

import os
import re
from collections import Counter, OrderedDict
from typing import Dict, List, Optional

import common as c
import work_packages as w

REGISTER = os.path.join(c.PM_DIR, "DRIVE_DOCUMENT_REGISTER.md")
INDEX = os.path.join(c.PM_DIR, "DOCUMENT_INDEX.md")

V2 = "v2 (authoritative set)"
V1 = "v1 (superseded by v2)"
RESEARCH = "research track (evidence)"
OTHER = "other"

# Development / testing relevance per logical document: (development, testing). H = read before building the
# owning modules; M = consult for specific topics; L = background / commercial / governance only.
RELEVANCE: Dict[str, tuple] = {
    "DOC-000": ("M - package register, document status and open-question dependencies", "L"),
    "DOC-001": ("L - client proposal (scope summary, commercial)", "L"),
    "DOC-002": ("M - BIZ objectives, scope boundaries, success measures", "M - BIZ acceptance measures"),
    "DOC-003": ("H - FR definitions, role matrix, scope", "H - acceptance criteria per FR"),
    "DOC-004": ("H - SRS: system behaviour, validation rules VR-01..VR-08, interfaces", "H - verifiable statements"),
    "DOC-005": ("H - attendance states, interpretation order, parameters (Track 9 authority)", "H - AC-01..AC-33 examples"),
    "DOC-006": ("H - user flows, service blueprint, fallback procedures", "M - E2E journeys"),
    "DOC-007": ("H - station and staff UX requirements (UX-*)", "M - usability criteria"),
    "DOC-008": ("H - navigation, screen inventory, role-based menus", "M"),
    "DOC-009": ("H - wireframes W01-W23, station states S0-S12", "M - UI/E2E expected screens"),
    "DOC-010": ("H - design tokens, feedback families, interaction timing", "M - accessibility/visual checks"),
    "DOC-011": ("H - system design, components, transaction flow", "M"),
    "DOC-012": ("H - technical requirements, stack criteria, environments", "M"),
    "DOC-013": ("H - tables, constraints, RLS, indexes", "H - integrity tests"),
    "DOC-014": ("H - field definitions, retention, governance", "M - data validation"),
    "DOC-015": ("H - API resources, errors, idempotency (Track 18 authority)", "H - contract tests"),
    "DOC-016": ("H - scanner modes, readiness, station hardware", "H - HIL tests"),
    "DOC-017": ("H - roles, permission matrix, controls, threat model", "H - SAC-01..SAC-09"),
    "DOC-018": ("H - NFR targets", "H - performance/reliability targets"),
    "DOC-019": ("H - reports, metrics M01-M17, Today dashboard", "H - report correctness"),
    "DOC-020": ("M - quality gates G1-G6, test levels", "H - QA strategy"),
    "DOC-021": ("M - test catalogue to name tests", "H - test cases and RTM"),
    "DOC-022": ("M - environments, deployment, infrastructure", "M"),
    "DOC-023": ("M - backup and DR design", "M - restore tests"),
    "DOC-024": ("M - monitoring, alerting, runbook", "M - synthetic checks"),
    "DOC-025": ("L - support model and SLA", "L"),
    "DOC-026": ("M - pilot gates RG1-RG4, fallback paper procedure", "M - pilot reconciliation"),
    "DOC-027": ("M - user-facing wording and procedures", "M - training/UAT"),
    "DOC-028": ("M - phases, milestones, gates", "M - gate evidence"),
    "DOC-029": ("L - internal cost model (Nimikh only)", "L"),
    "DOC-030": ("H - decisions DEC, open questions OQ, assumptions ASM, conflicts CNF", "M"),
    "DOC-031": ("M - scope control and change requests", "L"),
    "DOC-032": ("M - client decisions B1-B10 that parameterise rules", "M - blocked expected results"),
    "DOC-033": ("L - executive presentation", "L"),
    "DOC-034": ("L", "H - SQA plan"),
    "DOC-035": ("M - synthetic data rules", "H - test environments and data"),
    "DOC-036": ("L", "H - smoke and sanity checklists"),
    "DOC-037": ("L", "H - regression scope"),
    "DOC-038": ("L", "H - UAT scripts"),
    "DOC-039": ("M - workload model for capacity", "H - performance tests"),
    "DOC-040": ("M - security test expectations", "H - security tests"),
    "DOC-041": ("M - child usability constraints", "H - child usability protocol"),
    "DOC-042": ("M - accessibility targets", "H - accessibility tests"),
    "DOC-043": ("M - scanner configuration expectations", "H - bench test protocol"),
    "DOC-044": ("H - offline/power-loss behaviour", "H - resilience tests"),
    "DOC-045": ("M - restore procedure", "H - DR drill"),
    "DOC-046": ("H - import format and reconciliation", "H - import tests"),
    "DOC-047": ("L", "H - defect severity policy"),
    "DOC-048": ("L", "H - release readiness"),
    "DOC-049": ("L", "H - execution and sign-off templates"),
    "DOC-050": ("H - privacy controls, data minimisation", "M - privacy checks"),
    "DOC-051": ("M - dormant integration contract", "M - contract tests (future)"),
    "DOC-052": ("H - Bangla strings, formats, content rules", "H - localisation checks"),
    "DOC-053": ("L - findings empty until studies run", "M - usability findings template"),
    "DOC-054": ("M - incident detection hooks", "M - tabletop exercises"),
    "QA-001": ("H - contradictions fixed, open issues, provisional parameters", "M"),
    "QA-002": ("M - readiness verdict, client decisions B1-B10", "M"),
    "REG-001": ("L - research coverage", "L"),
    "REG-002": ("H - master requirements and links", "H - requirement-to-test trace"),
    "BRIEF": ("H - what BKL asked for (requirements A-I, seven-step process) and precedence rules", "M - BIZ acceptance"),
    "MEETING": ("M - questions to ask BKL (internal only)", "L"),
    "INDEX": ("L - Drive navigation", "L"),
}

RESEARCH_SUBJECT_AUTH = {
    "02": "child interaction (with T3, T13)", "03": "child interaction (with T2, T13)", "05": "scanner hardware (Bangladesh market)",
    "09": "attendance rules", "13": "child interaction (with T2, T3)", "15": "scanner integration (after T5)",
    "16": "architecture", "17": "database integrity", "18": "API", "19": "security", "23": "rollout", "24": "pricing",
    "25": "overrides Tracks 1-24 where they conflict",
}


def doc_key_of(title: str) -> Optional[str]:
    m = re.match(r"^BKL-((?:DOC|QA|REG)-\d{3})_", title)
    return m.group(1) if m else None


def track_of(title: str) -> Optional[str]:
    m = re.match(r"^(\d{2})\s*-|^(\d{2})-", title)
    return (m.group(1) or m.group(2)) if m else None


def header_meta(path: str) -> Dict[str, str]:
    meta: Dict[str, str] = {}
    with open(path, encoding="utf-8") as fh:
        for i, line in enumerate(fh):
            if i > 40:
                break
            m = re.match(r"^\|\s*(Version|Date|Status|Approval status|Document ID|Prepared by)\s*\|\s*(.*?)\s*\|\s*$", line)
            if m and m.group(1) not in meta:
                meta[m.group(1)] = m.group(2)
    return meta


def count_images(path: str) -> int:
    with open(path, encoding="utf-8") as fh:
        return len(re.findall(r"<img\s", fh.read()))


def sheets_of(path: str) -> List[str]:
    with open(path, encoding="utf-8") as fh:
        return re.findall(r"^## Sheet: (.*)$", fh.read(), flags=re.M)


def logical_key(item: c.DriveItem) -> str:
    if item.package in (V2, V1):
        k = doc_key_of(item.title)
        if k:
            return k
        if item.title.startswith("00 - INDEX"):
            return "INDEX"
        return "OTHER:" + item.title
    if item.package == RESEARCH:
        return "T" + (track_of(item.title) or "??")
    if "brief" in item.title.lower():
        return "BRIEF"
    if "Meeting Pack" in item.title:
        return "MEETING"
    return "OTHER:" + item.title


def build() -> dict:
    items = c.load_drive_index()
    files = [i for i in items if i.package != "folder"]
    local = c.load_local_conversions()
    reg = c.load_doc000_register()

    gid = {it.num: f"GDRIVE-DOC-{n:03d}" for n, it in enumerate(files, start=1)}

    # primary file per logical key (the one with a local conversion, preferring v2 Word/PPTX over XLSX)
    primary_file: Dict[str, c.DriveItem] = {}
    for it in files:
        if it.drive_id in local and it.package != V1:
            k = logical_key(it)
            cur = primary_file.get(k)
            if cur is None or (cur.type == "XLSX" and it.type in ("DOCX", "PPTX")):
                primary_file[k] = it
    v2_by_key: Dict[str, List[c.DriveItem]] = {}
    for it in files:
        if it.package != V1:
            v2_by_key.setdefault(logical_key(it), []).append(it)

    rows = []
    stats = Counter()
    for it in files:
        k = logical_key(it)
        locs = local.get(it.drive_id, [])
        md = next((l.path for l in locs if l.path.endswith((".md", ".txt"))), None)
        meta = header_meta(md) if md and md.endswith(".md") else {}
        notes: List[str] = []
        version, status, coverage = "", "", ""
        if it.package == V2:
            regrow = reg.get(f"BKL-{k}") if k.startswith(("DOC-",)) else None
            version = meta.get("Version") or (regrow or {}).get("Version", "") or "1.0"
            if k.startswith(("DOC-", "QA-")):
                status = "Issued for BKL review; Not yet approved by BKL"
            elif k.startswith("REG-"):
                status = "Issued for BKL review; Not yet approved by BKL"
            else:
                status = "Package navigation file (no approval status)"
            if regrow:
                coverage = regrow["Document name"]
                if regrow["Outstanding dependencies (open questions)"]:
                    notes.append("Open questions: " + regrow["Outstanding dependencies (open questions)"])
                if regrow["Confidentiality"].startswith("Internal"):
                    notes.append("Internal - Nimikh only (not for client distribution)")
            if md and it.type in ("DOCX", "PPTX"):
                sl = c.doc_scope_line(md)
                if sl:
                    coverage = sl
                imgs = count_images(md)
                if imgs:
                    notes.append(f"{imgs} embedded figure(s) not extracted (see MISSING_INFORMATION_REGISTER)")
            if md and it.type == "XLSX":
                coverage = (coverage + "; " if coverage else "") + "Sheets: " + ", ".join(sheets_of(md))
            if it.type == "PDF" and not locs:
                twin = next((x for x in v2_by_key.get(k, []) if x.type in ("DOCX", "PPTX") and x.drive_id in local), None)
                authority = "duplicate"
                notes.insert(0, f"PDF rendering of {gid[twin.num]} ({twin.title}); not converted" if twin else "PDF rendering; not converted")
                if k == "INDEX":
                    authority = "supporting"
            else:
                authority = "primary" if k.startswith(("DOC-", "QA-", "REG-002")) else "supporting"
                if k == "DOC-029":
                    notes.append("Commercial; not used for engineering decisions")
        elif it.package == V1:
            version, status = "v1 package", "Superseded by v2 package"
            twin = primary_file.get(k)
            authority = "superseded"
            notes.append(f"Superseded by {gid[twin.num]} ({twin.title})" if twin else "No v2 counterpart identified")
            notes.append("Not converted; do not use for development")
            coverage = reg.get(f"BKL-{k}", {}).get("Document name", "") if k.startswith("DOC-") else (twin.title if twin else "")
        elif it.package == RESEARCH:
            t = k[1:]
            version, status = "Research track (Google Drive evidence)", "Evidence; not a client-approved document"
            if locs:
                authority = "supporting"
            else:
                twin = primary_file.get(k)
                authority = "duplicate"
                notes.append(f"PDF of {gid[twin.num]} (Google Doc version converted)" if twin else "Not converted")
            coverage = re.sub(r"\.pdf$", "", it.title)
            if t in RESEARCH_SUBJECT_AUTH:
                notes.append(f"Subject authority (brief Part 4): {RESEARCH_SUBJECT_AUTH[t]}")
        else:
            if k == "BRIEF":
                version, status, authority = "Google Doc (live)", "Client brief as supplied to Nimikh", "primary"
                coverage = "What BKL requested (Part 1 requirements A-I, seven-step process) and package precedence rules (Part 4)"
                notes.append("Primary for what BKL asked for; v2 documents are primary for how it is built")
            else:
                version, status, authority = "3 Dec 2026", "Internal - Nimikh only", "supporting"
                coverage = "Meeting script, 12 must-ask questions and cheat sheet for the BKL meeting of 3 Dec 2026"
                notes.append("No answers recorded; open questions remain open")
        dev, test = RELEVANCE.get(k if not k.startswith("T") else "", ("", ""))
        if it.package == RESEARCH:
            dev, test = ("M - evidence behind requirements; consult when a requirement cites this track", "L")
        if it.package == V1 or authority == "duplicate":
            dev, test = "None (use " + ("v2" if it.package == V1 else "the converted twin") + ")", "None"
        stats[authority] += 1
        local_txt = "<br>".join(f"`{c.rel(l.path)}`" for l in locs[:1]) + (f" (+{len(locs) - 1} sheet CSV)" if len(locs) > 1 else "")
        rows.append([gid[it.num], it.title, it.type, f"{it.package} / {it.folder}", f"[open]({it.link})", it.modified[:10],
                     version, it.package, status, coverage, authority, dev, test, local_txt or "not converted", "; ".join(notes)])

    head = [c.GENERATED_BANNER.format(gen="tools/gen_document_register.py"), "", "# Drive Document Register", "",
            "One row per Google Drive **file** listed in DRIVE_SOURCE_INDEX.md (folders excluded). IDs `GDRIVE-DOC-NNN` follow "
            "that index's order and are stable; new files get new numbers appended. Every v2 document carries "
            "`Version 1.0`, dated 1 December 2026, `Status: Issued for BKL review`, `Approval status: Not yet approved by BKL` "
            "(document headers; DOC-000 register: 'Nimikh internal QA done (BKL-QA-001); BKL review pending; not approved by BKL').", "",
            "Authority values: **primary** (governs development within its subject), **supporting** (evidence or navigation; "
            "consult when cited), **superseded** (v1 package, replaced by v2), **duplicate** (another rendering of a primary/supporting "
            "file, e.g. PDF of a DOCX). See DOCUMENT_INDEX.md for the authority hierarchy and conflict rules.", "",
            "## Counts", "", c.md_table(["Measure", "Value"], [
                ["Drive items in DRIVE_SOURCE_INDEX.md", len(items)],
                ["Folders (not registered)", len(items) - len(files)],
                ["Files registered (GDRIVE-DOC)", len(files)],
                ["Files with a local conversion", sum(1 for f in files if f.drive_id in local)],
                ["Authority primary / supporting / superseded / duplicate",
                 f"{stats['primary']} / {stats['supporting']} / {stats['superseded']} / {stats['duplicate']}"],
                ["Packages", ", ".join(f"{k}: {v}" for k, v in Counter(f.package for f in files).items())],
            ]), "", "## Register", ""]
    body = c.md_table(["Document ID", "Title", "Type", "Drive location", "Link", "Last modified", "Version", "Category", "Status",
                       "Coverage", "Authority", "Development relevance", "Testing relevance", "Local conversion", "Notes"], rows)
    c.write_file(REGISTER, "\n".join(head) + body + "\n")

    # ------------------------------------------------------------------ DOCUMENT_INDEX
    readers: Dict[str, List[str]] = {}
    for wp in w.WORK_PACKAGES:
        for d in wp.reading:
            readers.setdefault(d, []).append(wp.id)
    keyorder: "OrderedDict[str, List[c.DriveItem]]" = OrderedDict()
    for it in files:
        keyorder.setdefault(logical_key(it), []).append(it)
    idx_rows = []
    for k, its in keyorder.items():
        if all(i.package == V1 for i in its):
            continue
        pf = primary_file.get(k)
        name = k
        if k.startswith("DOC-") and f"BKL-{k}" in reg:
            name = reg[f"BKL-{k}"]["Document name"]
        elif pf is not None and k.startswith(("QA-", "REG-")):
            name = re.sub(r"^BKL-(?:QA|REG)-\d{3}_", "", re.sub(r"\.(docx|xlsx|pptx|pdf)$", "", pf.title)).replace("-", " ")
        elif pf is not None:
            name = re.sub(r"\.(docx|xlsx|pptx|pdf)$", "", pf.title)
        loc = local.get(pf.drive_id, []) if pf else []
        md = next((l.path for l in loc if l.path.endswith((".md", ".txt"))), None)
        auth = "primary" if (k.startswith(("DOC-", "QA-")) or k in ("REG-002", "BRIEF")) else "supporting"
        v1s = [gid[i.num] for i in files if i.package == V1 and logical_key(i) == k]
        dev, test = RELEVANCE.get(k, ("M - research evidence", "L") if k.startswith("T") else ("", ""))
        grp = reg.get(f"BKL-{k}", {}).get("Group", "Registers and QA" if k.startswith(("QA-", "REG-")) else "Package navigation" if k == "INDEX" else
                                           ("Research track" if k.startswith("T") else "Client input"))
        idx_rows.append([k if not k.startswith("T") else f"Track {k[1:]}", name, grp, auth,
                         ", ".join(gid[i.num] for i in its if i.package != V1), ", ".join(v1s) or "-",
                         f"`{c.rel(md)}`" if md else "-", dev, test, ", ".join(readers.get(k, [])) or "-"])

    hier = """## Authority hierarchy

Applied in this order when sources disagree (each rule cites where it comes from):

1. **BKL decisions recorded after 1 Dec 2026** (answers to OQ-xxx / client decisions B1-B10, DOC-032) override every document. None are recorded yet (meeting pack 3 Dec 2026 lists the questions; no answers). Record them in MISSING_INFORMATION_REGISTER.md and the PROGRESS_TRACKER decision log first.
2. **Client brief** (`docs/source/brief/00 - Documents brief ...md`, Part 1) is primary for *what BKL asked for* (requirements A-I, seven-step process). A v2 document cannot remove a BKL-confirmed requirement.
3. **v2 package (54 documents + QA-001/QA-002 + REG-001/REG-002)** is primary for *how it is built*. v2 supersedes v1 in full (v1 files are register-only, authority `superseded`).
4. Within v2, the **cross-document resolutions** win over individual document text: DOC-030 'Conflicts' sheet CNF-01..CNF-30 and QA-001 s.8 (17 contradictions fixed). Track 25 (audit) overrides Tracks 1-24 (brief Part 4; QA-001; REG-001 README).
5. **Subject authority** (brief Part 4 precedence rules): scanner hardware Track 5 then Track 15 -> DOC-016; attendance rules Track 9 -> DOC-005 ("Track 9 is the authority for these rules", DOC-005 s.1); child interaction Tracks 2/3/13 -> DOC-007/DOC-010/DOC-052; architecture Track 16 -> DOC-011/DOC-012; database integrity Track 17 -> DOC-013; API Track 18 -> DOC-015 (CNF-17); security Track 19 -> DOC-017; pricing Track 24 -> DOC-029/DOC-001; rollout Track 23 -> DOC-026.
6. **Newest research wins** where tracks of equal standing disagree (brief Part 4).
7. **REG-002** is the requirement-ID register: requirement text and phase come from it; document prose that differs is reported in DOCUMENT_CONFLICT_REGISTER.md.
8. **Implementation decisions** (ARCHITECTURE_DECISIONS.md IMP-001..IMP-020) and contracts (INTEGRATION_CONTRACTS.md) bind engineering where the documents leave a choice open; they never override a BKL-confirmed requirement.
9. Research tracks are **supporting evidence**: consult the track cited by a requirement, do not derive new requirements from research alone.

Status labels used across the package (DOC-000/QA-001): BKL-confirmed, Research-recommended, Assumption, Provisional, Proposed - awaiting BKL approval, Requires validation, Quote required, Requires Bangladesh legal counsel review. Only *BKL-confirmed* items are client-approved; nothing in v2 is approved as a whole yet.
"""
    ih = [c.GENERATED_BANNER.format(gen="tools/gen_document_register.py"), "", "# Document Index", "",
          "One row per logical document (a DOCX and its PDF and workbook count as one document). File-level detail, links and "
          "per-file authority are in DRIVE_DOCUMENT_REGISTER.md. Local conversions live under `docs/source/` (immutable; do "
          "not edit). Section-level pointers: DESIGN_AND_UX_REFERENCE_INDEX.md, TECHNICAL_REFERENCE_INDEX.md, "
          "TESTING_DOCUMENT_INDEX.md.", "", hier, "",
          f"## Documents ({len(idx_rows)} logical documents)", "",
          "'Read by' lists the work packages whose reading list includes the document (WORK_ASSIGNMENTS.md).", "",
          c.md_table(["Key", "Name", "Group", "Authority", "Drive files (v2/current)", "Superseded v1 files", "Local conversion",
                      "Development relevance", "Testing relevance", "Read by"], idx_rows), ""]
    c.write_file(INDEX, "\n".join(ih))
    return {"drive_files_registered": len(files), "logical_documents": len(idx_rows), **{f"authority_{k}": v for k, v in stats.items()}}


if __name__ == "__main__":
    print(build())
