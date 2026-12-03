"""Shared traceability data: source pointers, WP mapping and automated-test references."""
from __future__ import annotations

import os
import re
from dataclasses import dataclass
from typing import Dict, List, Optional, Tuple

import common as c
import work_packages as w

# Authoritative definition documents per requirement type (searched in order; then the CSV "Referenced in" list).
TYPE_SOURCE_DOCS = {
    "BIZ": ["DOC-002", "DOC-003"], "FR": ["DOC-003", "DOC-004"], "BR-ATT": ["DOC-005", "DOC-004"],
    "NFR": ["DOC-018", "DOC-004", "DOC-012"], "UX": ["DOC-007", "DOC-010", "DOC-003"],
    "DATA": ["DOC-013", "DOC-014", "DOC-004"], "API": ["DOC-015", "DOC-004"],
    "HW": ["DOC-016", "DOC-012", "DOC-004"], "SEC": ["DOC-017", "DOC-004"],
    "OPS": ["DOC-024", "DOC-022", "DOC-023", "DOC-025", "DOC-026", "DOC-004"], "TEST": ["DOC-020", "DOC-021", "DOC-004"],
}

REQ_ID_RE = re.compile(r"(?<![A-Z0-9-])(BIZ|FR|BR-ATT|NFR|UX|DATA|API|HW|SEC|OPS|TEST)-(\d{3})(?!\d)")
TC_ID_RE = re.compile(r"(?<![A-Z0-9-])TC-[A-Z]+-\d{3}(?!\d)")
SKIP_DIRS = {"node_modules", "dist", "build", ".git", "coverage", ".turbo"}


@dataclass
class SourcePointer:
    doc: str
    path: str
    line: int
    section: str

    def render(self) -> str:
        sec = f" {self.section}" if self.section else ""
        return f"{self.doc}{sec} (`{c.rel(self.path)}` L{self.line})"


_heading_cache: Dict[str, List[c.Heading]] = {}


def section_of(path: str, line: int) -> str:
    heads = _heading_cache.setdefault(path, c.parse_headings(path))
    best: Optional[c.Heading] = None
    for h in heads:
        if h.start <= line <= h.end and h.title.lower() != "table of contents":
            if best is None or h.level >= best.level:
                best = h
    if not best:
        return ""
    title = best.title
    return f"s.{title}" if re.match(r"^\d", title) else f"'{title}'"


def source_pointer(req: c.Requirement) -> Optional[SourcePointer]:
    for d in TYPE_SOURCE_DOCS[req.type] + [x for x in req.referenced_in if x not in TYPE_SOURCE_DOCS[req.type]]:
        try:
            p = c.v2_doc_path(d)
        except FileNotFoundError:
            continue
        ln = c.find_definition_line(p, req.id)
        if ln:
            return SourcePointer(d, p, ln, section_of(p, ln))
    return None


def primary_wp() -> Dict[str, w.WorkPackage]:
    out: Dict[str, w.WorkPackage] = {}
    for wp in w.WORK_PACKAGES:
        for rid in wp.primary:
            out[rid] = wp
    return out


def supporting_wps() -> Dict[str, List[str]]:
    out: Dict[str, List[str]] = {}
    for wp in w.WORK_PACKAGES:
        for rid in wp.supports:
            out.setdefault(rid, []).append(wp.id)
    return out


def validate_assignment(reqs: List[c.Requirement]) -> List[str]:
    """Return a list of problems (empty when every requirement has exactly one primary WP)."""
    ids = {r.id for r in reqs}
    problems: List[str] = []
    seen: Dict[str, str] = {}
    for wp in w.WORK_PACKAGES:
        if wp.group not in {g.code for g in w.GROUPS}:
            problems.append(f"{wp.id}: unknown group {wp.group}")
        for rid in wp.primary:
            if rid not in ids:
                problems.append(f"{wp.id}: primary {rid} is not in REG-002")
            if rid in seen:
                problems.append(f"{rid}: primary in both {seen[rid]} and {wp.id}")
            seen[rid] = wp.id
        for rid in wp.supports:
            if rid not in ids:
                problems.append(f"{wp.id}: supporting {rid} is not in REG-002")
        for dep in wp.depends_on:
            if dep not in {x.id for x in w.WORK_PACKAGES}:
                problems.append(f"{wp.id}: unknown dependency {dep}")
    for rid in ids - set(seen):
        problems.append(f"{rid}: no primary work package")
    return problems


def scan_test_files() -> Tuple[Dict[str, List[str]], Dict[str, List[str]], int]:
    """Scan *.test.ts(x)/*.spec.ts(x) under apps/, packages/, e2e/ for requirement and TC IDs.

    Returns (req_id -> files, tc_id -> files, number of test files scanned). Presence of an ID in a test
    file is a *reference*, not evidence that the test passes.
    """
    req_refs: Dict[str, List[str]] = {}
    tc_refs: Dict[str, List[str]] = {}
    n = 0
    for top in ("apps", "packages", "e2e"):
        root = os.path.join(c.REPO_ROOT, top)
        if not os.path.isdir(root):
            continue
        for dirpath, dirnames, filenames in os.walk(root):
            dirnames[:] = sorted(d for d in dirnames if d not in SKIP_DIRS)
            for fn in sorted(filenames):
                if not re.search(r"\.(test|spec)\.(ts|tsx|js|mjs)$", fn):
                    continue
                p = os.path.join(dirpath, fn)
                n += 1
                with open(p, encoding="utf-8", errors="replace") as fh:
                    text = fh.read()
                r = c.rel(p)
                for m in sorted({f"{a}-{b}" for a, b in REQ_ID_RE.findall(text)}):
                    req_refs.setdefault(m, []).append(r)
                for m in sorted(set(TC_ID_RE.findall(text))):
                    tc_refs.setdefault(m, []).append(r)
    return req_refs, tc_refs, n


def modules_of(wp: w.WorkPackage) -> str:
    parts = [f"api:{m}" for m in wp.api_modules] + [f"web:{f}" for f in wp.web_features]
    return ", ".join(parts) if parts else "(process / documentation)"
