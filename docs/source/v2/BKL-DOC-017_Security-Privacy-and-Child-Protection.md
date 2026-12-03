<!-- SOURCE: BKL-DOC-017_Security-Privacy-and-Child-Protection.docx | Drive ID: 1Ygu3CRP6rY9NRzCuQrhVyXM8U_3SAMwY | Link: https://drive.google.com/file/d/1Ygu3CRP6rY9NRzCuQrhVyXM8U_3SAMwY/view | Converted: mechanical (pandoc docx->gfm) -->

**BKL STUDENT ATTENDANCE SYSTEM**

**Security, Privacy and Child Protection Specification**

BKL-DOC-017

*Defines data classification, threat model, controls, child data protection and Bangladesh legal considerations.*

| Prepared for    | BRAC Kumon Limited (BKL)      |
|-----------------|-------------------------------|
| Prepared by     | Nimikh                        |
| Version         | 1.0                           |
| Date            | 1 December 2026               |
| Status          | Issued for BKL review         |
| Approval status | Not yet approved by BKL       |
| Confidentiality | Confidential - BKL and Nimikh |

*This document is a proposal-stage specification. Items marked 'Proposed - awaiting BKL approval', 'Provisional', 'Requires validation', 'Quote required' or 'Requires Bangladesh legal counsel review' are not confirmed requirements.*

# Document control

| Document ID                        | BKL-DOC-017                                                                                                                                       |
|------------------------------------|---------------------------------------------------------------------------------------------------------------------------------------------------|
| Title                              | Security, Privacy and Child Protection Specification                                                                                              |
| Version                            | 1.0                                                                                                                                               |
| Status                             | Issued for BKL review                                                                                                                             |
| Prepared by                        | Nimikh (founder: Mohiuddin)                                                                                                                       |
| Prepared for                       | BRAC Kumon Limited (BKL)                                                                                                                          |
| Project                            | BKL Student Attendance System                                                                                                                     |
| Date                               | 1 December 2026                                                                                                                                   |
| Document owner (role)              | Nimikh Cybersecurity and Privacy Architect                                                                                                        |
| Intended audience                  | BKL management and legal counsel, Nimikh engineering                                                                                              |
| Confidentiality                    | Confidential - BKL and Nimikh                                                                                                                     |
| Approval status                    | Not yet approved by BKL                                                                                                                           |
| Research tracks (required mapping) | Track 2, Track 3, Track 6, Track 8, Track 14, Track 17, Track 19, Track 20, Track 25. Track 25 (audit) overrides Tracks 1-24 where they conflict. |
| Related documents                  | BKL-DOC-008, BKL-DOC-014, BKL-DOC-040, BKL-DOC-050, BKL-DOC-054, BKL-DOC-023                                                                      |
| File names                         | BKL-DOC-017_Security-Privacy-and-Child-Protection.docx and BKL-DOC-017_Security-Privacy-and-Child-Protection.pdf                                  |

## Revision history

| **Version** | **Date**        | **Change**                                                                                                          | **Author** |
|-------------|-----------------|---------------------------------------------------------------------------------------------------------------------|------------|
| 1.0         | 1 December 2026 | Initial issue of the v2 documentation set, written from scratch from research Tracks 1-25 (Track 25 audit applied). | Nimikh     |

## Approval

| **Approval role**     | **Person or role**                         | **Status**                          |
|-----------------------|--------------------------------------------|-------------------------------------|
| Nimikh document owner | Nimikh Cybersecurity and Privacy Architect | Prepared - internal review complete |
| Nimikh founder        | Mohiuddin                                  | Pending sign-off                    |
| BKL approver          | Named by BKL                               | Not yet approved by BKL             |

## Status labels used in this document

| **Label**                                | **Meaning**                                                                                     |
|------------------------------------------|-------------------------------------------------------------------------------------------------|
| Proposed - awaiting BKL approval         | A decision Nimikh recommends that BKL has not approved.                                         |
| Requires validation                      | A technical specification not yet verified by test (for example scanner compatibility).         |
| Quote required                           | A price that needs a written supplier quotation.                                                |
| Not publicly available                   | Information the research could not find in public sources.                                      |
| Requires Bangladesh legal counsel review | A legal conclusion that BKL's counsel must confirm.                                             |
| Provisional                              | A numeric parameter or target set for design and testing, to be confirmed by BKL or pilot data. |
| BKL-confirmed                            | Stated explicitly in BKL's requirement (the brief).                                             |
| Research-recommended                     | Supported by the research tracks but not yet approved by BKL.                                   |

Every statement of fact carries a citation in the form \[Source: Track N, page P, Section X\] or a citation of the BKL brief. Three categories are kept distinct throughout: **BKL-confirmed** requirements (from the brief), **research-recommended** items (supported by the tracks, not yet approved), and **assumptions** (unapproved, listed in DOC-030).

# Table of contents

**1. Purpose, scope and how to read this document**

**2. Data classification**

**3. Child data protection**

**4. Data minimization**

**5. Privacy principles**

**6. Threat model**

**7. Authentication**

**8. Authorization**

**9. Role permissions**

**10. Center isolation**

**11. Encryption**

**12. Session security**

**13. API security**

**14. Scanner/workstation security**

**15. Audit integrity**

**16. Backup security**

**17. Data retention**

**18. Incident response**

**19. Bangladesh legal considerations**

**20. International frameworks**

**21. Security acceptance criteria**

**22. Open questions affecting this document**

**References**

**Glossary**

# 1. Purpose, scope and how to read this document

**Purpose.** Defines data classification, threat model, controls, child data protection and Bangladesh legal considerations. This document is part of the BKL Documentation Set v2, written from scratch from the 25 research tracks; Track 25 (Master Research Audit) overrides Tracks 1-24 wherever they conflict *\[Source: Track 25, page 4, Section 6 Rules for the documents\]*.

**Scope.** Security, privacy and child-protection specification: classification, child data protection, minimisation, privacy principles, threat model, authentication, authorization, roles, center isolation, encryption, sessions, API, workstation, audit, backup, retention, incident response, Bangladesh legal considerations, international frameworks and acceptance criteria. **Legal obligations** (what Bangladeshi law requires, per secondary sources and pending counsel) are kept separate from **design recommendations** (what Nimikh proposes).

**Audience.** BKL management and legal counsel, Nimikh engineering. **Owner role.** Nimikh Cybersecurity and Privacy Architect.

| **Category**                 | **How it is used in this document**                                                                                                                                              |
|------------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL-confirmed                | Stated in BKL's requirement (the brief). Example: standalone in phase one with no IMS connection *\[Source: BKL brief (Nimikh master brief Part 1), Section 2 Phase one scope\]* |
| Research-recommended         | Supported by the tracks and proposed by Nimikh; needs BKL approval before it becomes a requirement.                                                                              |
| Assumption                   | Unapproved premise used for planning; listed with an owner and validation step in DOC-030.                                                                                       |
| Provisional                  | A number (window, target, threshold) used for design and testing until BKL or pilot data confirms it *\[Source: Track 20, page 1-2, Section Executive summary\]*.                |
| Legal obligation (to verify) | A duty reported in the research for the Personal Data Protection Act 2026 or the Cyber Security Act 2026; section numbers unverified; requires Bangladesh legal counsel review.  |
| Design recommendation        | A control Nimikh proposes because the research supports it; not a legal requirement.                                                                                             |

# 2. Data classification

| **Class**            | **Assets**                                                                | **Controls**                                 |
|----------------------|---------------------------------------------------------------------------|----------------------------------------------|
| Restricted           | Credentials, secrets, encryption keys, backups, the database, code values | Encryption, named holders, never in logs     |
| Confidential - child | Student identity, attendance events, timestamps, the present list         | Center scope, minimal display, logged export |
| Confidential         | Corrections, audit logs, staff accounts                                   | Role-limited; audit read-only                |
| Internal             | Scanner status, configuration without secrets, aggregate counts           | Center staff                                 |

*Provisional mapping to the PDPA 2026 classes (section to verify; counsel) \[Source: Track 19, page 4-5, Section Classification\]*

The system holds a live record of where identifiable children are; the present list is the most sensitive view and is never shown on a child-facing screen *\[Source: Track 19, page 1-2, Section Exec\]*. Field-level classes: DOC-014.

# 3. Child data protection

- Children never log in; the station shows only the result family and, if the center setting allows, a short display name for about 3 s *\[Source: Track 13, page 36-38, Section AC-17, AC-18\]*.

- The shared screen never lists present students, surnames, IDs, durations or history; the staff screen faces away from the entrance; no printed present lists left out *\[Source: Track 3, page 18-19, Section Safeguarding\]* *\[Source: Track 19, page 21-22, Section Exposure controls\]*.

- Children aged 5 behave differently when peers watch, so public display of status is avoided *\[Source: Track 2, page 1, Section Engelmann et al.\]*.

- A departure record is not a safe-handover confirmation; guardian pick-up control is a separate process (OQ-040) *\[Source: Track 3, page 2, Section Finding 10\]*.

- Lost or shared codes are revoked and reissued; staff reconciliation is the control for a sibling scanning another child's worksheet *\[Source: Track 3, page 18-19, Section Lost/shared codes\]*.

# 4. Data minimization

Phase-one student data: internal ID, name, short display name, center, enrollments, status, consent reference, optional BKL number. Not collected: photos, biometrics, government IDs, health, religion, address, date of birth, guardian contact, fee data *\[Source: Track 8, page 7-8, Section Restricted\]* *\[Source: Track 8, page 50-51, Section Privacy\]*. Staff UX research supports the same thin record *\[Source: Track 14, page 1-2, Section Thin student record\]*.

# 5. Privacy principles

| **Principle**                       | **Implementation**                                                                 | **Type**                     |
|-------------------------------------|------------------------------------------------------------------------------------|------------------------------|
| Lawful basis and guardian consent   | Consent reference per student; scanning blocked without it if BKL approves PRV-002 | Legal obligation (to verify) |
| Transparency                        | Bangla and English notice at each center and on the website                        | Legal obligation (to verify) |
| Purpose limitation and retention    | Retention schedule and purge jobs                                                  | Legal obligation (to verify) |
| Data subject rights                 | Access export, correction within 30 days, anonymisation on approved erasure        | Legal obligation (to verify) |
| No profiling or automated decisions | No analytics on individual behaviour; no rankings                                  | Design recommendation        |
| Least intrusive means               | Scan-only presence record; no biometrics or location                               | Design recommendation        |
| No production data in test          | Synthetic or irreversibly anonymised data only                                     | Design recommendation        |

*\[Source: Track 19, page 21-22, Section Child privacy\] \[Source: Track 3, page 20-22, Section Law provisions\]*

# 6. Threat model

| **ID** | **Threat**                                        | **Score (L x I)** | **Controls**                                                                          | **Residual**      |
|--------|---------------------------------------------------|-------------------|---------------------------------------------------------------------------------------|-------------------|
| T-01   | Cross-center access by changing IDs in requests   | 20 High           | Server-side scope, deny by default, automated authorization tests                     | Low               |
| T-02   | Open staff session on shared PC or kiosk escape   | 16 High           | Separate kiosk OS account with no staff session; idle lock 10-15 min                  | Medium            |
| T-03   | Export shared by messaging app or USB             | 15 High           | Export permission, own center and date range, logged, watermark                       | Medium            |
| T-04   | Shared or phished passwords                       | 16 High           | Individual accounts, MFA for HQ/technical/export, breached-password check, throttling | Medium            |
| T-05   | Records edited or deleted                         | 15 High           | Append-only; database role without UPDATE/DELETE                                      | Low               |
| T-06   | Audit log tampering                               | 10 Medium         | Hash chain, daily digest off-system, gap alerts                                       | Low               |
| T-07   | Friend's, found or photographed worksheet scanned | 8 Medium          | Opaque codes, revoke and reissue, spot checks, report scans without check-out         | Medium (accepted) |
| T-08   | Over-informative kiosk                            | 12 Medium         | Short display name and status only, 2-3 s; no lists                                   | Low               |
| T-09   | Crafted barcode injection                         | 8 Medium          | Allow-list pattern, maximum length, parameterised queries, output encoding            | Low               |
| T-10   | Rogue device submits scans                        | 6 Low             | Device enrolment by administrator; revocable credential                               | Low               |
| T-11   | Retries or offline replay create duplicates       | 9 Medium          | Idempotency and unique event IDs                                                      | Low               |
| T-12   | Cross-site scripting                              | 8 Medium          | Output encoding, CSP                                                                  | Low               |
| T-13   | Database exposed                                  | 10 Medium         | Private network, least privilege, encryption at rest                                  | Low               |
| T-14   | Ransomware on backups                             | 10 Medium         | Separate account, immutable copy, write-not-delete                                    | Low               |
| T-15   | Outage loses scans                                | 12 Medium         | Durable station queue with tamper-evident sync; UPS                                   | Low               |
| T-16   | Password guessing                                 | 6 Low             | Throttling and lockout                                                                | Low               |
| T-17   | Cloud console or secrets compromise               | 10 Medium         | Secrets vault, MFA on consoles, two named holders                                     | Low               |
| T-18   | Personal data in logs                             | 9 Medium          | IDs only; masked codes                                                                | Low               |
| T-19   | Vulnerable dependency (supply chain)              | 12 Medium         | Dependency and secret scanning; patch SLA                                             | Medium            |
| T-20   | Future API key leak                               | 10 Medium         | Phase two: scoped, rotated, revocable credentials                                     | Low               |
| T-21   | Departed staff keep access                        | 12 Medium         | Same-day deactivation; sessions end within 1 minute; quarterly access review          | Low               |
| T-22   | Center PC stolen                                  | 8 Medium          | Station holds only queue and minimal roster; full-disk encryption                     | Low               |
| T-23   | Data kept indefinitely                            | 12 Medium         | Retention schedule and purge jobs                                                     | Low               |

*\[Source: Track 19, page 13-16, Section Threat register T-01 to T-23\]*

Attack trees cover reading child data and falsifying attendance (scanning an absent child's worksheet, manual missed-scan entries, edits, direct database edits, using a colleague's account, audit edits); the response is to make each visible: manual entries flagged and reported, scans carry their method, audit append-only and hash-chained *\[Source: Track 19, page 11-13, Section Attack trees\]*.

# 7. Authentication

- NIST SP 800-63B-4: passwords at least 15 characters when password-only, 8 with MFA; breached-list check; no forced periodic change; paste allowed; Argon2id (bcrypt fallback); no security questions *\[Source: Track 19, page 16-19, Section Authentication\]*.

- MFA (TOTP or passkey): required at launch for HQ Administrator and Technical Administrator, and for exports and approvals of older corrections; optional for center staff at launch (DEC-008).

- Device authentication: per-station credential enrolled once, bound to one center, revocable.

# 8. Authorization

RBAC with center scope derived on the server from assignments, never from the request; hierarchical regions designed but enabled only if BKL confirms; ABAC not needed *\[Source: Track 19, page 16-19, Section RBAC\]*.

# 9. Role permissions

| **Role**                                  | **Description**                                                                                                     | **Type** | **Source**                                               |
|-------------------------------------------|---------------------------------------------------------------------------------------------------------------------|----------|----------------------------------------------------------|
| Student                                   | Child enrolled at a center who scans the worksheet code at the scanning station; never logs in.                     | Person   | *\[Source: Track 2, page 1, Section Executive summary\]* |
| Scanning Station                          | Device identity of the child-facing station; may only submit scans and report its status for its own center.        | Device   | *\[Source: Track 19, page 16, Section Authentication\]*  |
| Center Staff (Assistant)                  | Assistant who monitors attendance, helps children and records missed scans for today.                               | Person   | *\[Source: Track 14, page 22, Section Role matrix\]*     |
| Center Lead (Instructor / Center Manager) | Owner-instructor or center manager accountable for the center's attendance, corrections, students and exports.      | Person   | *\[Source: Track 19, page 19, Section Roles\]*           |
| HQ Viewer                                 | BKL head-office user who sees aggregates for assigned centers; enabled only if BKL approves.                        | Person   | *\[Source: Track 19, page 19, Section Roles\]*           |
| HQ Administrator                          | BKL head-office administrator for centers, users, credential rules, transfers and approvals of older corrections.   | Person   | *\[Source: Track 19, page 19, Section Roles\]*           |
| Technical Administrator (Nimikh)          | Nimikh support role for system status, devices and backups; no routine attendance edits; break-glass access logged. | Person   | *\[Source: Track 19, page 19, Section Roles\]*           |
| Auditor                                   | Read-only reviewer of reports and the audit log, if BKL appoints one.                                               | Person   | *\[Source: Track 19, page 19, Section Roles\]*           |

| **Capability**     | **Center Staff**           | **Center Lead**            | **HQ Viewer\*** | **HQ Admin**                     | **Technical Admin** | **Auditor**    |
|--------------------|----------------------------|----------------------------|-----------------|----------------------------------|---------------------|----------------|
| View history       | Own center, last 30 days   | Own center                 | \-              | All                              | Break-glass         | All (read)     |
| Manual missed scan | Own center, today, flagged | Yes                        | \-              | \-                               | \-                  | \-             |
| Correct            | Propose only               | Current and previous month | \-              | Approve older (different person) | \-                  | \-             |
| Students and codes | \-                         | Own center                 | \-              | Yes                              | \-                  | \-             |
| Export             | \-                         | Own center with MFA        | \-              | Yes with MFA                     | \-                  | Audit log only |
| Devices            | \-                         | Enrol/revoke own           | \-              | Yes                              | Diagnose            | \-             |
| Audit log          | \-                         | Own center                 | \-              | Yes                              | \-                  | All            |

*\*HQ Viewer aggregates only, if BKL approves. \[Source: Track 19, page 19-20, Section Matrix\]*

# 10. Center isolation

center_id on every business row; server-side scope check on every object; PostgreSQL row-level security as defence in depth; automated tests for every role x endpoint x own/other center with zero unexpected allows *\[Source: Track 19, page 44-46, Section Authorization matrix\]* *\[Source: Track 17, page 45-47, Section R-18\]*.

# 11. Encryption

TLS 1.2+ with HSTS; encryption at rest for the database, backups and exports; full-disk encryption on center PCs (important); no field-level encryption in phase one except code values and secrets *\[Source: Track 19, page 53-55, Section Decision G\]* *\[Source: Track 20, page 35-45, Section SEC-001, SEC-007\]*.

# 12. Session security

Secure, HttpOnly, SameSite cookies; CSRF protection; idle timeout 15 minutes for all roles and 12 h absolute; same-day deactivation ends sessions within 1 minute; browser password saving disabled on shared PCs *\[Source: Track 19, page 39-42, Section MVP controls\]* *\[Source: Track 20, page 35-45, Section SEC-003\]*.

# 13. API security

OWASP API Top 10 2023 controls, schema validation, idempotency, rate limits, access logging (DOC-015). Phase two: OAuth client credentials or signed keys, narrow scopes, 90-day rotation, summaries rather than raw timestamps *\[Source: Track 19, page 53-55, Section Decision I\]*.

# 14. Scanner/workstation security

- Scanner is treated as an untrusted keyboard: dedicated kiosk page, page-level capture, bursts ignored when an admin form has focus, strict allow-list *\[Source: Track 15, page 24-25, Section Security\]*.

- Separate OS accounts for kiosk and staff; no admin rights; screen lock 5 min on the staff account; supported OS with automatic updates and endpoint protection *\[Source: Track 19, page 16-19, Section Workstation\]*.

- Kiosk lock-down: no browser bar, desktop, shortcuts or exposed USB *\[Source: Track 3, page 18-19, Section Kiosk lock\]*.

| **ID**  | **Title**                                                                              | **Requirement**                                                                                                                                                                               | **Phase** | **Basis**            | **Related** | **Verification**             |
|---------|----------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------|----------------------|-------------|------------------------------|
| SEC-001 | Kiosk mode in a separate OS account                                                    | Kiosk mode in a separate OS account. Track 19 phase-one control 1 (Essential). *\[Source: Track 19, page 39-42, Section MVP control 1\]*                                                      | P1        | Research-recommended | FR-012      | Security test plan (DOC-040) |
| SEC-002 | Device credential limited to submit scan and status                                    | Device credential limited to submit scan and status. Track 19 phase-one control 2 (Essential). *\[Source: Track 19, page 39-42, Section MVP control 2\]*                                      | P1        | Research-recommended | FR-078      | Security test plan (DOC-040) |
| SEC-004 | Strict scan input validation                                                           | Strict scan input validation. Track 19 phase-one control 4 (Essential). *\[Source: Track 19, page 39-42, Section MVP control 4\]*                                                             | P1        | Research-recommended | FR-003      | Security test plan (DOC-040) |
| SEC-024 | Workstation baseline: supported OS, auto updates, endpoint protection, no admin rights | Workstation baseline: supported OS, auto updates, endpoint protection, no admin rights. Track 19 phase-one control 24 (Essential). *\[Source: Track 19, page 39-42, Section MVP control 24\]* | P1        | Research-recommended | \-          | Security test plan (DOC-040) |
| SEC-025 | Full-disk encryption on center PCs                                                     | Full-disk encryption on center PCs. Track 19 phase-one control 25 (Important). *\[Source: Track 19, page 39-42, Section MVP control 25\]*                                                     | P1P       | Research-recommended | \-          | Security test plan (DOC-040) |

# 15. Audit integrity

Append-only; database account has INSERT and SELECT only on audit tables; hash chain with daily digest copied off-system and verified daily; read-only for everyone including administrators; retention 5 years proposed (Track 19 cites the PDPA records duty) versus 3 years (Track 20), held open as OQ-016 *\[Source: Track 19, page 53-55, Section Decision F\]* *\[Source: Track 20, page 35-45, Section OBS-010\]* *\[Source: Track 14, page 22, Section Audit read-only\]*.

# 16. Backup security

Encrypted before leaving the server; separate account and provider; production can write but not delete; monthly isolated copy; restore first into an isolated network, verify the audit hash chain, rotate credentials *\[Source: Track 19, page 31-32, Section Backup\]*. Track 6 recommended the same minimisation and RBAC principles for any hosting choice *\[Source: Track 6, page 1, Section Global practices\]*.

# 17. Data retention

Legal obligation (to verify): keep personal data no longer than the purpose requires; retention rules not yet issued. Design recommendation: attendance 3 years online then archive (placeholder), audit at least 5 years pending counsel, rejected scans shorter; deletion requests anonymise (name removed, internal ID kept) unless counsel requires full deletion *\[Source: Track 17, page 34-36, Section Retention\]*.

# 18. Incident response

Detect and report within 1 h of noticing (center lead to BKL incident contact; alerts to Nimikh on-call); triage; contain; preserve evidence; investigate; recover; Nimikh informs BKL within 24 h of confirming a personal-data incident (recommended contract term); BKL as fiduciary decides Authority and guardian notices with counsel; review within 10 working days *\[Source: Track 19, page 42-44, Section Incident response\]*. Playbook: DOC-054.

# 19. Bangladesh legal considerations

Law names follow Track 25: Personal Data Protection Act 2026 (Act No. 63 of 2026), Cyber Security Act 2026, National Data Management Authority. All sources are secondary; section numbers are unverified; this is not legal advice *\[Source: Track 25, page 1-2, Section 2 Legal timeline\]*.

| **Topic**        | **Reported provision (to verify)**                                                                               | **Obligation or recommendation**         | **Source**                                             |
|------------------|------------------------------------------------------------------------------------------------------------------|------------------------------------------|--------------------------------------------------------|
| Child            | Under 18 (s.2(19))                                                                                               | Legal obligation                         | *\[Source: Track 19, page 32-37, Section Legal\]*      |
| Guardian consent | Parent or legal guardian consent (s.9)                                                                           | Legal obligation; who collects is OQ-029 |                                                        |
| Sensitive data   | Biometrics and certain identifiers (s.2(21)); whether the present list is 'precise location' is open             | Counsel question (OQ-030)                |                                                        |
| Security         | Appropriate measures incl. encryption, pseudonymisation (s.17)                                                   | Legal obligation                         |                                                        |
| Records          | Processing records at least 5 years (s.19)                                                                       | Legal obligation                         |                                                        |
| Breach           | Notify the Authority (s.20); timing by future rules                                                              | Legal obligation                         |                                                        |
| Transfers abroad | Classification and transfer rules (s.29); Feb 2026 amendment narrowed in-country copy to restricted data and CII | Counsel decides hosting (DEC-009)        | *\[Source: Track 25, page 3, Section G4\]*             |
| Cyber incidents  | Notify national CERT immediately (Cyber Security Act 2026, s.9(4) per Track 19's rendering)                      | Legal obligation; filer per contract     | *\[Source: Track 19, page 42-44, Section CERT\]*       |
| Penalties        | Fines up to BDT 25 lakh (BDT 50 lakh significant fiduciaries); ss.31-35 commence later                           | Context                                  |                                                        |
| Processor        | Written contract; fiduciary liable                                                                               | Legal obligation; DPA (DEP-014)          | *\[Source: Track 17, page 34-36, Section Processors\]* |

| **Requires Bangladesh legal counsel review:** Track 19 renders the cyber law as 'Cyber Suraksha Act 2026'; this set uses 'Cyber Security Act 2026' per Track 25 (CNF-02). Track 6's references to the Cyber Security Act 2023 and draft PDP law are outdated (CNF-05). |
|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|

# 20. International frameworks

Alignment without certification in phase one: NIST CSF 2.0, ISO/IEC 27001, NIST SP 800-63B-4, OWASP Top 10:2025 and ASVS 5.0 (L1 for all, L2 for authentication, session, access control and logging); UN CRC General Comment 25 and UNICEF guidance on children's data *\[Source: Track 19, page 37-39, Section Frameworks\]* *\[Source: Track 3, page 36-38, Section Sources\]* *\[Source: Track 20, page 35-45, Section SEC-009\]*.

# 21. Security acceptance criteria

| **\#** | **Given / When / Then**                                                                                     | **Test**               |
|--------|-------------------------------------------------------------------------------------------------------------|------------------------|
| SAC-01 | Given a Center Lead of center A, when they request a student of center B by ID, then 404 and an audit entry | TC-SEC-002             |
| SAC-02 | Given the station credential, when it calls any staff endpoint, then 403                                    | TC-CHD-010             |
| SAC-03 | Given a revoked code, when scanned, then no attendance and Ask-teacher                                      | TC-UNK-003, TC-SEC-004 |
| SAC-04 | Given a correction, when saved, then audit entry with before/after in the same transaction                  | TC-AUD-001             |
| SAC-05 | Given 15 min idle, then the staff session locks                                                             | TC-STF-007             |
| SAC-06 | Given the application DB role, when UPDATE or DELETE on the ledger, then failure                            | TC-AUD-002             |
| SAC-07 | Given a deactivated user, then sessions end within 1 minute                                                 | TC-SEC-007             |
| SAC-08 | Given a restore drill, then completion within RTO and the hash chain verifies                               | TC-BK-003, TC-AUD-003  |
| SAC-09 | Every export is logged; HQ admin MFA enforced                                                               | TC-RPT-004             |

*\[Source: Track 19, page 44-46, Section Acceptance criteria\]*

| **ID**  | **Title**                  | **Requirement**                                                                                                                                                                                                                                   | **Phase** | **Basis**            | **Related** | **Verification**             |
|---------|----------------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------|----------------------|-------------|------------------------------|
| SEC-035 | Guardian consent           | BKL (as data fiduciary, subject to counsel) collects guardian consent at enrollment; the system records the consent reference. *\[Source: Track 19, page 21-22, Section Consent\]* *\[Source: Track 25, page 1-2, Section Legal timeline\]*       | P1        | Research-recommended | FR-114      | Counsel sign-off; data check |
| SEC-036 | Transparency notice        | Bangla and English notice at each center and on the website (BKL responsibility). *\[Source: Track 19, page 21-22, Section Transparency notice\]*                                                                                                 | P1        | Research-recommended | \-          | Notice review                |
| SEC-037 | Data subject rights        | Access copies, correction within 30 days, erasure or anonymisation as counsel confirms. *\[Source: Track 19, page 21-22, Section Rights\]* *\[Source: Track 17, page 34-36, Section Law\]*                                                        | P1P       | Research-recommended | FR-113      | Request drill                |
| SEC-038 | No profiling or tracking   | No profiling, marketing, automated decisions or third-party tracking scripts. *\[Source: Track 19, page 21-22, Section No profiling\]* *\[Source: Track 20, page 35-45, Section PRV-003\]*                                                        | P1        | Research-recommended | \-          | Code review                  |
| SEC-039 | No biometrics or photos    | No face, fingerprint or photo processing in phase one. *\[Source: Track 19, page 21-22, Section No biometrics\]* *\[Source: Track 3, page 36-38, Section Leave out\]*                                                                             | P1        | Research-recommended | \-          | Design review                |
| SEC-040 | Data processing agreement  | Written BKL-Nimikh processor contract before any production data. *\[Source: Track 17, page 34-36, Section Processors\]* *\[Source: Track 18, page 1-2, Section Law\]*                                                                            | P1        | Research-recommended | \-          | Contract check               |
| SEC-041 | Hosting location approval  | Hosting region approved after counsel review; Bangladesh-hosted fallback priced. *\[Source: Track 25, page 3, Section G4 Hosting\]* *\[Source: Track 19, page 32-37, Section s.29\]*                                                              | P1        | Research-recommended | \-          | Counsel opinion              |
| SEC-042 | No production data in test | Development and staging use synthetic data only. *\[Source: Track 19, page 21-22, Section No production data in test\]* *\[Source: Track 22, page 4-5, Section Environments\]*                                                                    | P1        | Research-recommended | \-          | Environment audit            |
| SEC-043 | Present list exposure      | The present list is visible only to staff of that center; staff screens face away from the entrance; no printed lists left out. *\[Source: Track 19, page 1-2, Section Finding 3\]* *\[Source: Track 19, page 21-22, Section Exposure controls\]* | P1        | Research-recommended | FR-037      | Commissioning check          |
| SEC-044 | Incident notification      | Nimikh notifies BKL within 24 hours of confirming a personal-data incident; BKL decides Authority and guardian notices with counsel. *\[Source: Track 19, page 42-44, Section Incident response\]*                                                | P1        | Research-recommended | \-          | Tabletop exercise            |

# 22. Open questions affecting this document

These questions are tracked in DOC-030 and asked in DOC-032. Until BKL answers, the related items in this document stay provisional *\[Source: Track 25, page 4, Section 5 Open items\]*.

| **ID** | **Question**                                                                                                                                                | **Priority** | **Owner** | **Due**                           |
|--------|-------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------|-----------|-----------------------------------|
| OQ-010 | Who is the data fiduciary (BKL, franchisee or both), what guardian consent is needed, how is child attendance data classified, and may it be hosted abroad? | Critical     | BKL       | Before production data (Gate RG1) |
| OQ-016 | How long must attendance records, audit logs, rejected scans and backups be kept, and when are they deleted?                                                | High         | BKL       | Before production                 |
| OQ-029 | Do existing enrollment forms and notices cover digital attendance, and who collects new guardian consent if needed?                                         | Critical     | BKL       | Before production                 |
| OQ-030 | Is attendance recording 'monitoring' or 'profiling' of children under the law, and is the present list 'precise location' data?                             | High         | BKL       | Before production                 |
| OQ-031 | Does BKL or the BRAC/Kumon group have a hosting policy; must data stay in Bangladesh?                                                                       | Critical     | BKL       | End of design                     |
| OQ-034 | Who at BKL holds the sealed copy of the backup encryption key?                                                                                              | Medium       | BKL       | Before production                 |
| OQ-049 | Who are BKL's incident contacts and deputies, and who files CERT and Authority notices?                                                                     | Medium       | BKL       | Before production                 |

# References

| **Source** | **Title**                                                                                          | **Pages cited**                                                                                      | **Sections cited**                                                                                                                                                                                  |
|------------|----------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL brief  | Nimikh master brief, Part 1 (BKL's stated requirement)                                             | \-                                                                                                   | 2 Phase one scope                                                                                                                                                                                   |
| Track 2    | Stakeholder, User and Child Behaviour Research (Claude, 1 Dec 2026, 52 pp)                         | 1                                                                                                    | Engelmann et al.; Executive summary                                                                                                                                                                 |
| Track 3    | Child-Centric UX, Accessibility and Safeguarding Research (Claude, 1 Dec 2026, 43 pp)              | 2, 18-19, 20-22, 36-38                                                                               | Safeguarding; Finding 10; Lost/shared codes; Law provisions; Kiosk lock; Sources; Leave out                                                                                                         |
| Track 6    | Bangladesh Infrastructure, Hosting, Database and Compliance Research (Gemini, 31 Mar 2026, 24 pp)  | 1                                                                                                    | Global practices                                                                                                                                                                                    |
| Track 8    | Student Information and Enrollment Lifecycle Research (Claude, 1 Dec 2026, 51 pp)                  | 7-8, 50-51                                                                                           | Restricted; Privacy                                                                                                                                                                                 |
| Track 13   | Student-Facing UX and Interaction Design Research (Claude, 1 Dec 2026, 50 pp)                      | 36-38                                                                                                | AC-17, AC-18                                                                                                                                                                                        |
| Track 14   | Staff and Administrative UX Research (Claude, 1 Dec 2026, 44 pp)                                   | 22, 1-2                                                                                              | Thin student record; Role matrix; Audit read-only                                                                                                                                                   |
| Track 15   | Scanner and Device Integration Research (Claude, 1 Dec 2026, 40 pp)                                | 24-25                                                                                                | Security                                                                                                                                                                                            |
| Track 17   | Database, Data Architecture and Attendance Integrity Research (Claude, 1 Dec 2026, 58 pp)          | 34-36, 45-47                                                                                         | R-18; Retention; Processors; Law                                                                                                                                                                    |
| Track 18   | API and Future IMS Integration Research (Claude, 1 Dec 2026, 45 pp)                                | 1-2                                                                                                  | Law                                                                                                                                                                                                 |
| Track 19   | Security, Privacy and Threat-Model Research (Claude, 1 Dec 2026, 55 pp)                            | 16, 19, 1-2, 4-5, 11-13, 13-16, 16-19, 19-20, 21-22, 31-32, 32-37, 37-39, 39-42, 42-44, 44-46, 53-55 | Classification; Exec; Exposure controls; Child privacy; Threat register T-01 to T-23; Attack trees; Authentication; RBAC; Roles; Matrix; Authorization matrix; Decision G; MVP controls; Decision I |
| Track 20   | Non-Functional Requirements and Reliability Research (Claude, 1 Dec 2026, 57 pp)                   | 1-2, 35-45                                                                                           | Executive summary; SEC-001, SEC-007; SEC-003; OBS-010; SEC-009; PRV-003                                                                                                                             |
| Track 22   | DevOps, Monitoring, Backup and Support Research (Claude, 1 Dec 2026, 40 pp)                        | 4-5                                                                                                  | Environments                                                                                                                                                                                        |
| Track 25   | Master Research Audit, Conflict Resolution and Updated Fact Corrections (Claude, 1 Dec 2026, 5 pp) | 3, 4, 1-2                                                                                            | 6 Rules for the documents; 2 Legal timeline; G4; Legal timeline; G4 Hosting; 5 Open items                                                                                                           |

Research tracks are held in the project's Google Drive folder 'research files'. Track 25 (Master Research Audit) takes precedence over Tracks 1-24 where they conflict; the conflict resolutions applied in this set are listed in DOC-030 and BKL-QA-001.

# Glossary

| **Term**                            | **Definition**                                                                                                                   | **Source**                         |
|-------------------------------------|----------------------------------------------------------------------------------------------------------------------------------|------------------------------------|
| BKL                                 | BRAC Kumon Limited.                                                                                                              | Brief Part 7                       |
| IMS                                 | BKL's existing internal student management system.                                                                               | Brief Part 7                       |
| Attendance System                   | The proposed standalone BKL Student Attendance System.                                                                           | Brief Part 7                       |
| Student                             | Child enrolled in a relevant Kumon center or program.                                                                            | Brief Part 7                       |
| Center                              | BKL/Kumon educational center. Spelled 'center' throughout (Track 25 naming rule).                                                | Brief Part 7; Track 25 s.6         |
| Check-out / Departure               | Validated event that closes an attendance session.                                                                               | Brief Part 7                       |
| Scanner                             | Physical hardware used to read the worksheet identifier.                                                                         | Brief Part 7                       |
| Standalone                          | No IMS or other BKL-system connectivity in phase one. A centrally hosted service is still standalone.                            | Brief Part 7; Track 7 CF-01        |
| Worksheet code / identifier         | The machine-readable code presented at the scanner. Its real format and meaning on BKL worksheets is unverified (OQ-001).        | Track 25 B1; Track 15 p.3-4        |
| Attendance event                    | Validated arrival or departure derived from a scan or a staff entry.                                                             | Track 17 p.6-10                    |
| Open / Closed / Incomplete / Voided | The four session states. Incomplete = no departure by day close; Voided = cancelled by correction.                               | Track 9 p.24-26                    |
| Scanning station                    | Child-facing kiosk: a Chromium browser app in full-screen kiosk mode on a center PC with a USB scanner.                          | Track 16 p.14; Track 13 p.1        |
| Outbox (station)                    | Durable local queue of scan events on the station, kept until the server acknowledges them.                                      | Track 16 p.22-23; Track 20 p.15-17 |
| RPO / RTO                           | Recovery point objective (how much data may be lost) and recovery time objective (how long until service returns).               | Track 22 p.34 (NIST)               |
| PDPA 2026                           | Personal Data Protection Act 2026 (Act No. 63 of 2026), Bangladesh. Section numbers are 'to verify' and require counsel review.  | Track 25 s.2 and s.6               |
| Cyber Security Act 2026             | Bangladesh cyber-security statute named per Track 25 (Track 19 renders it 'Cyber Suraksha Act 2026, Act No. 81').                | Track 25 s.2; Track 19 p.32-37     |
| National Data Management Authority  | Regulator named in Track 25 for data-protection enforcement (not yet operational per Tracks 3 and 17).                           | Track 25 s.6                       |
| Data fiduciary / processor          | Under PDPA 2026, the controller of personal data (likely BKL and/or franchisee) and the party processing on its behalf (Nimikh). | Track 19 p.32-37; Track 17 p.34-36 |
| HQ                                  | BKL head office.                                                                                                                 | Track 19 p.19                      |
| Franchisee / owner-instructor       | Owner who runs a franchised center day to day and usually acts as instructor.                                                    | Track 23 p.3; Track 8 p.2          |
| Pilot                               | Gated live trial at one or more centers alongside the paper record book for at least one full calendar month.                    | Track 23 p.10-11; Track 21 p.44-45 |
| SSE                                 | Server-Sent Events, the recommended live-update channel to staff screens, with polling fallback.                                 | Track 16 p.17                      |
| ASVS                                | OWASP Application Security Verification Standard (version 5.0).                                                                  | Track 19 p.37-39; Track 20 p.35-45 |
