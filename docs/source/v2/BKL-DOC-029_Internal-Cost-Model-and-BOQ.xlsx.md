<!-- SOURCE: BKL-DOC-029_Internal-Cost-Model-and-BOQ.xlsx | Drive ID: 12yGBq9WLBFKfKrNby94wKpb41ntKkW7J | Link: https://drive.google.com/file/d/12yGBq9WLBFKfKrNby94wKpb41ntKkW7J/view | Converted: mechanical (openpyxl) -->

## Sheet: README

| Document | BKL-DOC-029 Internal Cost Model and Bill of Quantities (BOQ) |
|---|---|
| Project | BKL Student Attendance System |
| Prepared for | BRAC Kumon Limited (BKL) |
| Prepared by | Nimikh |
| Version | 1.0 |
| Date | 1 December 2026 |
| Status | Issued for BKL review; Not yet approved by BKL |
| Note | INTERNAL NIMIKH WORKBOOK - not for client distribution. |
| Note | Yellow cells are inputs. The planning price of BDT 7,500 per person-day is a Nimikh input (DEC-032), not a market rate. Nimikh's internal cost per person-day and overheads are NOT in the research; they are left blank and the margin sheet shows 'Input required' until Nimikh enters them (OQ-038). |
| Note | Sources: Track 24 (prices checked 1 December 2026), Track 25 (B9). Figures exclude VAT. Formulas reproduce the DOC-029 tables; small differences (for example cloud per year) come from Track 24's own rounding. |

## Sheet: Inputs

| Parameter | Value | Unit | Source / note |
|---|---|---|---|
| Planning price per person-day | 7500 | BDT | DEC-032; Track 24 input; Nimikh to confirm (OQ-038) |
| Exchange rate | 124.35 | BDT per US$ | Bangladesh Bank weighted average, 8 Nov 2026 (ASM-024) |
| Cloud price buffer | 0.15 | fraction | Track 24 |
| Build contingency | 0.15 | fraction | Track 24 Decision E (range 10-15%) |
| Project management share | 0.12 | fraction | Track 24 section 13 |
| Nimikh internal cost per person-day |  | BDT | INPUT REQUIRED - not in the research (OQ-038) |
| Nimikh overheads and tools per month |  | BDT | INPUT REQUIRED - not in the research |
| Check-in points per center | 1 | count | ASM-026 |
| Support months in year one after warranty | 9 | months | ASM-030 |
| Recommended kit per check-in point | 16300 | BDT | DS9308 12,000 + 650VA UPS 4,300 (Track 24) |
| Spare scanner (DS2208 with stand) | 11000 | BDT | Track 24 (Ryans) |

## Sheet: Effort

| Work package (Package B) | Person-days | Main role (Nimikh mapping) |
|---|---|---|
| Discovery | 6 | Project manager, technical lead |
| Design: PRD, SDD, data, API | 8 | Technical lead |
| UX/UI and prototype | 10 | UX designer |
| Scan app | 12 | Developers |
| Staff app | 18 | Developers |
| Backend | 25 | Technical lead, developers |
| Database | 4 | Technical lead |
| Scanner integration | 8 | Developer |
| Reporting | 6 | Developer |
| Security and privacy | 6 | Technical lead |
| API readiness | 6 | Technical lead |
| Offline buffer | 8 | Developer |
| QA | 15 | QA |
| DevOps | 7 | Technical lead |
| Pilot deployment | 8 | Developer, project manager |
| Pilot improvements | 8 | Developers |
| Production rollout first wave, training, docs | 8 | Project manager, trainer |
| Build subtotal B |  |  |
| Project management B |  | Project manager |
| Total B |  |  |
| Build subtotal A (Track 24) | 103 |  |
| Total A |  |  |
| Build subtotal C (Track 24) | 204 |  |
| Total C |  |  |

## Sheet: Prices

| Package | Person-days | Price at planning rate (BDT) | Person-days with contingency | Price with contingency (BDT) | at BDT 5,000/pd | at BDT 10,000/pd |
|---|---|---|---|---|---|---|
| A Essential |  |  |  |  |  |  |
| B Recommended |  |  |  |  |  |  |
| C Enhanced |  |  |  |  |  |  |

## Sheet: Cloud

| Item (US$ per month) | A | B | C |
|---|---|---|---|
| Application server | 12 | 24 | 48 |
| Server backups | 3.6 | 7.2 | 14.4 |
| Staging server | 0 | 6 | 12 |
| Load balancer | 0 | 0 | 12 |
| Managed PostgreSQL | 0 | 30.45 | 60.9 |
| Off-site backup storage (Backblaze B2) | 1 | 1 | 1 |
| Uptime monitoring (UptimeRobot) | 8 | 8 | 34 |
| Error tracking (Sentry) | 0 | 29 | 29 |
| Subtotal (US$) |  |  |  |
| Subtotal (BDT) |  |  |  |
| With buffer (BDT per month) |  |  |  |
| Per year (BDT) |  |  |  |
| Note | Track 24 states B per year as BDT 181,296; the formula differs slightly because of rounding |  |  |

## Sheet: Hardware

| Item | Unit price (BDT) | Quantity basis | Source / note |
|---|---|---|---|
| Recommended: Zebra DS9308 presentation 2D scanner | 12000 | per check-in point | From BDT 12,000 (BDStall, 7 sellers); BDT 13,650 at DRM |
| 650VA UPS (Power Guard PG 650VA) | 4300 | per center PC | Star Tech |
| Spare scanner: Zebra DS2208 with stand | 11000 | per 5-10 centers, held at HQ | Ryans |
| Basic configuration: Sunmi NS021 with stand (pilot only) | 6500 | per check-in point | Star Tech |
| Router/ONU mini-UPS (Track 5 mandate) | 1,750-2,400 | per center | Digital X DX8 Plus to WGP Optima 13500mAh |
| Surge protection strip | 850-2,890 | per center | Huntkey to LDNIO |
| Mount, cable clips, USB hub, kiosk stand | Quote required | per center | Not priced in the research |
|  |  |  |  |
| Scenario | Check-in points | Spares | Hardware (BDT, excl. accessories) |
| Pilot, 2 centers | 2 | 1 |  |
| 38 centers, 4 spares | 38 | 4 |  |
| 38 centers, 8 spares | 38 | 8 |  |
| 50 centers, 5 spares | 50 | 5 |  |
| 50 centers, 10 spares | 50 | 10 |  |

## Sheet: Support

| Tier | Monthly fee (BDT) | Included hours | Effective hourly (BDT) |
|---|---|---|---|
| Basic | 7500 | 8 |  |
| Extended | 18750 | 20 |  |
| Premium | 37500 | 40 |  |
| Additional hour |  | - | Planning rate / 8 |

## Sheet: Year one

| Package | Build (BDT) | Cloud year (BDT) | Support tier | Support (BDT) | Year-one total (BDT) | With build contingency (BDT) |
|---|---|---|---|---|---|---|
| A |  |  |  |  |  |  |
| B |  |  |  |  |  |  |
| C |  |  |  |  |  |  |
| Note | Hardware, installation, travel and VAT are extra. Track 24 gives year-one B as about BDT 1,621,300 (1,823,800 with contingency). |  |  |  |  |  |

## Sheet: Margin

| Package | Client price with contingency (BDT) | Person-days with contingency | Internal cost of delivery (BDT) | Margin (BDT) | Margin % |
|---|---|---|---|---|---|
| A |  |  |  |  |  |
| B |  |  |  |  |  |
| C |  |  |  |  |  |
| Note | No margin is stated until Nimikh enters its internal cost per person-day on the Inputs sheet (Track 25 B9; OQ-038). Overheads and tools are not yet included in the formula. |  |  |  |  |
