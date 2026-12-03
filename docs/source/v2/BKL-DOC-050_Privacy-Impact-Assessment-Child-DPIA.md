<!-- SOURCE: BKL-DOC-050_Privacy-Impact-Assessment-Child-DPIA.docx | Drive ID: 14j1_WiOOMA0KM-58KV89FEpMiO0eJ13J | Link: https://drive.google.com/file/d/14j1_WiOOMA0KM-58KV89FEpMiO0eJ13J/view | Converted: mechanical (pandoc docx->gfm) -->

**BKL STUDENT ATTENDANCE SYSTEM**

**Privacy Impact Assessment and Child Data Protection Impact Assessment**

BKL-DOC-050

*Assesses privacy risks to children and records mitigations; legal conclusions require counsel review.*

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

| Document ID                        | BKL-DOC-050                                                                                                                             |
|------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------|
| Title                              | Privacy Impact Assessment and Child Data Protection Impact Assessment                                                                   |
| Version                            | 1.0                                                                                                                                     |
| Status                             | Issued for BKL review                                                                                                                   |
| Prepared by                        | Nimikh (founder: Mohiuddin)                                                                                                             |
| Prepared for                       | BRAC Kumon Limited (BKL)                                                                                                                |
| Project                            | BKL Student Attendance System                                                                                                           |
| Date                               | 1 December 2026                                                                                                                         |
| Document owner (role)              | Nimikh Privacy Architect with BKL legal counsel                                                                                         |
| Intended audience                  | BKL management and legal counsel                                                                                                        |
| Confidentiality                    | Confidential - BKL and Nimikh                                                                                                           |
| Approval status                    | Not yet approved by BKL                                                                                                                 |
| Research tracks (required mapping) | Track 2, Track 3, Track 6, Track 8, Track 17, Track 19, Track 20, Track 25. Track 25 (audit) overrides Tracks 1-24 where they conflict. |
| Related documents                  | BKL-DOC-014, BKL-DOC-017, BKL-DOC-030, BKL-DOC-032, BKL-DOC-041, BKL-DOC-046, BKL-DOC-054                                               |
| File names                         | BKL-DOC-050_Privacy-Impact-Assessment-Child-DPIA.docx and BKL-DOC-050_Privacy-Impact-Assessment-Child-DPIA.pdf                          |

## Revision history

| **Version** | **Date**        | **Change**                                                                                                          | **Author** |
|-------------|-----------------|---------------------------------------------------------------------------------------------------------------------|------------|
| 1.0         | 1 December 2026 | Initial issue of the v2 documentation set, written from scratch from research Tracks 1-25 (Track 25 audit applied). | Nimikh     |

## Approval

| **Approval role**     | **Person or role**                              | **Status**                          |
|-----------------------|-------------------------------------------------|-------------------------------------|
| Nimikh document owner | Nimikh Privacy Architect with BKL legal counsel | Prepared - internal review complete |
| Nimikh founder        | Mohiuddin                                       | Pending sign-off                    |
| BKL approver          | Named by BKL                                    | Not yet approved by BKL             |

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

**2. Why a child-focused assessment is needed**

**3. Legal and child-rights frame (to verify)**

**4. Description of the processing**

**5. Roles: fiduciary, processor and sub-processors**

**6. Data inventory**

**7. Data not collected in phase one**

**8. Data flows**

**9. Transfer and hosting location**

**10. Necessity and proportionality**

**11. Consultation**

**12. Risk assessment**

**13. Data subject rights**

**14. Retention**

**15. Security measures (summary)**

**16. Best interests of the child**

**17. Privacy notice outline**

**18. Questions for counsel**

**19. Residual risk and sign-off**

**20. Review triggers and review log**

**21. Open questions affecting this document**

**References**

**Glossary**

# 1. Purpose, scope and how to read this document

**Purpose.** Assesses privacy risks to children and records mitigations; legal conclusions require counsel review. This document is part of the BKL Documentation Set v2, written from scratch from the 25 research tracks; Track 25 (Master Research Audit) overrides Tracks 1-24 wherever they conflict *\[Source: Track 25, page 4, Section 6 Rules for the documents\]*.

**Scope.** A privacy impact assessment of the phase-one system with a specific focus on children (a child data protection impact assessment). It describes the processing, the data, the flows and transfers, tests necessity and proportionality, assesses risks to children and other people, records mitigations and residual risk, and lists the questions counsel must answer before production data is loaded. DOC-017 specifies the security and privacy **controls**; this document assesses the **risks to the people** whose data is processed and whether the controls are enough.

**Audience.** BKL management and legal counsel. **Owner role.** Nimikh Privacy Architect with BKL legal counsel.

| **Category**                 | **How it is used in this document**                                                                                                                                              |
|------------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL-confirmed                | Stated in BKL's requirement (the brief). Example: standalone in phase one with no IMS connection *\[Source: BKL brief (Nimikh master brief Part 1), Section 2 Phase one scope\]* |
| Research-recommended         | Supported by the tracks and proposed by Nimikh; needs BKL approval before it becomes a requirement.                                                                              |
| Assumption                   | Unapproved premise used for planning; listed with an owner and validation step in DOC-030.                                                                                       |
| Provisional                  | A number (window, target, threshold) used for design and testing until BKL or pilot data confirms it *\[Source: Track 20, page 1-2, Section Executive summary\]*.                |
| Legal obligation (to verify) | A duty reported in the research for the Personal Data Protection Act 2026 (Act No. 63 of 2026); section numbers unverified; Requires Bangladesh legal counsel review.            |
| Design recommendation        | A measure Nimikh proposes because the research supports it; not a legal requirement.                                                                                             |

| **Status:** Draft for discussion. Requires Bangladesh legal counsel review. This is not legal advice. No consultation with guardians, children or BKL staff has taken place yet; the risk ratings are Nimikh's assessment from desk research and must be reviewed with BKL and counsel *\[Source: Track 25, page 1-2, Section 2 Legal timeline\]*. |
|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|

# 2. Why a child-focused assessment is needed

The system holds a live record of where identifiable children are; Track 19 treats security and privacy as launch requirements because the data is children's personal data under the PDPA 2026 *\[Source: Track 19, page 1-2, Section Executive summary\]*. The users at the station are children from about age 4, many of them pre-readers, and BKL's website groups learners as 4-5, 6-12 and 12+ *\[Source: Track 2, page 1, Section BKL facts\]* *\[Source: Track 3, page 2, Section Finding 2\]*. Children aged 5 behave differently when peers watch, so what a shared screen shows is a privacy question as well as a design one *\[Source: Track 2, page 1, Section Engelmann et al. 2012\]*.

# 3. Legal and child-rights frame (to verify)

| **Instrument**                                         | **Reported provision**                                                                                                                              | **What it means for this system**                                                                           | **Type**                                   | **Source**                                                                                                    |
|--------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------|--------------------------------------------|---------------------------------------------------------------------------------------------------------------|
| Personal Data Protection Act 2026 (Act No. 63 of 2026) | Passed April 2026, deemed in force from 6 Nov 2025; s.23 and ss.31-35 commence later by notification; rules and regulations not yet issued          | Duties bind now; fines wait for notification                                                                | Legal obligation (to verify)               | *\[Source: Track 19, page 32-37, Section Legal\]* *\[Source: Track 25, page 1-2, Section 2 Legal timeline\]*  |
| PDPA 2026 s.2(19), s.9                                 | Child means under 18; parent or legal guardian consent                                                                                              | Consent reference per student; who collects consent is OQ-029                                               | Legal obligation (to verify)               | *\[Source: Track 8, page 1, Section PDPA 2026\]* *\[Source: Track 19, page 21-22, Section Child privacy\]*    |
| PDPA 2026 s.2(21)                                      | Sensitive data includes biometrics; whether real-time location covers the present list is unclear                                                   | No biometrics or photos; counsel question on the present list (OQ-030)                                      | Legal obligation (to verify)               | *\[Source: Track 19, page 32-37, Section Counsel questions\]*                                                 |
| PDPA 2026 ss.10-14                                     | Access, correction within 30 days, erasure and propagation                                                                                          | Rights procedure below                                                                                      | Legal obligation (to verify)               | *\[Source: Track 19, page 21-22, Section Rights\]*                                                            |
| PDPA 2026 s.15                                         | Notice at or before collection, in Bangla and English at each center and on the website                                                             | Notice outline below                                                                                        | Legal obligation (to verify)               | *\[Source: Track 19, page 21-22, Section Transparency\]* *\[Source: Track 3, page 20-22, Section Notice\]*    |
| PDPA 2026 ss.17-20                                     | Security; retention no longer than the purpose; records of processing at least 5 years; breach notice to the Authority                              | DOC-017 controls; retention schedule; incident playbook DOC-054                                             | Legal obligation (to verify)               | *\[Source: Track 19, page 32-37, Section Key sections\]*                                                      |
| PDPA 2026 s.22                                         | Data protection plan (as listed by Track 19)                                                                                                        | Whether a formal impact assessment is mandated is a counsel question; this DPIA is good practice either way | Counsel question                           | *\[Source: Track 19, page 32-37, Section Key sections\]*                                                      |
| PDPA 2026 s.29                                         | Data classification; transfer abroad with consent or contract and only to destinations with suitable protection; large sensitive transfers notified | Hosting abroad needs counsel sign-off and disclosure                                                        | Legal obligation (to verify)               | *\[Source: Track 19, page 32-37, Section s.29(3), (4), (6)\]*                                                 |
| Cyber Security Act 2026                                | Notify the national CERT immediately of a cyber incident (s.9(4) as rendered by Track 19)                                                           | Who files is set in the contract (DOC-054)                                                                  | Legal obligation (to verify)               | *\[Source: Track 19, page 42-44, Section CERT\]* *\[Source: Track 25, page 4, Section Names\]*                |
| UN CRC General Comment 25                              | Privacy of children in the digital environment; least intrusive means                                                                               | Scan-only presence record; no biometrics or location                                                        | Design recommendation (child-rights basis) | *\[Source: Track 3, page 18-19, Section GC25 para 75\]* *\[Source: Track 3, page 5-6, Section Principle P5\]* |

Track 17 reports from secondary summaries that processors need a written contract and the fiduciary remains liable, that correction is due within 30 days with written reasons for refusal, and that an internal 72-hour breach target is good practice while the Authority's timing awaits regulations *\[Source: Track 17, page 34-36, Section Law\]*. Track 3 notes that a ban on profiling and targeted advertising of children was reported for the 2025 draft only and is not confirmed in the final Act *\[Source: Track 3, page 20-22, Section Law provisions\]*.

# 4. Description of the processing

| **Nature**          | A child holds an opaque code under a fixed scanner; the station records an arrival or departure event; the central service derives visits, presence and durations; staff view their own center, correct records with reasons and export a monthly per-student summary used for the AB Report. Every change is audited *\[Source: Track 17, page 1-2, Section Four layers\]*. |
|---------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Scope**           | 38 centers and over 10,000 learners as of July 2026 (learners may be subject enrollments); the system is sized for at least 50 centers *\[Source: Track 25, page 2-3, Section C3 Size\]*. Students attend about twice a week *\[Source: Track 2, page 1, Section BKL facts\]*.                                                                                               |
| **Context**         | Centers are mostly franchised; franchisees own and operate them and may hire assistants, so who may create, change or export data is a governance and legal question *\[Source: Track 8, page 1, Section Franchises\]* *\[Source: Track 19, page 2, Section BKL facts\]*.                                                                                                    |
| **Purposes**        | Record arrival and departure; show staff who is present; calculate stay duration; keep history; support the monthly AB Report step; support corrections with an audit trail.                                                                                                                                                                                                 |
| **Not purposes**    | Profiling, ranking or marketing; automated decisions about a child; parent notifications; confirming safe pick-up *\[Source: Track 3, page 2, Section Finding 10\]* *\[Source: Track 2, page 49-52, Section Decisions: privacy\]*.                                                                                                                                           |
| **People affected** | Children (students), their guardians (indirectly), center staff and HQ staff (as users whose actions are logged).                                                                                                                                                                                                                                                            |

# 5. Roles: fiduciary, processor and sub-processors

| **Party**                                              | **Role (provisional)**                                                                     | **Basis**                                                                                                  | **Open point**                                   |
|--------------------------------------------------------|--------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------|--------------------------------------------------|
| BKL (and/or franchisee)                                | Data fiduciary: decides purposes, retention, consent and notices                           | *\[Source: Track 19, page 1-2, Section Decisions\]* *\[Source: Track 17, page 34-36, Section Processors\]* | BKL, franchisee or both: OQ-010                  |
| Nimikh                                                 | Processor: builds, hosts and supports the system under a written data processing agreement | *\[Source: Track 17, page 34-36, Section Processors\]* *\[Source: Track 19, page 47-48, Section RACI\]*    | DPA drafted by Nimikh, approved by BKL (DEP-014) |
| Hosting provider (provisional: DigitalOcean Singapore) | Sub-processor: infrastructure                                                              | DEC-009 *\[Source: Track 25, page 3, Section G4\]*                                                         | Counsel on transfer abroad (OQ-031)              |
| Second backup provider                                 | Sub-processor: encrypted backup storage                                                    | DEC-011 *\[Source: Track 19, page 31-32, Section Backup\]*                                                 | Provider named in the DPA                        |

# 6. Data inventory

| **Data item**                                                   | **Class (provisional)** | **Source**              | **Why needed**                               | **Shown where**                      | **Source in research**                                                                                          |
|-----------------------------------------------------------------|-------------------------|-------------------------|----------------------------------------------|--------------------------------------|-----------------------------------------------------------------------------------------------------------------|
| Internal student ID (UUID; never on worksheets; never reused)   | Confidential - child    | System                  | Stable key; IMS-ready without using names    | Staff (not the child screen)         | *\[Source: Track 8, page 6-7, Section Mandatory 1\]*                                                            |
| Name (Bangla and/or English as entered)                         | Confidential - child    | Enrollment / import     | Identify the student to staff                | Staff screens                        | *\[Source: Track 8, page 6-7, Section Mandatory 2\]*                                                            |
| Short display name (optional)                                   | Confidential - child    | Enrollment              | Greeting on the station, if BKL allows       | Station about 3 s                    | *\[Source: Track 8, page 6-7, Section Optional\]* *\[Source: Track 13, page 36-38, Section AC-18\]*             |
| Home center (effective-dated assignment)                        | Confidential - child    | Enrollment              | Center scoping                               | Staff                                | *\[Source: Track 8, page 6-7, Section Mandatory 3\]*                                                            |
| Program enrollment(s) with start date                           | Confidential - child    | Enrollment              | Active-student check; AB Report              | Staff                                | *\[Source: Track 8, page 6-7, Section Mandatory 4\]*                                                            |
| Status (Active, Inactive, Withdrawn; Merged system-only)        | Confidential - child    | Staff                   | Only Active students accept a scan           | Staff                                | *\[Source: Track 8, page 12-14, Section Status lifecycle\]*                                                     |
| Scan credential (opaque code value)                             | Restricted              | Issued by system or BKL | Identify the child at the station            | Never displayed in full              | *\[Source: Track 19, page 4-5, Section Asset register\]* *\[Source: Track 19, page 21-22, Section Identifier\]* |
| Record provenance (created by/at, source)                       | Confidential            | System                  | Accountability                               | Staff with audit rights              | *\[Source: Track 8, page 6-7, Section Mandatory 7\]*                                                            |
| Consent basis reference (where BKL holds the signed form)       | Confidential - child    | Enrollment              | Show consent exists without storing the form | Staff                                | *\[Source: Track 8, page 6-7, Section Mandatory 8\]*                                                            |
| Optional BKL/IMS student number (external identifier)           | Confidential - child    | BKL                     | Future IMS matching                          | Staff                                | *\[Source: Track 8, page 6-7, Section Optional\]*                                                               |
| Raw scans including rejected ones; arrival and departure events | Confidential - child    | Station                 | Evidence ledger                              | Staff                                | *\[Source: Track 17, page 6-10, Section Entities\]*                                                             |
| Visits (sessions), durations, presence                          | Confidential - child    | Derived                 | Present list, history, summary               | Staff                                | *\[Source: Track 17, page 6-10, Section Session\]*                                                              |
| Corrections (reason, note, staff, approval)                     | Confidential            | Staff                   | Accountable changes                          | Staff with rights                    | *\[Source: Track 17, page 6-10, Section Correction\]*                                                           |
| Audit events; export log                                        | Confidential            | System                  | Accountability; breach investigation         | Auditor, HQ Admin, Center Lead (own) | *\[Source: Track 19, page 4-5, Section Classification\]*                                                        |
| Staff accounts and roles                                        | Confidential            | HQ Admin                | Access control                               | Admins                               | *\[Source: Track 19, page 4-5, Section Classification\]*                                                        |
| Device records, heartbeat, clock offset                         | Internal                | System                  | Operations                                   | Staff, Technical Admin               | *\[Source: Track 17, page 6-10, Section Device\]*                                                               |

*Classes are the provisional mapping to PDPA s.29 classes (to verify) \[Source: Track 19, page 4-5, Section Classification\]*

# 7. Data not collected in phase one

Photographs (biometric if used for face matching), fingerprint or face templates, birth registration or guardian NID numbers, passport, religion, ethnicity, health or disability information, home address or real-time location, fee or payment status, and free-text behaviour notes are restricted in phase one; guardian name and mobile, date of birth, school grade and Kumon level are optional later items only if BKL names a purpose *\[Source: Track 8, page 7-8, Section Restricted P1\]* *\[Source: Track 8, page 50-51, Section Privacy\]*. This matches DEC-016 and Track 2's recommendation of no photos, biometrics, date of birth or parent data in phase one *\[Source: Track 2, page 49-52, Section Privacy\]*.

# 8. Data flows

<img src="media/image1.png" style="width:9.44882in;height:4.8623in" />

*Figure 1. Personal-data flows in phase one.*

The station's offline queue holds codes and times, not names; the minimal roster cache (code to short display name) exists only so the station can respond while offline, and the server decides finally *\[Source: Track 16, page 22-23, Section Offline sync\]* *\[Source: Track 16, page 19-21, Section Security\]*. Track 6 adds that any offline cache must be encrypted *\[Source: Track 6, page 2, Section Connectivity\]*.

# 9. Transfer and hosting location

No hyperscaler public cloud region exists inside Bangladesh (AWS, Google Cloud, Azure, DigitalOcean, Hetzner); Singapore or Mumbai are the low-latency options *\[Source: Track 6, page 1, Section Executive summary\]*. In January 2026 Bangladesh had no direct cloud on-ramps and traffic already left the country through submarine links *\[Source: Track 16, page 21-22, Section Hosting\]*. The February 2026 amendment narrowed the in-country copy rule to critical information infrastructure and 'restricted' personal data; whether children's attendance data is restricted is unconfirmed, so hosting in Singapore (or Mumbai/Bangalore) is provisional with a Bangladesh-hosted fallback priced in *\[Source: Track 25, page 3, Section G4 Hosting abroad\]*. Track 17 recommends Bangladesh hosting by default unless counsel confirms otherwise, which is why, although Track 25 governs the provisional choice, counsel sign-off is a precondition for loading production data (PRV-007) *\[Source: Track 17, page 45-47, Section R-15\]* *\[Source: Track 20, page 35-45, Section PRV-007\]*.

# 10. Necessity and proportionality

| **Design choice**                                              | **Purpose served**                | **More intrusive alternative rejected**        | **Why**                                                                                                                           | **Source**                                                                                                      |
|----------------------------------------------------------------|-----------------------------------|------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------|
| Opaque random code read by a fixed scanner                     | Identify the child for attendance | Fingerprint or face recognition                | Biometrics are sensitive data; least intrusive means; BD vendors offer biometric attendance but it is not needed for this purpose | *\[Source: Track 3, page 5-6, Section Rejects\]* *\[Source: Track 4, page 1, Section BD market\]*               |
| Result family and optional short display name only             | Child knows the scan worked       | Full name, photo or list of recent scans       | Shared screen is a privacy surface; peers watch                                                                                   | *\[Source: Track 3, page 18-19, Section Confirmation methods\]* *\[Source: Track 13, page 1, Section Privacy\]* |
| Present list on staff screens only                             | Staff know who is in the center   | Public 'who is here' display or rolling banner | Physical safety of children                                                                                                       | *\[Source: Track 19, page 1-2, Section Finding 3\]*                                                             |
| Center staff see own-center history (30 days for Center Staff) | Daily operations                  | Network-wide visibility                        | Center scoping is the core access rule                                                                                            | *\[Source: Track 19, page 19-20, Section Matrix\]*                                                              |
| Visit-level attendance (DEC-018)                               | AB Report aid                     | Subject-level timing per worksheet             | Collect less until BKL shows a need (OQ-011)                                                                                      | *\[Source: Track 8, page 12, Section Attendance unit\]*                                                         |
| No parent notifications or portal in phase one                 | \-                                | SMS on arrival and departure                   | Notifications could imply safe pick-up; consent and cost questions                                                                | *\[Source: Track 3, page 36-38, Section Leave out P1\]*                                                         |
| Consent reference, not a scanned consent form                  | Show consent exists               | Upload of signed forms                         | Minimisation                                                                                                                      | *\[Source: Track 8, page 6-7, Section Consent basis\]*                                                          |

# 11. Consultation

Planned, not yet done. The assessment should be reviewed with: BKL as fiduciary and its counsel; franchise owners and instructors (who collect consent and operate the station); guardians, through the notice and enrollment process; children, indirectly through the child usability rounds with guardian permission and child assent (DOC-041); and Bangladeshi educators for any personal-symbol set *\[Source: Track 3, page 18-19, Section Symbols reviewed by BD educators\]* *\[Source: Track 2, page 49-52, Section Questions for BKL\]*. Each consultation is recorded in the review log at the end of this document.

# 12. Risk assessment

Likelihood and severity are judged for the people affected, mainly children. Where Track 19 scored a matching threat (likelihood x impact, 15 or more = High), the score is shown; other ratings are Nimikh's assessment. Residual ratings assume the listed controls are built and tested.

| **ID** | **Risk to people**                                                                                                                  | **Evidence**                                                                                                                | **Inherent**             | **Controls (see DOC-017)**                                                                                                                                                                                      | **Residual**                       | **Owner**                     |
|--------|-------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------|--------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------|-------------------------------|
| R-P01  | The present list (who is in the center now) is seen by someone who should not see it; it reveals where identifiable children are    | *\[Source: Track 19, page 1-2, Section Finding 3\]*                                                                         | High (Nimikh assessment) | Present list on staff screens only, own center only; never on the child screen; staff screen faces away from the entrance; auto-lock and hide; no printed present lists left out (DOC-017; RR-26)               | Low                                | Nimikh build; center practice |
| R-P02  | The child screen reveals a child's identity, routine or status to other children and adults at the door                             | *\[Source: Track 19, page 13-16, Section T-08 (12, Medium)\]* *\[Source: Track 2, page 1, Section Engelmann et al. 2012\]*  | Medium (T-08 scored 12)  | Result family plus, only if BKL allows, a short display name for about 3 s; never surnames, IDs, times, durations, history or lists (PRV-001, UX-005); OQ-021 decides generic, symbol or short name             | Low                                | BKL decision; Nimikh build    |
| R-P03  | A friend or sibling scans another child's worksheet, or a found or photographed code is used, creating a false record about a child | *\[Source: Track 19, page 13-16, Section T-07 (8)\]* *\[Source: Track 3, page 18-19, Section Lost/shared codes\]*           | Medium                   | Opaque random codes (at least 64 bits) that reveal nothing; revoke and reissue; staff reconciliation and missing-check-out reports; accepted residual risk in Track 19                                          | Medium (accepted)                  | BKL and centers               |
| R-P04  | More child data is collected than the purpose needs                                                                                 | *\[Source: Track 17, page 45-47, Section R-13 (M/H)\]* *\[Source: Track 8, page 7-8, Section Restricted\]*                  | Medium                   | Minimum field set (DEC-016); import template carries no optional sensitive columns (DOC-046); new fields only through change control and a DPIA review                                                          | Low                                | BKL (fields); Nimikh          |
| R-P05  | Data is kept longer than the purpose requires                                                                                       | *\[Source: Track 19, page 13-16, Section T-23 (12)\]* *\[Source: Track 17, page 45-47, Section R-14 (M/M)\]*                | Medium                   | BKL-approved retention schedule with purge and anonymisation jobs (PRV-005); placeholder 3 years online (ASM-028) until BKL decides (OQ-016)                                                                    | Medium until BKL sets the schedule | BKL                           |
| R-P06  | Staff of one center read or change another center's children by changing an ID in a request                                         | *\[Source: Track 19, page 13-16, Section T-01 (20, High)\]* *\[Source: Track 17, page 45-47, Section R-18\]*                | High (T-01 scored 20)    | Allowed centers derived on the server; deny by default; PostgreSQL row-level security; role x endpoint x own/other center tests on every build with zero unexpected allows                                      | Low                                | Nimikh                        |
| R-P07  | An export is shared through messaging apps or USB and leaks children's data                                                         | *\[Source: Track 19, page 13-16, Section T-03 (15, High)\]*                                                                 | High (T-03 scored 15)    | Separate export permission; own center and date range only; MFA; every export logged; minimum fields; files expire (RR-24, RR-25)                                                                               | Medium                             | BKL (who may export); Nimikh  |
| R-P08  | The central database, cloud console or staff credentials are compromised                                                            | *\[Source: Track 19, page 13-16, Section T-04 (16), T-13 (10), T-17 (10)\]*                                                 | Medium-High              | Individual accounts; MFA for HQ and technical administrators and exports; private database network; encryption at rest; secrets vault; named console accounts with MFA (DOC-017)                                | Low-Medium                         | Nimikh                        |
| R-P09  | A center PC is stolen with queued scans on it                                                                                       | *\[Source: Track 19, page 13-16, Section T-22 (8)\]* *\[Source: Track 16, page 19-21, Section Security\]*                   | Low-Medium               | The station queue holds codes and times, not names; device credential revoked remotely; full-disk encryption recommended; encrypted local cache if offline roster is used                                       | Low                                | Center (device); Nimikh       |
| R-P10  | Hosting outside Bangladesh is not permitted for this data class                                                                     | *\[Source: Track 17, page 45-47, Section R-15 (M/H)\]* *\[Source: Track 25, page 3, Section G4 Hosting abroad\]*            | Medium                   | Counsel opinion before production data (PRV-007); Singapore provisional with a Bangladesh-hosted fallback priced; disclosure in the notice if hosted abroad                                                     | Open: depends on counsel           | BKL with counsel              |
| R-P11  | Guardians read a departure record as proof that a child was safely handed over                                                      | *\[Source: Track 3, page 2, Section Finding 10\]*                                                                           | Medium                   | Notice, training and reports state that a departure record is not a pick-up or safe-handover confirmation (OQ-040); no parent notifications in phase one                                                        | Low if BKL accepts                 | BKL                           |
| R-P12  | Attendance data is used to monitor or profile individual children beyond the attendance purpose                                     | *\[Source: Track 2, page 1, Section Law note\]* *\[Source: Track 18, page 25-27, Section Privacy\]*                         | Medium                   | No analytics on individual behaviour, no rankings, no attendance-rate or learning-time metrics, no third-party tracking (PRV-003); whether attendance is 'monitoring' under the Act is OQ-030                   | Medium until counsel answers       | BKL with counsel              |
| R-P13  | A child is recorded without valid guardian consent                                                                                  | *\[Source: Track 8, page 6-7, Section Consent basis\]* *\[Source: Track 19, page 21-22, Section Consent\]*                  | Medium                   | Consent reference per student; optional rule that no code is scannable without it (PRV-002, if BKL approves); missing-consent report (RR-30); who collects new consent is OQ-029                                | Medium                             | BKL and centers               |
| R-P14  | A guardian's erasure request conflicts with the append-only ledger and backups                                                      | *\[Source: Track 17, page 34-36, Section Retention\]* *\[Source: Track 19, page 21-22, Section Erasure\]*                   | Medium                   | Anonymise (name removed, internal ID kept) unless counsel requires full deletion; propagate to replicas, caches and test copies; backups age out on their retention cycle                                       | Medium (counsel)                   | BKL decides; Nimikh executes  |
| R-P15  | Names or full codes appear in technical logs or error pages                                                                         | *\[Source: Track 19, page 13-16, Section T-18 (9)\]*                                                                        | Medium                   | Logs carry IDs only; codes masked; no stack traces in responses (RFC 9457); log sampling review (PRV-004)                                                                                                       | Low                                | Nimikh                        |
| R-P16  | Usability research with children exposes them to harm, pressure or recording without permission                                     | *\[Source: Track 2, page 49-52, Section Usability tests\]* *\[Source: Track 3, page 36-38, Section Sources: UNICEF, ERIC\]* | Medium                   | Written guardian permission in Bangla and English; the child's own assent and right to stop; participant codes, never names; test codes, not real ones; video only with agreement and a deletion date (DOC-041) | Low                                | BKL and Nimikh                |
| R-P17  | Staff record false attendance (manual entries or edits) about a child                                                               | *\[Source: Track 19, page 11-13, Section Attack tree B\]* *\[Source: Track 19, page 13-16, Section T-05 (15)\]*             | Medium                   | Append-only ledger; corrections as new records with reason and staff identity; manual entries flagged and reported; database role without UPDATE or DELETE                                                      | Low                                | Nimikh; BKL review            |
| R-P18  | A code is linked to the wrong child, so one child's attendance is recorded against another                                          | *\[Source: Track 17, page 45-47, Section R-05 (M/H)\]* *\[Source: Track 17, page 12, Section Validation\]*                  | Medium                   | One active assignment per code; code values unique for all time; duplicates warned, never auto-merged; link by scanning, not typing                                                                             | Low                                | Nimikh; center staff          |

# 13. Data subject rights

| **Right (to verify)**                 | **How the system supports it**                                                                                                                           | **Who acts**                                             | **Time**                    | **Source**                                                                                                |
|---------------------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------|-----------------------------|-----------------------------------------------------------------------------------------------------------|
| Access and copies (s.11)              | Per-child export of record, visits and corrections                                                                                                       | Center receives; BKL accountable; Nimikh runs the system | To be set with counsel      | *\[Source: Track 19, page 21-22, Section Rights\]* *\[Source: Track 19, page 47-48, Section RACI\]*       |
| Correction (s.12)                     | Correction workflow with reason; written reasons if refused                                                                                              | Center Lead; BKL                                         | Within 30 days              | *\[Source: Track 17, page 34-36, Section Law\]* *\[Source: Track 20, page 35-45, Section PRV-006\]*       |
| Erasure (s.13) and propagation (s.14) | Anonymise (name removed, internal ID kept) unless counsel requires full deletion; propagate to replicas, caches and test copies; backups expire on cycle | BKL decides; Nimikh executes                             | Within 30 days (PRV-006)    | *\[Source: Track 17, page 34-36, Section Retention\]* *\[Source: Track 19, page 21-22, Section Erasure\]* |
| Withdraw consent                      | Deactivate the student and revoke codes; history kept as the law allows                                                                                  | Center; BKL                                              | Next working day (proposal) | *\[Source: Track 3, page 20-22, Section Consent withdrawable\]*                                           |
| Information (s.15)                    | Notice at each center and on the website                                                                                                                 | BKL                                                      | Before go-live              | *\[Source: Track 19, page 21-22, Section Transparency\]*                                                  |
| No automated decisions                | None made; no profiling                                                                                                                                  | \-                                                       | \-                          | *\[Source: Track 19, page 21-22, Section No profiling\]*                                                  |

# 14. Retention

| **Data**                               | **Proposal**                                                    | **Status**                                         | **Source**                                                                                                 |
|----------------------------------------|-----------------------------------------------------------------|----------------------------------------------------|------------------------------------------------------------------------------------------------------------|
| Attendance events, visits, corrections | 3 years online then archive (placeholder)                       | Proposed - awaiting BKL approval (ASM-028, OQ-016) | *\[Source: Track 17, page 34-36, Section Retention criteria\]*                                             |
| Audit log                              | 5 years (Track 19, PDPA records duty) versus 3 years (Track 20) | Open: OQ-016; counsel                              | *\[Source: Track 19, page 53-55, Section Decision F\]* *\[Source: Track 20, page 35-45, Section OBS-010\]* |
| Rejected and unknown scans             | Shorter than attendance; value masked                           | Proposed - awaiting BKL approval                   | *\[Source: Track 17, page 6-10, Section Raw scan\]*                                                        |
| Application and error logs             | 30-90 days; access log at least 1 year                          | Proposed - awaiting BKL approval                   | *\[Source: Track 22, page 14, Section Logging\]*                                                           |
| Backups                                | 35 daily, 12 weekly, 12 monthly                                 | Proposed - awaiting BKL approval (OQ-033)          | *\[Source: Track 22, page 14-16, Section Backup\]*                                                         |
| Paper fallback sheets                  | 3 months after back-entry                                       | Proposed - awaiting BKL approval                   | *\[Source: Track 22, page 20-22, Section Fallback\]*                                                       |
| Student records after withdrawal       | Kept while attendance exists, then anonymised on the schedule   | Proposed - awaiting BKL approval                   | *\[Source: Track 17, page 12, Section Student fields\]*                                                    |

# 15. Security measures (summary)

- Individual accounts; MFA for HQ Administrator, Technical Administrator, exports and older-correction approvals; idle timeout 15 minutes (DOC-017) *\[Source: Track 19, page 39-42, Section MVP controls\]*.

- Server-side center scoping, row-level security and automated authorization tests *\[Source: Track 19, page 44-46, Section Authorization matrix\]*.

- TLS 1.2+; encryption at rest for the database, backups and exports; insert-only ledger and audit with hash chain and daily off-system digest *\[Source: Track 19, page 53-55, Section Decisions F, G\]*.

- Encrypted backups in a separate account; restore first into an isolated network; restore drills (DOC-045).

- No personal data in logs; no production data in development or test *\[Source: Track 20, page 35-45, Section PRV-004\]*.

# 16. Best interests of the child

Benefits: staff know which children are in the building, records are more accurate than handwritten books, and missed check-outs are visible at closing. Harms to avoid: exposure of a child's presence and routine, embarrassment at a public screen, a record that could be read as safe pick-up, and use of attendance to judge or profile a child. The design follows UN CRC General Comment 25's least-intrusive-means test and Track 3's principle that the station is private by default *\[Source: Track 3, page 18-19, Section GC25 para 75\]* *\[Source: Track 3, page 5-6, Section Principle P5\]*. On balance the processing is proportionate if the controls above are built, consent is in place and counsel confirms hosting.

# 17. Privacy notice outline

BKL drafts the notice with counsel, in Bangla and English, displayed at each center and on the website. Contents reported for the Act: what is collected, why, how long it is kept, who receives it, whether it is transferred abroad, the guardian's rights and a contact *\[Source: Track 3, page 20-22, Section Notice\]* *\[Source: Track 19, page 21-22, Section Transparency\]*. The notice should also say that a departure record is not a pick-up confirmation.

# 18. Questions for counsel

1.  Who is the data fiduciary: BKL, each franchisee or both jointly (OQ-010) *\[Source: Track 19, page 32-37, Section Counsel questions\]*?

2.  Is s.9 guardian consent needed even though a tuition contract exists, and do current enrollment forms cover digital attendance (OQ-029)?

3.  Which s.29 class does child attendance data fall into, and may it be hosted in Singapore before the s.29(4) rules are issued (OQ-031)?

4.  Is the present list 'real-time precise location' sensitive data under s.2(21), and is attendance recording 'monitoring' or 'profiling' of children (OQ-030)?

5.  When must a breach be notified to the Authority, and who files the CERT notice under the Cyber Security Act 2026 (OQ-049)?

6.  Does anonymisation satisfy an erasure request, or must records be fully deleted, given the append-only ledger *\[Source: Track 17, page 34-36, Section Retention\]*?

7.  Is 5-year audit retention required by the records duty, or is 3 years enough (OQ-016)?

8.  Does a BKL, BRAC or Kumon group policy on children's data apply *\[Source: Track 19, page 32-37, Section Counsel questions\]*?

# 19. Residual risk and sign-off

Residual risks that stay Medium or Open depend on BKL or counsel decisions (R-P03 accepted, R-P05, R-P07, R-P10, R-P12, R-P13, R-P14). Production data is not loaded until counsel has answered questions 1-4 and BKL has signed below.

| **Role**                         | **Name** | **Organisation** | **Decision (approve / approve with conditions / reject)** | **Conditions or waivers** | **Signature** | **Date** |
|----------------------------------|----------|------------------|-----------------------------------------------------------|---------------------------|---------------|----------|
| BKL project sponsor (fiduciary)  |          |                  |                                                           |                           |               |          |
| BKL counsel                      |          |                  |                                                           |                           |               |          |
| BKL operations lead              |          |                  |                                                           |                           |               |          |
| Nimikh security lead (processor) |          |                  |                                                           |                           |               |          |
| Nimikh product owner             |          |                  |                                                           |                           |               |          |

*DPIA sign-off (Requires Bangladesh legal counsel review)*

# 20. Review triggers and review log

- Any new data field (for example guardian phone, date of birth, photo) or a new purpose (parent notifications, IMS integration).

- A change of hosting region or provider, or a new sub-processor.

- Regulations issued under the PDPA 2026, or an Authority decision affecting children's data *\[Source: Track 19, page 32-37, Section Rules not yet issued\]*.

- After the pilot, before production, and at least yearly.

| **Date** | **Version** | **Change or consultation** | **Reviewed by** | **Outcome** |
|----------|-------------|----------------------------|-----------------|-------------|
|          |             |                            |                 |             |
|          |             |                            |                 |             |
|          |             |                            |                 |             |
|          |             |                            |                 |             |

| **ID**   | **Risk**                                                                                 | **Probability** | **Impact** | **Priority** | **Mitigation**                                        | **Owner** |
|----------|------------------------------------------------------------------------------------------|-----------------|------------|--------------|-------------------------------------------------------|-----------|
| RISK-005 | Lawful basis for children's attendance data unclear; possible 'monitoring' restrictions. | Unknown         | High       | Critical     | Counsel review before production; DPIA; minimisation. | BKL       |
| RISK-006 | Hosting abroad restricted for this data class.                                           | Medium          | High       | High         | Portable hosting; priced Bangladesh fallback.         | Joint     |
| RISK-017 | Station shows too much information.                                                      | Medium          | Medium     | Medium       | Minimal display; screenshot review in QA.             | Nimikh    |
| RISK-041 | Excess child data collected.                                                             | Medium          | High       | High         | Minimum fields; DPIA; data dictionary review.         | Joint     |
| RISK-042 | Data kept longer than allowed.                                                           | Medium          | Medium     | Medium       | Retention jobs once BKL sets periods.                 | BKL       |
| RISK-045 | Legal section numbers unverified.                                                        | High            | Medium     | High         | Mark 'to verify'; counsel review.                     | BKL       |

# 21. Open questions affecting this document

These questions are tracked in DOC-030 and asked in DOC-032. Until BKL answers, the related items in this document stay provisional *\[Source: Track 25, page 4, Section 5 Open items\]*.

| **ID** | **Question**                                                                                                                                                | **Priority** | **Owner** | **Due**                           |
|--------|-------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------|-----------|-----------------------------------|
| OQ-010 | Who is the data fiduciary (BKL, franchisee or both), what guardian consent is needed, how is child attendance data classified, and may it be hosted abroad? | Critical     | BKL       | Before production data (Gate RG1) |
| OQ-016 | How long must attendance records, audit logs, rejected scans and backups be kept, and when are they deleted?                                                | High         | BKL       | Before production                 |
| OQ-021 | What may the station show on success: generic confirmation, a personal symbol, or the short display name?                                                   | High         | BKL       | After usability round 1           |
| OQ-029 | Do existing enrollment forms and notices cover digital attendance, and who collects new guardian consent if needed?                                         | Critical     | BKL       | Before production                 |
| OQ-030 | Is attendance recording 'monitoring' or 'profiling' of children under the law, and is the present list 'precise location' data?                             | High         | BKL       | Before production                 |
| OQ-031 | Does BKL or the BRAC/Kumon group have a hosting policy; must data stay in Bangladesh?                                                                       | Critical     | BKL       | End of design                     |
| OQ-040 | Does BKL accept that a departure record is not a safe-handover or pickup confirmation?                                                                      | Medium       | BKL       | Phase 0                           |
| OQ-049 | Who are BKL's incident contacts and deputies, and who files CERT and Authority notices?                                                                     | Medium       | BKL       | Before production                 |

**Related documents:** BKL-DOC-014 Data Dictionary and Data Governance; BKL-DOC-017 Security, Privacy and Child Protection Specification; BKL-DOC-030 Master Risk, Assumption, Dependency, Decision and Open-Question Register; BKL-DOC-041 Child Usability Testing Plan and Findings Template; BKL-DOC-046 Student Data Import, Migration and Reconciliation Plan; BKL-DOC-054 Incident Response and Security Incident Playbook.

# References

| **Source** | **Title**                                                                                          | **Pages cited**                                                                          | **Sections cited**                                                                                                                                                                                                       |
|------------|----------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL brief  | Nimikh master brief, Part 1 (BKL's stated requirement)                                             | \-                                                                                       | 2 Phase one scope                                                                                                                                                                                                        |
| Track 2    | Stakeholder, User and Child Behaviour Research (Claude, 1 Dec 2026, 52 pp)                         | 1, 49-52                                                                                 | BKL facts; Engelmann et al. 2012; Decisions: privacy; Privacy; Questions for BKL; Law note; Usability tests                                                                                                              |
| Track 3    | Child-Centric UX, Accessibility and Safeguarding Research (Claude, 1 Dec 2026, 43 pp)              | 2, 5-6, 18-19, 20-22, 36-38                                                              | Finding 2; Notice; GC25 para 75; Principle P5; Law provisions; Finding 10; Rejects; Confirmation methods; Leave out P1; Symbols reviewed by BD educators; Lost/shared codes; Sources: UNICEF, ERIC; Consent withdrawable |
| Track 4    | Competitor and Existing Solution Research (Claude, 1 Dec 2026, 55 pp)                              | 1                                                                                        | BD market                                                                                                                                                                                                                |
| Track 6    | Bangladesh Infrastructure, Hosting, Database and Compliance Research (Gemini, 31 Mar 2026, 24 pp)  | 1, 2                                                                                     | Connectivity; Executive summary                                                                                                                                                                                          |
| Track 8    | Student Information and Enrollment Lifecycle Research (Claude, 1 Dec 2026, 51 pp)                  | 1, 12, 6-7, 7-8, 12-14, 50-51                                                            | PDPA 2026; Franchises; Mandatory 1; Mandatory 2; Optional; Mandatory 3; Mandatory 4; Status lifecycle; Mandatory 7; Mandatory 8; Restricted P1; Privacy; Attendance unit; Consent basis                                  |
| Track 13   | Student-Facing UX and Interaction Design Research (Claude, 1 Dec 2026, 50 pp)                      | 1, 36-38                                                                                 | AC-18; Privacy                                                                                                                                                                                                           |
| Track 16   | System Architecture and Deployment Research (Claude, 1 Dec 2026, 38 pp)                            | 19-21, 21-22, 22-23                                                                      | Offline sync; Security; Hosting                                                                                                                                                                                          |
| Track 17   | Database, Data Architecture and Attendance Integrity Research (Claude, 1 Dec 2026, 58 pp)          | 12, 1-2, 6-10, 34-36, 45-47                                                              | Law; Four layers; Processors; Entities; Session; Correction; Device; R-15; R-13 (M/H); R-14 (M/M); R-18; R-15 (M/H); Retention; R-05 (M/H)                                                                               |
| Track 18   | API and Future IMS Integration Research (Claude, 1 Dec 2026, 45 pp)                                | 25-27                                                                                    | Privacy                                                                                                                                                                                                                  |
| Track 19   | Security, Privacy and Threat-Model Research (Claude, 1 Dec 2026, 55 pp)                            | 2, 1-2, 4-5, 11-13, 13-16, 19-20, 21-22, 31-32, 32-37, 39-42, 42-44, 44-46, 47-48, 53-55 | Executive summary; Legal; Child privacy; Counsel questions; Rights; Transparency; Key sections; s.29(3), (4), (6); CERT; BKL facts; Decisions; RACI; Backup; Asset register                                              |
| Track 20   | Non-Functional Requirements and Reliability Research (Claude, 1 Dec 2026, 57 pp)                   | 1-2, 35-45                                                                               | Executive summary; PRV-007; PRV-006; OBS-010; PRV-004                                                                                                                                                                    |
| Track 22   | DevOps, Monitoring, Backup and Support Research (Claude, 1 Dec 2026, 40 pp)                        | 14, 14-16, 20-22                                                                         | Logging; Backup; Fallback                                                                                                                                                                                                |
| Track 25   | Master Research Audit, Conflict Resolution and Updated Fact Corrections (Claude, 1 Dec 2026, 5 pp) | 3, 4, 1-2, 2-3                                                                           | 6 Rules for the documents; 2 Legal timeline; Names; C3 Size; G4; G4 Hosting abroad; 5 Open items                                                                                                                         |

Research tracks are held in the project's Google Drive folder 'research files'. Track 25 (Master Research Audit) takes precedence over Tracks 1-24 where they conflict; the conflict resolutions applied in this set are listed in DOC-030 and BKL-QA-001.

# Glossary

| **Term**                            | **Definition**                                                                                                                   | **Source**                         |
|-------------------------------------|----------------------------------------------------------------------------------------------------------------------------------|------------------------------------|
| BKL                                 | BRAC Kumon Limited.                                                                                                              | Brief Part 7                       |
| IMS                                 | BKL's existing internal student management system.                                                                               | Brief Part 7                       |
| AB Report                           | Monthly report in IMS where a center updates relevant student status information for the previous month.                         | Brief Part 7                       |
| Attendance System                   | The proposed standalone BKL Student Attendance System.                                                                           | Brief Part 7                       |
| Student                             | Child enrolled in a relevant Kumon center or program.                                                                            | Brief Part 7                       |
| Center                              | BKL/Kumon educational center. Spelled 'center' throughout (Track 25 naming rule).                                                | Brief Part 7; Track 25 s.6         |
| Check-in / Arrival                  | Validated event that starts an attendance session. 'Check-in' is the act; 'arrival' is the recorded fact.                        | Brief Part 7; Track 9 p.3-6        |
| Check-out / Departure               | Validated event that closes an attendance session.                                                                               | Brief Part 7                       |
| Stay Duration                       | Calculated elapsed time between the arrival and departure of a Closed session; time on premises, not instructional time.         | Brief Part 7; Track 9 p.19         |
| Scanner                             | Physical hardware used to read the worksheet identifier.                                                                         | Brief Part 7                       |
| Standalone                          | No IMS or other BKL-system connectivity in phase one. A centrally hosted service is still standalone.                            | Brief Part 7; Track 7 CF-01        |
| Worksheet code / identifier         | The machine-readable code presented at the scanner. Its real format and meaning on BKL worksheets is unverified (OQ-001).        | Track 25 B1; Track 15 p.3-4        |
| Scan credential                     | System record that maps one worksheet code value to one student while Active; a student may hold several.                        | Track 8 p.50-51; Track 17 p.12-13  |
| Attendance event                    | Validated arrival or departure derived from a scan or a staff entry.                                                             | Track 17 p.6-10                    |
| Open / Closed / Incomplete / Voided | The four session states. Incomplete = no departure by day close; Voided = cancelled by correction.                               | Track 9 p.24-26                    |
| Outbox (station)                    | Durable local queue of scan events on the station, kept until the server acknowledges them.                                      | Track 16 p.22-23; Track 20 p.15-17 |
| RPO / RTO                           | Recovery point objective (how much data may be lost) and recovery time objective (how long until service returns).               | Track 22 p.34 (NIST)               |
| PDPA 2026                           | Personal Data Protection Act 2026 (Act No. 63 of 2026), Bangladesh. Section numbers are 'to verify' and require counsel review.  | Track 25 s.2 and s.6               |
| Cyber Security Act 2026             | Bangladesh cyber-security statute named per Track 25 (Track 19 renders it 'Cyber Suraksha Act 2026, Act No. 81').                | Track 25 s.2; Track 19 p.32-37     |
| Data fiduciary / processor          | Under PDPA 2026, the controller of personal data (likely BKL and/or franchisee) and the party processing on its behalf (Nimikh). | Track 19 p.32-37; Track 17 p.34-36 |
| HQ                                  | BKL head office.                                                                                                                 | Track 19 p.19                      |
| Franchisee / owner-instructor       | Owner who runs a franchised center day to day and usually acts as instructor.                                                    | Track 23 p.3; Track 8 p.2          |
| Pilot                               | Gated live trial at one or more centers alongside the paper record book for at least one full calendar month.                    | Track 23 p.10-11; Track 21 p.44-45 |
| Paper fallback sheet                | Pre-printed sheet used when the station cannot record; back-entered later as corrections with source 'paper fallback'.           | Track 23 p.28; Track 22 p.20-22    |
| SSE                                 | Server-Sent Events, the recommended live-update channel to staff screens, with polling fallback.                                 | Track 16 p.17                      |
