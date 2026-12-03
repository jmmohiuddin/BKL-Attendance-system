# Hosting region approval checklist

Requirements: SEC-041 (hosting region approved after counsel review; Bangladesh-hosted fallback
priced), NFR-062 (hosting location consistent with law; target: counsel sign-off before production
data; validation: counsel opinion on file). Decision: DEC-009 (proposed). Blockers: **OQ-031**
(does BKL or the BRAC/Kumon group have a hosting policy; must data stay in Bangladesh?), OQ-010,
DOC-050 s.18 Q3, BLK-01. Implementation note: IMP-018 (infrastructure region-agnostic; no
production environment is created until approval).

> **Status: BLOCKED - external.** No production environment exists and no production data may be
> loaded until every item in section 2 is signed. This checklist records evidence; it does not
> conclude whether hosting abroad is lawful.

## 1. Options on the table (DOC-022, DEC-009)

| Option                     | Region                                                                         | Note                                                          |
| -------------------------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------- |
| Provisional (DEC-009)      | DigitalOcean Singapore                                                         | Recommended Package B server; latency 85-120 ms               |
| Alternatives               | DigitalOcean Bangalore; AWS (Lightsail) Mumbai or Singapore; Hetzner Singapore | Priced in DOC-022                                             |
| Bangladesh-hosted fallback | Local provider with BDIX connectivity, self-managed (DOC-022 example)          | Priced; more operational work (backups, patching, monitoring) |
| Backups (DEC-011)          | Second provider, encrypted                                                     | Region to be named in the DPA                                 |

The software is portable: containers and configuration in `infra/` do not depend on one provider
(WP-I2). Changing the region later is an infrastructure change, not a code change, but needs a
data migration.

## 2. Approval checklist

All items must be signed before the production environment is created.

| #     | Item                                                                                                                                                                    | Evidence to file                                  | Owner                        | Status                 |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- | ---------------------------- | ---------------------- |
| HR-1  | BKL / BRAC / Kumon group hosting policy obtained, or written statement that none applies (OQ-031)                                                                       | Policy document or letter                         | BKL                          | Open                   |
| HR-2  | Counsel opinion on the classification of child attendance data and whether it may be hosted outside Bangladesh (DOC-050 s.18 Q3; PDPA 2026 s.29 as reported, to verify) | Counsel opinion, dated                            | BKL counsel                  | Open                   |
| HR-3  | Counsel opinion on conditions for any transfer abroad (consent, contract clauses, notification)                                                                         | Counsel opinion                                   | BKL counsel                  | Open                   |
| HR-4  | Data fiduciary named (BKL, franchisee or both) (OQ-010)                                                                                                                 | BKL decision                                      | BKL                          | Open                   |
| HR-5  | Region chosen for production and for backups                                                                                                                            | Decision record in `docs/product/decision-log.md` | BKL with Nimikh              | Open                   |
| HR-6  | Hosting and backup providers named as sub-processors in the data processing agreement (SEC-040)                                                                         | Signed DPA with annex                             | BKL and Nimikh               | Open                   |
| HR-7  | Provider security evidence reviewed (certifications, data-centre location, encryption at rest, access logging)                                                          | Review note                                       | Nimikh security lead         | Open                   |
| HR-8  | Guardian notice states where data is stored and any transfer (SEC-036)                                                                                                  | Approved notice version                           | BKL                          | Open                   |
| HR-9  | Cloud account ownership decided (BKL-owned with Nimikh as administrator, or re-billed) (OQ-032)                                                                         | Decision record                                   | BKL                          | Open                   |
| HR-10 | Backup key custody at BKL named (OQ-034)                                                                                                                                | Custody record (DOC-045)                          | BKL                          | Open                   |
| HR-11 | Restore drill run in the chosen region before go-live (`docs/ops/restore/`)                                                                                             | Drill report                                      | Nimikh operations            | Open (blocked by HR-5) |
| HR-12 | DPIA (DOC-050) updated with the chosen region and signed (s.19)                                                                                                         | Signed DPIA                                       | BKL sponsor, counsel, Nimikh | Open                   |

## 3. Sign-off

| Role                             | Name | Decision | Region approved | Conditions | Signature | Date |
| -------------------------------- | ---- | -------- | --------------- | ---------- | --------- | ---- |
| BKL project sponsor (fiduciary)  |      |          |                 |            |           |      |
| BKL counsel                      |      |          |                 |            |           |      |
| Nimikh security lead (processor) |      |          |                 |            |           |      |

## 4. After approval

1. Record the decision (`docs/product/decision-log.md`, DEC-009 and OQ-031) and raise the CR.
2. Create the production environment in the approved region (WP-I2 runbooks), then run the
   restore drill (HR-11).
3. Update the guardian notice and the DPIA support pack with the region.
