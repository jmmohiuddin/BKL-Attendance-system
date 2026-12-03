# Google Drive discovery report

Final report on the discovery, classification and conversion of the BKL Student Attendance System
source documents held on Google Drive. Documents are cited by their BKL document ID (for example
DOC-005, QA-001, REG-002, Track 09) and title only. Drive links and file identifiers are kept in the
project registers (`project-memory/DRIVE_SOURCE_INDEX.md`, `project-memory/DRIVE_DOCUMENT_REGISTER.md`)
and are deliberately not repeated here.

| Item             | Value                                                                                                                                                                                                                                                                                                    |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Discovery date   | 2026-12-03 (Drive listing generated mechanically from Drive API listings; committed as the first repository commit `f80382e`)                                                                                                                                                                            |
| Conversion       | Commits `b3b467b` (partial fetch) and `dad7801` ("complete mechanical conversion of 91 Drive source files")                                                                                                                                                                                              |
| Sources of truth | `project-memory/DRIVE_SOURCE_INDEX.md`, `DRIVE_DOCUMENT_REGISTER.md`, `DOCUMENT_INDEX.md`, `DOCUMENT_CONFLICT_REGISTER.md`, `MISSING_INFORMATION_REGISTER.md`, `DESIGN_AND_UX_REFERENCE_INDEX.md`, `TECHNICAL_REFERENCE_INDEX.md`, `TESTING_DOCUMENT_INDEX.md`, and the conversions under `docs/source/` |
| Counting method  | Every count below was produced by a script over the register tables (section 9), not by reading the tables by eye, and cross-checked against the files on disk                                                                                                                                           |

## 1. Headline

| Measure                                        | Expected | Registers say                                                                                                           | Match |
| ---------------------------------------------- | -------- | ----------------------------------------------------------------------------------------------------------------------- | ----- |
| Drive items found (folders and files)          | 245      | **245** (21 folders, 224 files)                                                                                         | Yes   |
| Relevant files converted and inspected locally | 91       | **91** (all 91 conversion paths exist under `docs/source/`)                                                             | Yes   |
| Inaccessible files                             | 0        | **0** (MISSING_INFORMATION_REGISTER.md s.5: "No source is inaccessible"; no register row mentions an inaccessible file) | Yes   |

All three expected figures agree with the registers. No discrepancy was found.

The 133 files that were not converted (224 - 91) are all accounted for: they are renderings of a
converted file (60 `duplicate`) or files of the superseded v1 package (73 `superseded`). Nothing with
authority `primary` or `supporting` is unconverted.

## 2. What was searched

- The supplied Drive folder for the project, searched recursively, plus wider-Drive searches for
  BKL, Kumon and research terms (DRIVE_SOURCE_INDEX.md preamble).
- The folders found (21) are: the supplied root, the v2 documentation package folder with its nine
  group folders (00 START HERE, A to H), the v1 `documents` folder with its eight group folders and
  its `PDF` folder, and the research folder with its parent. Folders are listed in the index but are
  not registered as documents.

## 3. Counts by category

The registers classify every file twice: by **package** (the register's "Category" column) and by
**authority** (primary, supporting, superseded, duplicate; definitions in DRIVE_DOCUMENT_REGISTER.md).
The registers do not use an "irrelevant" class: every file found is either authoritative,
supporting evidence, a rendering of another file, or superseded.

### 3.1 By package

| Package                                | Files   | Converted | Not converted                        |
| -------------------------------------- | ------- | --------- | ------------------------------------ |
| v2 (authoritative set)                 | 121     | 64        | 57 (PDF renderings)                  |
| v1 (superseded by v2)                  | 73      | 0         | 73                                   |
| Research track (evidence)              | 28      | 25        | 3 (PDF renderings of tracks 1, 5, 6) |
| Other (client brief, BKL meeting pack) | 2       | 2         | 0                                    |
| **Files**                              | **224** | **91**    | **133**                              |
| Folders (not registered)               | 21      | -         | -                                    |
| **Drive items**                        | **245** |           |                                      |

### 3.2 By authority

| Authority  | Meaning (DRIVE_DOCUMENT_REGISTER.md)                                   | Files   | Converted |
| ---------- | ---------------------------------------------------------------------- | ------- | --------- |
| primary    | Governs development within its subject                                 | 63      | 63        |
| supporting | Evidence or navigation; consult when cited                             | 28      | 28        |
| duplicate  | Another rendering of a primary or supporting file (e.g. PDF of a DOCX) | 60      | 0         |
| superseded | v1 package, replaced by v2                                             | 73      | 0         |
| **Total**  |                                                                        | **224** | **91**    |

"Relevant" in the headline means primary + supporting = 91 files, which is exactly the set with a
local conversion.

### 3.3 Package by authority

| Package         | primary | supporting | duplicate | superseded | Total   |
| --------------- | ------- | ---------- | --------- | ---------- | ------- |
| v2              | 62      | 2          | 57        | 0          | 121     |
| v1              | 0       | 0          | 0         | 73         | 73      |
| Research tracks | 0       | 25         | 3         | 0          | 28      |
| Other           | 1       | 1          | 0         | 0          | 2       |
| **Total**       | **63**  | **28**     | **60**    | **73**     | **224** |

The two v2 `supporting` files are the package navigation file "00 - INDEX - Every uploaded file"
(PDF) and REG-001 Research Coverage Matrix (XLSX). In "Other", the client brief is `primary` and the
BKL meeting pack (internal, Nimikh only) is `supporting`.

## 4. Counts by document type

### 4.1 Drive items by type

| Type       | Items   |
| ---------- | ------- |
| PDF        | 119     |
| DOCX       | 90      |
| Folder     | 21      |
| XLSX       | 9       |
| Google Doc | 4       |
| PPTX       | 2       |
| **Total**  | **245** |

### 4.2 Files by type and package

| Type       | v2      | v1     | Research | Other | Total   | Converted |
| ---------- | ------- | ------ | -------- | ----- | ------- | --------- |
| PDF        | 58      | 35     | 25       | 1     | 119     | 24        |
| DOCX       | 56      | 34     | 0        | 0     | 90      | 56        |
| XLSX       | 6       | 3      | 0        | 0     | 9       | 6         |
| Google Doc | 0       | 0      | 3        | 1     | 4       | 4         |
| PPTX       | 1       | 1      | 0        | 0     | 2       | 1         |
| **Total**  | **121** | **73** | **28**   | **2** | **224** | **91**    |

The 24 converted PDFs are 22 research tracks that exist only as PDF, the v2 "00 - INDEX" file and
the BKL meeting pack. The 95 unconverted PDFs are 57 v2 renderings, 3 research renderings and 35 v1
PDFs.

### 4.3 Local conversions on disk

| Folder                  | Files   | Content                                                                                                                                                                     |
| ----------------------- | ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `docs/source/v2/`       | 64      | 63 Word/PowerPoint/Excel conversions (Markdown) plus the "00 - INDEX" text file                                                                                             |
| `docs/source/v2/csv/`   | 35      | One CSV per workbook sheet of the six v2 workbooks (DOC-000, DOC-021, DOC-029, DOC-030, REG-001, REG-002); companions of the workbook conversions, not separate Drive files |
| `docs/source/research/` | 25      | Research tracks 01-25                                                                                                                                                       |
| `docs/source/brief/`    | 2       | Client brief and BKL meeting pack                                                                                                                                           |
| **Total**               | **126** | 91 Drive-file conversions + 35 sheet CSVs                                                                                                                                   |

### 4.4 Logical documents

`DOCUMENT_INDEX.md` groups the files into **87 logical documents** (a DOCX, its PDF and its workbook
count as one): 59 primary and 28 supporting.

| Group                                                  | Documents |
| ------------------------------------------------------ | --------- |
| v2 DOC-000 register                                    | 1         |
| v2 groups A-H (DOC-001 to DOC-054)                     | 54        |
| v2 registers and QA (QA-001, QA-002, REG-001, REG-002) | 4         |
| v2 package navigation ("00 - INDEX")                   | 1         |
| Client input (brief, meeting pack)                     | 2         |
| Research tracks 01-25                                  | 25        |
| **Total**                                              | **87**    |

36 of the 87 logical documents have v1 predecessors (DOC-000 to DOC-033, QA-001, QA-002). DOC-034 to
DOC-054 and REG-001/REG-002 exist only in v2.

### 4.5 Section-level reference indexes built from the conversions

| Index                            | Topics | Documents mapped | Sections mapped |
| -------------------------------- | ------ | ---------------- | --------------- |
| DESIGN_AND_UX_REFERENCE_INDEX.md | 73     | 10               | 209             |
| TECHNICAL_REFERENCE_INDEX.md     | 139    | 19               | 465             |
| TESTING_DOCUMENT_INDEX.md        | 86     | 20               | 264             |

## 5. Authoritative version set (v2) and why

**Chosen set:** the v2 documentation package: DOC-000 to DOC-054, QA-001 Cross-Document Consistency
Audit Report, QA-002 Project Readiness and Professional Review Report, REG-001 Research Coverage
Matrix and REG-002 Master Requirements Traceability Matrix (121 Drive files, 60 logical documents
including the navigation index). Every v2 document carries Version 1.0, dated 1 December 2026,
status "Issued for BKL review" and approval status "Not yet approved by BKL".

Reasons, from the registers:

1. **v2 supersedes v1 in full.** DOCUMENT_INDEX.md authority rule 3: the v2 package is primary for
   how the system is built; v1 files are register-only with authority `superseded`
   (DOCUMENT_CONFLICT_REGISTER.md KB-CNF-02).
2. **v2 is the later issue.** Drive modification times: v1 files 1 Dec 2026 14:33-14:39 UTC; v2
   files 1 Dec 2026 18:49-19:11 UTC (computed from DRIVE_SOURCE_INDEX.md).
3. **v2 is complete where v1 is not.** v2 adds 21 documents with no v1 counterpart (DOC-034 to DOC-054:
   QA and test plans, DPIA, API consumer guide, Bangla localisation, UX research synthesis, incident
   response) and the two registers REG-001/REG-002.
4. **v2 has been audited for internal consistency.** QA-001 s.8 records 17 contradictions found and
   fixed before issue, and DOC-030 records the resolution of 30 research-track conflicts
   (CNF-01..CNF-30).
5. **Stable identity.** v1 and v2 file names and titles differ (KB-CNF-02, KB-CNF-03); the BKL
   document ID (BKL-DOC-NNN) is the stable key, so the register and all engineering records cite
   document IDs.

Within the set, the authority hierarchy in DOCUMENT_INDEX.md applies (9 rules): BKL decisions
recorded after 1 Dec 2026 (none recorded yet) override every document; the client brief is primary
for what BKL asked for; v2 is primary for how it is built; cross-document resolutions (CNF, QA-001
s.8) beat individual document text; subject authority per the brief's precedence rules; newest
research wins between equal tracks; REG-002 is the requirement-ID register; implementation
decisions (IMP-001..IMP-020) bind only where the documents leave a choice open; research tracks are
supporting evidence only.

Approval status: nothing in v2 is approved by BKL as a whole. QA-002 s.2 verdict: ready for BKL
review, not yet a build baseline. Engineering therefore builds every "Proposed - awaiting BKL
approval" value as configuration with the documented default (IMP-019).

## 6. Conflicts found and how they were resolved

Source: DOCUMENT_CONFLICT_REGISTER.md.

| Set                  | Count | Origin                                                                                 | Resolution                                                                                                                                                                                                                                                                      |
| -------------------- | ----- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CNF-01..CNF-30       | 30    | Conflicts between research tracks, resolved in the package (DOC-030 "Conflicts" sheet) | The DOC-030 resolution is binding for engineering unless BKL decides otherwise; 21 of the 30 rows ask for BKL or counsel confirmation (3 of them counsel), and those values stay configurable; 9 need no confirmation                                                           |
| QA-001 s.8           | 17    | Contradictions found and fixed by the package's own audit before issue                 | Fixed in v2; the engineering consequence of each is recorded (for example REG-002 phases, not DOC-001 tables, define scope; table `raw_scan_event`, not `scan_event`)                                                                                                           |
| KB-CNF-01..KB-CNF-16 | 16    | Conflicts and ambiguities found while building the knowledge base                      | Each row cites both sides and names the authority rule applied; 8 rows still need BKL confirmation (KB-CNF-05, -06, -07, -11, -12, -13, -14, -15); KB-CNF-07 (spare scanner pool) is unresolved in the package and has no code impact; KB-CNF-16 was found not to be a conflict |
| QA-001 s.9           | 10    | Open issues that are not contradictions                                                | Carried to MISSING_INFORMATION_REGISTER.md                                                                                                                                                                                                                                      |

Examples of resolutions that shape the code:

- Scan endpoint: `POST /api/v1/scans` (Track 18 is the API authority; CNF-17, KB-CNF-01); the
  alternative name from Track 16 is not used anywhere.
- Child screen: short display name only, about 3 s, amber not red, never time, ID or lists
  (CNF-09, CNF-26, KB-CNF-05); confirmation mode stays configurable pending OQ-021.
- Duplicate handling: debounce about 2 s plus arrival guard 5 min and departure guard 2 min,
  per-center settings (CNF-08, KB-CNF-11); duplicate event IDs are rejected permanently, the
  idempotency-key table only replays responses (KB-CNF-08).
- Staff idle lock 15 min, absolute 12 h, configurable (KB-CNF-04).
- Retention of audit and attendance data: no legal period found; configurable placeholders with
  purge disabled until BKL and counsel decide (CNF-13, CNF-27, KB-CNF-12, KB-CNF-13; OQ-016).
- Station server wait 3 s, then durable local confirmation; 5 s without a durable store shows
  "Not saved - ask your teacher" (CNF-30, KB-CNF-14).

Total conflicts recorded: 63 (30 CNF + 17 QA-001 fixes + 16 KB-CNF), plus 10 open issues that are not
contradictions. Every conflict has a resolution adopted by engineering except KB-CNF-07 (spare scanner
pool, "BKL decides"; both options documented, no code impact). The confirmations still owed by BKL
or counsel are tracked as open questions (section 7).

## 7. Missing information

Source: MISSING_INFORMATION_REGISTER.md (status on 2026-12-03: no client answers recorded).

| Category                                                  | Count                         | Notes                                                                                                                                                                                                                                                                                                                          |
| --------------------------------------------------------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Client decisions blocking approval (B1-B10)               | 10                            | From QA-002 s.8, DOC-000 s.10, DOC-032; plus four Nimikh proposals BKL must approve (OQ-005, OQ-021, OQ-033, OQ-055)                                                                                                                                                                                                           |
| Open questions OQ-001..OQ-055                             | 55                            | All "Open". Impact: Blocks 7, Blocks (gates) 1, Blocks (pilot exit) 1, Blocks (usability) 1, Blocks + Parameterises 1, Parameterises 24, Process 16, Process (P2) 3, Process (P3) 1. Each has the configurable default implemented meanwhile                                                                                   |
| Information missing inside the documents (MI-001..MI-012) | 12                            | e.g. most Bangla station strings (MI-001, MI-002), font sizes (MI-003), AB Report format (MI-004), real worksheet samples and scanner models (MI-005), IMS interfaces (MI-006), usability and UAT findings (MI-007), incident contacts (MI-008), retention periods (MI-009), PDPA 2026 section numbers and data class (MI-012) |
| Embedded figures not extracted                            | 89 figures in 22 v2 documents | Referenced as images but not extracted by the mechanical conversion; each has a caption, and the wireframes (DOC-009, 23 figures) have authoritative text specification tables                                                                                                                                                 |
| Inaccessible sources                                      | 0                             | Section 1                                                                                                                                                                                                                                                                                                                      |

Limitation of the conversions (MISSING_INFORMATION_REGISTER.md s.5): the conversions are mechanical
(DOCX to Markdown, workbook sheets to CSV). Embedded images are not extracted and cell formatting
(such as REG-001 colour coding) is not preserved; REG-001 states its colour meaning in its README
sheet.

## 8. How the constraints were respected

| Constraint                | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Read-only access to Drive | The discovery and conversion are recorded as listings and local conversions only. The register generators (`project-memory/tools/gen_document_register.py` and the other `gen_*.py` scripts) read `DRIVE_SOURCE_INDEX.md` and the local conversions; no script in the repository calls a Drive write operation.                                                                                                                                                                                                                                 |
| No originals modified     | Every Drive modification time in the listing precedes the start of the work: 242 items on 1 Dec 2026, 1 on 2 Dec 2026 (a v1 folder), and 2 on 3 Dec 2026 before 11:51 UTC (the research parent folder, and the BKL meeting pack at 10:04 UTC); the listing was committed at 11:58 UTC on 3 Dec 2026. Local conversions under `docs/source/` are immutable by rule (ENGINEERING_HANDOFF.md, INTEGRATION_CONTRACTS.md) and git shows no commit that modifies a file there after it was added (`git log --diff-filter=M -- docs/source` is empty). |
| No credentials copied     | A pattern search of `docs/source/` and `project-memory/` for API keys, OAuth tokens, client secrets and private keys found none. `.gitignore` excludes `.env` files; the repository holds only `.env.example` without values.                                                                                                                                                                                                                                                                                                                   |
| Synthetic data only       | No source document contains student data; all test and performance data is generated synthetically (`tools/testdata`, SEC-042, IA-06).                                                                                                                                                                                                                                                                                                                                                                                                          |
| Privacy of links          | The registers keep Drive links for navigation by the project team; this report contains no Drive links, file identifiers or e-mail addresses.                                                                                                                                                                                                                                                                                                                                                                                                   |

## 9. Method (reproducible)

All counts in sections 1, 3 and 4 come from this script, run from the repository root with
`python3 -I <script> project-memory`. It parses the Markdown tables of the index, the register and
the document index; it does not hard-code any count.

```python
import collections as C, os, re, sys
pm = sys.argv[1] if len(sys.argv) > 1 else "project-memory"
def table(f, first):
    rows = []
    for line in open(os.path.join(pm, f), encoding="utf-8"):
        cells = [x.strip() for x in line.strip().strip("|").split("|")]
        if line.startswith("|") and re.match(first, cells[0]):
            rows.append(cells)
    return rows
idx = table("DRIVE_SOURCE_INDEX.md", r"^\d+$")              # #, Package, Title, Type, Folder, Modified, Size, Link
reg = table("DRIVE_DOCUMENT_REGISTER.md", r"^GDRIVE-DOC-")   # ID, Title, Type, Location, Link, Modified, Version,
                                                             # Category, Status, Coverage, Authority, Dev, Test,
                                                             # Local conversion, Notes
doc = table("DOCUMENT_INDEX.md", r"^(INDEX|DOC|QA|REG|BRIEF|MEETING|Track)")
print("index items", len(idx), C.Counter(r[3] for r in idx))
print("index by package", C.Counter(r[1] for r in idx))
print("register files", len(reg), "unique", len({r[0] for r in reg}))
print("authority", C.Counter(r[10] for r in reg))
print("package x type x authority", sorted(C.Counter((r[7], r[2], r[10]) for r in reg).items()))
conv = [r for r in reg if r[13] != "not converted"]
print("converted", len(conv), C.Counter(r[2] for r in conv), C.Counter(r[7] for r in conv))
print("converted paths exist", sum(os.path.exists(r[13].split("`")[1]) for r in conv))
print("not converted", C.Counter((r[7], r[10]) for r in reg if r[13] == "not converted"))
print("inaccessible", sum("inaccessib" in " ".join(r).lower() for r in reg))
print("logical documents", len(doc), C.Counter(r[3] for r in doc), "with v1", sum(r[5] != "-" for r in doc))
print("modified dates", C.Counter(r[5][:10] for r in idx))
```

Output on 2026-12-03 (abridged): index items 245 (PDF 119, DOCX 90, Folder 21, XLSX 9, Google Doc 4,
PPTX 2); by package v2 121, v1 73, research 28, folder 21, other 2; register files 224, unique 224;
authority superseded 73, primary 63, duplicate 60, supporting 28; converted 91 (DOCX 56, PDF 24,
XLSX 6, Google Doc 4, PPTX 1; v2 64, research 25, other 2); converted paths exist 91; not converted
v1/superseded 73, v2/duplicate 57, research/duplicate 3; inaccessible 0; logical documents 87
(primary 59, supporting 28; 36 with v1 predecessors).

Other counts: conflicts and missing-information rows were counted with `grep -c` on the row prefixes
(`| CNF-`, `| KB-CNF-`, `| MI-`, `| B1`..`| B10`, `| OQ-`) in DOCUMENT_CONFLICT_REGISTER.md and
MISSING_INFORMATION_REGISTER.md; files on disk with `find docs/source -type f`.
