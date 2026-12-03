<!-- SOURCE: BKL-DOC-033_Client-Executive-Presentation.pptx | Drive ID: 1DmkBzHs8St7Ee4HfwygmxybdVJh3ioMC | Link: https://drive.google.com/file/d/1DmkBzHs8St7Ee4HfwygmxybdVJh3ioMC/view | Converted: mechanical (python-pptx) -->

## Slide 1

BKL Student Attendance System

A child-friendly, reliable way to record arrivals and departures at every BKL center

Proposal discussion with BRAC Kumon Limited
Prepared by Nimikh | 1 December 2026 | BKL-DOC-033 v1.0
All prices indicative, excluding VAT; every recommendation awaits BKL approval

Sources: Track 25 p.4 (6 Rules for the documents)

## Slide 2

BKL's current problem

Attendance lives in paper record books and is retyped into IMS for the AB Report

BKL Student Attendance System | Proposal discussion | Prepared by Nimikh for BRAC Kumon Limited | 1 December 2026 | 2 / 16

Sources: BKL brief (Part 1 problem); Track 25 p.2-3 (C3 Size); Track 1 p.1 (Schedule); Track 16 p.1-2 (Why not cloud-only)

•  Staff write arrivals and departures by hand; the AB Report is entered into IMS the following month
•  No live view of who is in the center, and no reliable stay duration
•  38 centers and over 10,000 learners as of July 2026 (learners may count subject enrollments); system sized for 50 centers
•  Children from about age 4, usually twice a week, in afternoon sessions

What makes this hard in Bangladesh
•  Load shedding reached parts of Dhaka in 2026
•  Internet outages, including the July 2024 nationwide shutdown
•  Many young children cannot yet read
•  Centers are franchise-run, each with its own PC, power and internet

## Slide 3

Proposed digital solution

One scan to arrive, the same scan to leave; staff see everything live

BKL Student Attendance System | Proposal discussion | Prepared by Nimikh for BRAC Kumon Limited | 1 December 2026 | 3 / 16

Sources: Track 11 p.1-2 (Recommendation); Track 4 p.1 (Executive summary); Track 4 p.44-45 (Competitive risk); Track 25 p.4 (6 Rules)

•  Scanning station at the entrance: children scan their code, the system decides arrival or departure
•  Staff screen: who is in now, arrivals, departures, durations, history
•  Corrections with a reason; originals always kept
•  Works through short internet outages; survives restarts
•  Standalone in phase one; ready for IMS later
•  No biometrics, photos or school-ERP scope: no product sold in Bangladesh does this job off the shelf

## Slide 4

Child-friendly scanning journey

Designed for a four-year-old who cannot read yet, at a busy door

BKL Student Attendance System | Proposal discussion | Prepared by Nimikh for BRAC Kumon Limited | 1 December 2026 | 4 / 16

Sources: Track 2 p.1 (Design target); Track 13 p.1 (Four families); Track 19 p.21-22 (Child privacy); Track 25 p.2-3 (C6 / rules)

•  One action: hold the code under the scanner
•  Four results with picture, short Bangla-first words and sound: You're in, Goodbye, Already done, Ask your teacher
•  Amber, never red; never shaming
•  Shows only a short display name for about 3 seconds; never lists, times or other children
•  Success only after the scan is safely saved

## Slide 5

Center staff experience

One 'Today' screen, exceptions first

BKL Student Attendance System | Proposal discussion | Prepared by Nimikh for BRAC Kumon Limited | 1 December 2026 | 5 / 16

Sources: Track 14 p.1-2 (Today screen); Track 14 p.13-14 (Correction UX); Track 23 p.17-19 (Training)

•  Status strip: scanner, system, scans waiting to send
•  Needs attention: missed check-outs, unknown codes
•  In the center now, searchable by name or ID
•  Fix a missed scan in three steps with a reason; 10-second undo
•  End-of-day review: never invents a departure time
•  Bangla and English; short training with sign-off

## Slide 6

Solution architecture

One central system plus an offline-tolerant scanning station per center

BKL Student Attendance System | Proposal discussion | Prepared by Nimikh for BRAC Kumon Limited | 1 December 2026 | 6 / 16

Sources: Track 25 p.2-3 (C5 Architecture); Track 16 p.1-2 (Executive summary); Track 24 p.6-9 (5 Architecture)

•  Central cloud application and database: simple backups, updates and head-office visibility
•  Station keeps a minimal roster and a durable queue, so check-in continues during short outages
•  No database on center PCs
•  Local helper program only if the pilot shows a need

## Slide 7

Hosting and database

Managed cloud near Bangladesh, with a priced Bangladesh-hosted fallback

BKL Student Attendance System | Proposal discussion | Prepared by Nimikh for BRAC Kumon Limited | 1 December 2026 | 7 / 16

Sources: Track 24 p.9-10 (6 Hosting); Track 24 p.10-11 (7 Database); Track 25 p.3 (G4 Hosting abroad); Track 19 p.32-37 (Legal)

| Choice | Recommendation | Status |
| Hosting | DigitalOcean Singapore (alternatives Bangalore, AWS Mumbai) | Provisional: counsel review |
| Fallback | Bangladesh-hosted VPS, priced | If counsel requires in-country hosting |
| Database | Managed PostgreSQL with point-in-time recovery | Recommended |
| Account | Cloud account in BKL's name, Nimikh as administrator | BKL to decide |

Bangladesh has no hyperscale cloud region; whether child attendance data is 'restricted' under the Personal Data Protection Act 2026 needs BKL counsel.

## Slide 8

Scanner and hardware

A corded 2D presentation scanner on a stand, chosen after testing real worksheets

BKL Student Attendance System | Proposal discussion | Prepared by Nimikh for BRAC Kumon Limited | 1 December 2026 | 8 / 16

Sources: Track 24 p.11-14 (8 Scanners); Track 25 p.2-3 (C6); Track 1 p.8-9 (Code placement); Track 20 p.1-2 (Hidden constraints)

•  Hands-free 2D imager at child height; model picked only after 20-50 real worksheets are scanned
•  Honest status: 'last scan received' plus a daily test card; a live 'connected' light needs a special mode
•  UPS for the PC and router
•  First step: confirm what code is on the worksheets and what it identifies

| Kit per check-in point | BDT |
| Basic (pilot only) | 6,500 |
| Recommended: scanner + UPS | 16,300 |
| Robust: + spare scanner | 28,950 |

Indicative retail prices, 1 Dec 2026; bought by BKL or the franchisee; two written quotes recommended.

## Slide 9

Backup and reliability

No scan is shown as saved until it is saved

BKL Student Attendance System | Proposal discussion | Prepared by Nimikh for BRAC Kumon Limited | 1 December 2026 | 9 / 16

Sources: Track 20 p.30-32 (Backup); Track 24 p.14-16 (9 Backup); Track 20 p.15-17 (Durability)

•  Point-in-time recovery + nightly encrypted off-site copy + monthly isolated copy
•  Restore drills, reported to BKL quarterly
•  Proposed targets: lose at most 15 minutes, restore within 4 hours (BKL to approve)
•  Power-cut and restart tests before every release

## Slide 10

Future API readiness

Standalone now; IMS integration later without a rebuild

BKL Student Attendance System | Proposal discussion | Prepared by Nimikh for BRAC Kumon Limited | 1 December 2026 | 10 / 16

Sources: Track 24 p.16-17 (10 API-ready); Track 16 p.29-30 (IMS readiness); Track 25 p.4 (B10)

Five deliverables in phase one:
•  Versioned API used by the app itself
•  Stable IDs and a place for IMS IDs
•  Published API description
•  Secure machine access designed
•  Event outbox for later sync
IMS work starts only after paid discovery of IMS documentation

## Slide 11

Implementation roadmap

Discovery, design, build, test, pilot, then waves

BKL Student Attendance System | Proposal discussion | Prepared by Nimikh for BRAC Kumon Limited | 1 December 2026 | 11 / 16

Sources: Track 24 p.20-21 (12 Timeline); Track 23 p.10-11 (Duration)

•  Package B: about 15-22 weeks to production with a short pilot
•  A full calendar-month pilot adds about 2-7 weeks
•  Phase 0 discovery settles the worksheet code first
•  Phase 2 (IMS) is separate

## Slide 12

Pilot

Prove capture, usability, trust, resilience and operability before any rollout

BKL Student Attendance System | Proposal discussion | Prepared by Nimikh for BRAC Kumon Limited | 1 December 2026 | 12 / 16

Sources: Track 23 p.4-6 (Pilot objectives); Track 23 p.30-32 (Rollout); Track 20 p.51-52 (Recommendations)

•  Two contrasting centers (one Dhaka, one outside if BKL agrees) for at least one calendar month including the AB Report step
•  Paper record book stays official in parallel; daily, weekly and month-end reconciliation
•  BKL sets pass thresholds after the first week; no confirmed scan may ever be lost

Quality gates G1-G6 (technical) and rollout gates RG1-RG4 (BKL operations) keep technical completion separate from operational acceptance.

## Slide 13

Commercial overview

Indicative, excluding VAT, valid 30 days; separate lines for build, hardware, hosting and support

BKL Student Attendance System | Proposal discussion | Prepared by Nimikh for BRAC Kumon Limited | 1 December 2026 | 13 / 16

Sources: Track 24 p.1-2 (Indicative table); Track 24 p.26-28 (16 Recurring cloud); Track 24 p.44-47 (Decision E)

| Package | Build (BDT) | With 15% contingency | Cloud per month (BDT) | Fit |
| A Essential | 862,500 | 990,000 | about 3,500 | No offline buffer: below the recommended default |
| B Recommended | 1,372,500 | 1,575,000 | about 15,100 | Lead option |
| C Enhanced | 1,710,000 | 1,965,000 | about 30,200 | Higher availability, HQ dashboard |

•  Hardware bought by BKL: check-in points x BDT 16,300 + spares; installation and travel extra
•  Payment milestones: 20% signing, 20% design sign-off, 25% UAT, 20% pilot acceptance, 15% production acceptance
•  Prices may change once center count, worksheet code and Bangla-first scope are confirmed

## Slide 14

Support

Three tiers; response commitments, not resolution promises; no 24/7

BKL Student Attendance System | Proposal discussion | Prepared by Nimikh for BRAC Kumon Limited | 1 December 2026 | 14 / 16

Sources: Track 24 p.30-33 (18 Support tiers); Track 24 p.33 (19 Warranty)

| Tier | Coverage | Critical response | BDT / month |
| Basic | Office hours, 6 days, matched to center hours | 2 hours | 7,500 |
| Extended | All center operating hours, phone hotline | 1 hour | 18,750 |
| Premium | Extended + on-call for Critical, named engineer | 30 minutes | 37,500 |

•  90-day warranty after production acceptance (60 days for Package A)
•  Quarterly restore drill and monthly patching in every tier
•  Center PCs, internet, power and scanners remain BKL or franchisee responsibilities
•  Proposals only: BKL chooses hours and tier

## Slide 15

Key client decisions

What we need from BKL to fix scope and price

BKL Student Attendance System | Proposal discussion | Prepared by Nimikh for BRAC Kumon Limited | 1 December 2026 | 15 / 16

Sources: Track 25 p.4 (5 Open items B1-B10); Track 24 p.37-39 (Questionnaire)

| Decision | Why it matters |
| What code is on the worksheets, and what it identifies | Decides scanner, identity design and whether cards are needed |
| Centers, students, PCs, internet and power | Sizing, hardware quote and offline depth |
| Attendance rules (repeat window, minimum stay, multiple visits, corrections) | Correct records and tests |
| Guardian consent, data class and hosting abroad (with counsel) | Hosting region and consent screens |
| Pilot centers and dates; support hours | Timeline and support price |
| Package and budget | Binding quotation |

## Slide 16

Next steps

From proposal to a binding quote

BKL Student Attendance System | Proposal discussion | Prepared by Nimikh for BRAC Kumon Limited | 1 December 2026 | 16 / 16

Sources: Track 24 p.42-43 (Recommendations); Track 23 p.32-36 (Gate 1)

1. BKL reviews the proposal and the decision pack
2. Discovery meetings on the key decisions
3. One-week paid discovery: worksheet test with presentation scanners, site survey
4. Nimikh issues a binding quotation for the chosen package
5. Contract, data processing agreement and design kick-off

