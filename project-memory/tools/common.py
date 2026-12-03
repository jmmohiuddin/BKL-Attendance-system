"""Shared helpers for the project-memory generators (python3 stdlib only).

All paths are resolved from this file's location so the scripts can be run from
any working directory:  python3 project-memory/tools/build_all.py
"""
from __future__ import annotations

import csv
import io
import os
import re
from dataclasses import dataclass, field
from typing import Dict, Iterable, List, Optional, Sequence, Tuple

TOOLS_DIR = os.path.dirname(os.path.abspath(__file__))
PM_DIR = os.path.dirname(TOOLS_DIR)
REPO_ROOT = os.path.dirname(PM_DIR)
SRC_DIR = os.path.join(REPO_ROOT, "docs", "source")
V2_DIR = os.path.join(SRC_DIR, "v2")
CSV_DIR = os.path.join(V2_DIR, "csv")
BRIEF_DIR = os.path.join(SRC_DIR, "brief")
RESEARCH_DIR = os.path.join(SRC_DIR, "research")

REG002_REQ_CSV = os.path.join(CSV_DIR, "BKL-REG-002_Master-Requirements-Traceability-Matrix__Requirements.csv")
REG002_TEST_CSV = os.path.join(CSV_DIR, "BKL-REG-002_Master-Requirements-Traceability-Matrix__Tests.csv")
DOC021_TC_CSV = os.path.join(CSV_DIR, "BKL-DOC-021_Test-Case-Catalogue-and-RTM.xlsx__Test cases.csv")
DOC000_REGISTER_CSV = os.path.join(CSV_DIR, "BKL-DOC-000_Document-Register-and-Delivery-Index.xlsx__Register.csv")
DOC030_PREFIX = os.path.join(CSV_DIR, "BKL-DOC-030_Master-Risk-Assumption-Dependency-Decision-OQ-Register__")
DRIVE_INDEX_MD = os.path.join(PM_DIR, "DRIVE_SOURCE_INDEX.md")

GENERATED_BANNER = (
    "<!-- GENERATED FILE: do not edit by hand. Regenerate with "
    "`python3 project-memory/tools/build_all.py` (generator: {gen}). -->"
)

# Phase -> scope classification used throughout the registers (IMP-019, DOC-031 s.3/s.5).
SCOPE_IN = "In scope (P1/P1P)"
SCOPE_DEFERRED = "Deferred (P2/P3)"
SCOPE_BIZ = "Business-level (BIZ)"


def scope_of(req_type: str, phase: str) -> str:
    if req_type == "BIZ":
        return SCOPE_BIZ
    if phase in ("P1", "P1P"):
        return SCOPE_IN
    if phase in ("P2", "P3"):
        return SCOPE_DEFERRED
    raise ValueError(f"Unexpected phase {phase!r} for type {req_type!r}")


# --------------------------------------------------------------------------- text helpers

_CITATION_RE = re.compile(r"\*?\\?\[Source:[^\]]*?\\?\]\*?")


def strip_citations(text: str) -> str:
    """Remove '[Source: Track N ...]' citation noise (escaped or not) and tidy whitespace."""
    out = _CITATION_RE.sub("", text)
    out = re.sub(r"\(\s*\)", "", out)
    out = re.sub(r"[ \t]{2,}", " ", out)
    out = re.sub(r"\s+([.,;:])", r"\1", out)
    return out.strip()


def md_escape(text: str) -> str:
    """Make a value safe inside a Markdown table cell."""
    if text is None:
        return ""
    t = str(text).replace("\r", "").replace("\n", " <br> ")
    t = t.replace("|", "\\|")
    return t.strip()


def md_table(headers: Sequence[str], rows: Iterable[Sequence[object]]) -> str:
    lines = ["| " + " | ".join(headers) + " |", "|" + "|".join(["---"] * len(headers)) + "|"]
    for r in rows:
        lines.append("| " + " | ".join(md_escape("" if c is None else str(c)) for c in r) + " |")
    return "\n".join(lines)


def split_ids(cell: str) -> List[str]:
    if not cell or cell.strip() in ("-", ""):
        return []
    return [p.strip() for p in re.split(r"[,;]", cell) if p.strip() and p.strip() != "-"]


def write_file(path: str, content: str) -> None:
    os.makedirs(os.path.dirname(path), exist_ok=True)
    if not content.endswith("\n"):
        content += "\n"
    with open(path, "w", encoding="utf-8", newline="\n") as fh:
        fh.write(content)


def rel(path: str) -> str:
    return os.path.relpath(path, REPO_ROOT).replace(os.sep, "/")


# --------------------------------------------------------------------------- CSV readers

def _read_csv_skip_comment(path: str) -> List[List[str]]:
    with open(path, encoding="utf-8", newline="") as fh:
        first = fh.readline()
        if not first.startswith("<!--"):
            fh.seek(0)
        return [row for row in csv.reader(fh)]


def source_header(path: str) -> Dict[str, str]:
    """Parse the '<!-- SOURCE: name | Drive ID: x | Link: y | Converted: z -->' header line."""
    with open(path, encoding="utf-8") as fh:
        first = fh.readline().strip()
    m = re.match(r"<!--\s*SOURCE:\s*(.*?)\s*\|\s*Drive ID:\s*(\S+)\s*\|\s*Link:\s*(\S+)\s*\|\s*Converted:\s*(.*?)\s*-->", first)
    if not m:
        return {}
    return {"source": m.group(1), "drive_id": m.group(2), "link": m.group(3), "converted": m.group(4)}


@dataclass
class Requirement:
    id: str
    type: str
    title: str
    text: str
    phase: str
    priority: str
    basis: str
    research_source: str
    linked: List[str]
    tests: List[str]
    referenced_in: List[str]
    test_status: str

    @property
    def scope(self) -> str:
        return scope_of(self.type, self.phase)


REQ_TYPE_ORDER = ["BIZ", "FR", "BR-ATT", "NFR", "UX", "DATA", "API", "HW", "SEC", "OPS", "TEST"]


def load_requirements() -> List[Requirement]:
    rows = _read_csv_skip_comment(REG002_REQ_CSV)
    header = rows[0]
    expected = ["ID", "Type", "Title", "Requirement", "Phase", "Priority", "Basis / approval status",
                "Research source", "Linked IDs", "Test cases", "Test count", "Referenced in documents", "Test status"]
    if header != expected:
        raise SystemExit(f"Unexpected REG-002 header: {header}")
    out: List[Requirement] = []
    for r in rows[1:]:
        if not r or not r[0].strip():
            continue
        d = dict(zip(header, r))
        out.append(Requirement(
            id=d["ID"].strip(), type=d["Type"].strip(), title=strip_citations(d["Title"]),
            text=strip_citations(d["Requirement"]), phase=d["Phase"].strip(), priority=d["Priority"].strip(),
            basis=d["Basis / approval status"].strip(), research_source=d["Research source"].strip(),
            linked=split_ids(d["Linked IDs"]), tests=split_ids(d["Test cases"]),
            referenced_in=split_ids(d["Referenced in documents"]), test_status=d["Test status"].strip(),
        ))
    ids = [q.id for q in out]
    if len(ids) != len(set(ids)):
        raise SystemExit("Duplicate requirement IDs in REG-002")
    return out


@dataclass
class TestCase:
    id: str
    requirements: List[str]
    objective: str
    type: str
    priority: str
    environment: str
    result: str
    preconditions: str = ""
    test_data: str = ""
    steps: str = ""
    expected: str = ""
    evidence: str = ""


def load_tests() -> Dict[str, TestCase]:
    rows = _read_csv_skip_comment(REG002_TEST_CSV)
    header = rows[0]
    if header[:7] != ["Test case", "Requirements", "Objective", "Type", "Priority", "Environment", "Result"]:
        raise SystemExit(f"Unexpected REG-002 Tests header: {header}")
    tests: Dict[str, TestCase] = {}
    for r in rows[1:]:
        if not r or not r[0].strip():
            continue
        tests[r[0].strip()] = TestCase(id=r[0].strip(), requirements=split_ids(r[1]), objective=strip_citations(r[2]),
                                      type=r[3].strip(), priority=r[4].strip(), environment=r[5].strip(),
                                      result=r[6].strip())
    # Enrich from the DOC-021 catalogue (header row is absent in the converted sheet; column order is fixed).
    if os.path.exists(DOC021_TC_CSV):
        for r in _read_csv_skip_comment(DOC021_TC_CSV):
            if len(r) < 11 or not r[0].startswith("TC-"):
                continue
            tc = tests.get(r[0].strip())
            if tc is None:
                continue
            tc.preconditions, tc.test_data, tc.steps, tc.expected, tc.evidence = (
                strip_citations(r[3]), strip_citations(r[4]), strip_citations(r[5]), strip_citations(r[6]),
                strip_citations(r[10]))
    return tests


def load_doc030(sheet: str) -> List[List[str]]:
    path = f"{DOC030_PREFIX}{sheet}.csv"
    return [r for r in _read_csv_skip_comment(path) if any(c.strip() for c in r)]


DOC030_COLUMNS = ["Type", "ID", "Description", "Source", "Probability", "Impact", "Priority", "Owner",
                  "Mitigation / validation", "Dependency", "Due point", "Status", "Affected documents", "BKL approval"]


def load_doc030_items(sheet: str) -> List[Dict[str, str]]:
    out = []
    for r in load_doc030(sheet):
        if len(r) < 14 or not re.match(r"^[A-Z]+-\d+$", r[1].strip()):
            continue
        out.append(dict(zip(DOC030_COLUMNS, [c.strip() for c in r[:14]])))
    return out


def load_doc030_conflicts() -> List[Dict[str, str]]:
    cols = ["ID", "Topic", "Tracks involved", "Resolution", "Basis", "Residual note", "BKL / counsel confirmation"]
    out = []
    for r in load_doc030("Conflicts"):
        if r and r[0].startswith("CNF-"):
            out.append(dict(zip(cols, [c.strip() for c in r[:7]])))
    return out


def load_doc000_register() -> Dict[str, Dict[str, str]]:
    rows = _read_csv_skip_comment(DOC000_REGISTER_CSV)
    header = None
    out: Dict[str, Dict[str, str]] = {}
    for r in rows:
        if r and r[0] == "Document ID":
            header = r
            continue
        if header and r and r[0].startswith("BKL-"):
            out[r[0].strip()] = dict(zip(header, [c.strip() for c in r]))
    return out


# --------------------------------------------------------------------------- Drive index

@dataclass
class DriveItem:
    num: int
    package: str
    title: str
    type: str
    folder: str
    modified: str
    size: str
    link: str

    @property
    def drive_id(self) -> str:
        m = re.search(r"/d/([A-Za-z0-9_-]+)", self.link) or re.search(r"/folders/([A-Za-z0-9_-]+)", self.link)
        return m.group(1) if m else ""


def load_drive_index() -> List[DriveItem]:
    items: List[DriveItem] = []
    with open(DRIVE_INDEX_MD, encoding="utf-8") as fh:
        for line in fh:
            m = re.match(r"^\| (\d+) \| (.*?) \| (.*?) \| (.*?) \| (.*?) \| (.*?) \| (.*?) \| \[open\]\((.*?)\) \|\s*$", line)
            if m:
                items.append(DriveItem(int(m.group(1)), m.group(2).strip(), m.group(3).strip(), m.group(4).strip(),
                                       m.group(5).strip(), m.group(6).strip(), m.group(7).strip(), m.group(8).strip()))
    return items


# --------------------------------------------------------------------------- local conversions

@dataclass
class LocalDoc:
    path: str
    drive_id: str
    source_name: str
    converted: str


def load_local_conversions() -> Dict[str, List[LocalDoc]]:
    """Drive ID -> local converted files (a workbook converts to one .md plus several sheet CSVs)."""
    out: Dict[str, List[LocalDoc]] = {}
    for base in (V2_DIR, CSV_DIR, BRIEF_DIR, RESEARCH_DIR):
        for name in sorted(os.listdir(base)):
            p = os.path.join(base, name)
            if not os.path.isfile(p) or not name.endswith((".md", ".txt", ".csv")):
                continue
            h = source_header(p)
            if h:
                out.setdefault(h["drive_id"], []).append(LocalDoc(p, h["drive_id"], h["source"], h["converted"]))
    return out


# --------------------------------------------------------------------------- headings / sections

@dataclass
class Heading:
    level: int
    title: str
    start: int  # 1-based line number of the heading
    end: int = 0  # 1-based last line of the section (before the next heading of same or higher level)


def parse_headings(path: str) -> List[Heading]:
    with open(path, encoding="utf-8") as fh:
        lines = fh.read().split("\n")
    heads: List[Heading] = []
    in_code = False
    for i, line in enumerate(lines, start=1):
        if line.startswith("```"):
            in_code = not in_code
        if in_code:
            continue
        m = re.match(r"^(#{1,6})\s+(.*?)\s*$", line)
        if m:
            heads.append(Heading(len(m.group(1)), strip_citations(m.group(2)).replace("**", ""), i))
    total = len(lines)
    for idx, h in enumerate(heads):
        end = total
        for nxt in heads[idx + 1:]:
            if nxt.level <= h.level:
                end = nxt.start - 1
                break
        h.end = end
    return heads


def find_section(path: str, pattern: str) -> Optional[Heading]:
    """First heading whose title matches the regex (case-insensitive); skips the table-of-contents stub."""
    rx = re.compile(pattern, re.I)
    for h in parse_headings(path):
        if rx.search(h.title) and h.title.lower() != "table of contents":
            return h
    return None


def v2_doc_path(doc_id: str, suffix: str = ".md") -> str:
    """'DOC-005' / 'BKL-DOC-005' / 'QA-001' -> path of the converted v2 markdown (Word/PPTX conversion preferred)."""
    key = doc_id if doc_id.startswith("BKL-") else f"BKL-{doc_id}"
    cands = sorted(n for n in os.listdir(V2_DIR) if n.startswith(key + "_") and n.endswith(suffix))
    word = [n for n in cands if ".xlsx." not in n]
    pick = word[0] if word else (cands[0] if cands else None)
    if not pick:
        raise FileNotFoundError(doc_id)
    return os.path.join(V2_DIR, pick)


def doc_scope_line(path: str) -> str:
    """The '**Scope.** ...' sentence every v2 Word document carries in section 1."""
    with open(path, encoding="utf-8") as fh:
        for line in fh:
            if line.startswith("**Scope.**"):
                return strip_citations(line.replace("**Scope.**", "")).strip()
    return ""


def find_definition_line(path: str, req_id: str) -> Optional[int]:
    """Line number of the first Markdown table row that starts with the given ID."""
    rx = re.compile(r"^\|\s*" + re.escape(req_id) + r"\s*\|")
    with open(path, encoding="utf-8") as fh:
        for i, line in enumerate(fh, start=1):
            if rx.match(line):
                return i
    return None


def list_v2_word_docs() -> List[Tuple[str, str]]:
    """[(doc_key like 'DOC-005' or 'QA-001', path)] for converted Word/PPTX docs."""
    out = []
    for n in sorted(os.listdir(V2_DIR)):
        m = re.match(r"^BKL-((?:DOC|QA|REG)-\d{3})_", n)
        if m and n.endswith(".md") and ".xlsx." not in n:
            out.append((m.group(1), os.path.join(V2_DIR, n)))
    return out


def replace_generated_block(path: str, name: str, content: str) -> None:
    """Replace text between <!-- BEGIN GENERATED:name --> and <!-- END GENERATED:name --> in a hand-written file."""
    with open(path, encoding="utf-8") as fh:
        text = fh.read()
    begin, end = f"<!-- BEGIN GENERATED:{name} -->", f"<!-- END GENERATED:{name} -->"
    if begin not in text or end not in text:
        raise SystemExit(f"{rel(path)} lacks generated block markers for {name!r}")
    pre, rest = text.split(begin, 1)
    _, post = rest.split(end, 1)
    write_file(path, pre + begin + "\n" + content.rstrip("\n") + "\n" + end + post)
