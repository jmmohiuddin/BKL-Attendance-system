<!-- GENERATED FILE: do not edit by hand. Regenerate with `python3 project-memory/tools/build_all.py` (generator: tools/gen_reference_indexes.py). -->

# Technical Reference Index

Where the rules, architecture, data, API, scanner, security, NFR, reporting, deployment and operations specifications live, section by section. Rules: DOC-005 (Track 9 authority). API: DOC-015 (Track 18 authority, CNF-17). Implementation choices: ARCHITECTURE_DECISIONS.md; contracts: INTEGRATION_CONTRACTS.md.

Line numbers refer to the local conversions under `docs/source/` (mechanical pandoc conversions of the v2 Drive files; see DRIVE_DOCUMENT_REGISTER.md). Inline `[Source: Track N ...]` citations in those files point to the research tracks in `docs/source/research/`.

## Topic lookup (139 topics)

| Topic | Document | Section | Lines | File | Work packages reading it |
|---|---|---|---|---|---|
| Business terminology | DOC-005 | 2. Business terminology | L133-L175 | `docs/source/v2/BKL-DOC-005_Business-Rules-and-Attendance-States.md` | WP-F2, WP-C1, WP-C2, WP-C3, WP-C4, WP-C6, WP-C10, WP-C11, WP-C13, WP-D1, WP-D2, WP-D5, WP-HI1 |
| Attendance event definitions | DOC-005 | 3. Attendance event definitions | L176-L179 | `docs/source/v2/BKL-DOC-005_Business-Rules-and-Attendance-States.md` | WP-F2, WP-C1, WP-C2, WP-C3, WP-C4, WP-C6, WP-C10, WP-C11, WP-C13, WP-D1, WP-D2, WP-D5, WP-HI1 |
| Session definitions and states | DOC-005 | 4. Session definitions | L180-L190 | `docs/source/v2/BKL-DOC-005_Business-Rules-and-Attendance-States.md` | WP-F2, WP-C1, WP-C2, WP-C3, WP-C4, WP-C6, WP-C10, WP-C11, WP-C13, WP-D1, WP-D2, WP-D5, WP-HI1 |
| Arrival rules | DOC-005 | 5. Arrival rules | L191-L203 | `docs/source/v2/BKL-DOC-005_Business-Rules-and-Attendance-States.md` | WP-F2, WP-C1, WP-C2, WP-C3, WP-C4, WP-C6, WP-C10, WP-C11, WP-C13, WP-D1, WP-D2, WP-D5, WP-HI1 |
| Departure rules | DOC-005 | 6. Departure rules | L204-L214 | `docs/source/v2/BKL-DOC-005_Business-Rules-and-Attendance-States.md` | WP-F2, WP-C1, WP-C2, WP-C3, WP-C4, WP-C6, WP-C10, WP-C11, WP-C13, WP-D1, WP-D2, WP-D5, WP-HI1 |
| Duplicate scan rules (debounce, guards) | DOC-005 | 7. Duplicate scan rules | L215-L227 | `docs/source/v2/BKL-DOC-005_Business-Rules-and-Attendance-States.md` | WP-F2, WP-C1, WP-C2, WP-C3, WP-C4, WP-C6, WP-C10, WP-C11, WP-C13, WP-D1, WP-D2, WP-D5, WP-HI1 |
| Unknown identifier rules | DOC-005 | 8. Unknown identifier rules | L228-L239 | `docs/source/v2/BKL-DOC-005_Business-Rules-and-Attendance-States.md` | WP-F2, WP-C1, WP-C2, WP-C3, WP-C4, WP-C6, WP-C10, WP-C11, WP-C13, WP-D1, WP-D2, WP-D5, WP-HI1 |
| Child feedback rules | DOC-005 | 9. Child feedback rules | L240-L249 | `docs/source/v2/BKL-DOC-005_Business-Rules-and-Attendance-States.md` | WP-F2, WP-C1, WP-C2, WP-C3, WP-C4, WP-C6, WP-C10, WP-C11, WP-C13, WP-D1, WP-D2, WP-D5, WP-HI1 |
| Multiple-visit rules (P1-P4) | DOC-005 | 10. Multiple-visit rules | L250-L266 | `docs/source/v2/BKL-DOC-005_Business-Rules-and-Attendance-States.md` | WP-F2, WP-C1, WP-C2, WP-C3, WP-C4, WP-C6, WP-C10, WP-C11, WP-C13, WP-D1, WP-D2, WP-D5, WP-HI1 |
| Incomplete-session rules (day close) | DOC-005 | 11. Incomplete-session rules | L267-L277 | `docs/source/v2/BKL-DOC-005_Business-Rules-and-Attendance-States.md` | WP-F2, WP-C1, WP-C2, WP-C3, WP-C4, WP-C6, WP-C10, WP-C11, WP-C13, WP-D1, WP-D2, WP-D5, WP-HI1 |
| Stay-duration calculations | DOC-005 | 12. Stay-duration calculations | L278-L288 | `docs/source/v2/BKL-DOC-005_Business-Rules-and-Attendance-States.md` | WP-F2, WP-C1, WP-C2, WP-C3, WP-C4, WP-C6, WP-C10, WP-C11, WP-C13, WP-D1, WP-D2, WP-D5, WP-HI1 |
| Timestamp rules (clock tolerance, business date) | DOC-005 | 13. Timestamp rules | L289-L300 | `docs/source/v2/BKL-DOC-005_Business-Rules-and-Attendance-States.md` | WP-F2, WP-C1, WP-C2, WP-C3, WP-C4, WP-C6, WP-C10, WP-C11, WP-C13, WP-D1, WP-D2, WP-D5, WP-HI1 |
| Student-status rules | DOC-005 | 14. Student-status rules | L301-L304 | `docs/source/v2/BKL-DOC-005_Business-Rules-and-Attendance-States.md` | WP-F2, WP-C1, WP-C2, WP-C3, WP-C4, WP-C6, WP-C10, WP-C11, WP-C13, WP-D1, WP-D2, WP-D5, WP-HI1 |
| Correction rules and authority | DOC-005 | 15. Correction rules | L305-L327 | `docs/source/v2/BKL-DOC-005_Business-Rules-and-Attendance-States.md` | WP-F2, WP-C1, WP-C2, WP-C3, WP-C4, WP-C6, WP-C10, WP-C11, WP-C13, WP-D1, WP-D2, WP-D5, WP-HI1 |
| Audit requirements | DOC-005 | 16. Audit requirements | L328-L337 | `docs/source/v2/BKL-DOC-005_Business-Rules-and-Attendance-States.md` | WP-F2, WP-C1, WP-C2, WP-C3, WP-C4, WP-C6, WP-C10, WP-C11, WP-C13, WP-D1, WP-D2, WP-D5, WP-HI1 |
| State-transition diagrams | DOC-005 | 17. State-transition diagrams | L338-L359 | `docs/source/v2/BKL-DOC-005_Business-Rules-and-Attendance-States.md` | WP-F2, WP-C1, WP-C2, WP-C3, WP-C4, WP-C6, WP-C10, WP-C11, WP-C13, WP-D1, WP-D2, WP-D5, WP-HI1 |
| Invalid transitions | DOC-005 | 18. Invalid transitions | L360-L367 | `docs/source/v2/BKL-DOC-005_Business-Rules-and-Attendance-States.md` | WP-F2, WP-C1, WP-C2, WP-C3, WP-C4, WP-C6, WP-C10, WP-C11, WP-C13, WP-D1, WP-D2, WP-D5, WP-HI1 |
| Recovery scenarios | DOC-005 | 19. Recovery scenarios | L368-L380 | `docs/source/v2/BKL-DOC-005_Business-Rules-and-Attendance-States.md` | WP-F2, WP-C1, WP-C2, WP-C3, WP-C4, WP-C6, WP-C10, WP-C11, WP-C13, WP-D1, WP-D2, WP-D5, WP-HI1 |
| Acceptance examples AC-01..AC-33 | DOC-005 | 20. Acceptance examples | L381-L404 | `docs/source/v2/BKL-DOC-005_Business-Rules-and-Attendance-States.md` | WP-F2, WP-C1, WP-C2, WP-C3, WP-C4, WP-C6, WP-C10, WP-C11, WP-C13, WP-D1, WP-D2, WP-D5, WP-HI1 |
| SRS validation rules VR-01..VR-08 | DOC-004 | 8. Validation rules | L211-L223 | `docs/source/v2/BKL-DOC-004_Software-Requirements-Specification-SRS.md` | WP-F1, WP-F2, WP-C1 |
| SRS state transitions | DOC-004 | 9. State transitions | L224-L231 | `docs/source/v2/BKL-DOC-004_Software-Requirements-Specification-SRS.md` | WP-F1, WP-F2, WP-C1 |
| SRS error handling | DOC-004 | 11. Error handling | L261-L288 | `docs/source/v2/BKL-DOC-004_Software-Requirements-Specification-SRS.md` | WP-F1, WP-F2, WP-C1 |
| PRD role and permission matrix | DOC-003 | 15. Staff and permissions | L536-L553 | `docs/source/v2/BKL-DOC-003_Product-Requirements-Document-PRD.md` | WP-A1, WP-F2, WP-C5 |
| PRD MVP and release scope | DOC-003 | 26. MVP and release scope | L696-L703 | `docs/source/v2/BKL-DOC-003_Product-Requirements-Document-PRD.md` | WP-A1, WP-F2, WP-C5 |
| Architecture overview | DOC-011 | 2. Architecture overview | L151-L160 | `docs/source/v2/BKL-DOC-011_System-Design-Document-SDD.md` | WP-F1, WP-B1, WP-B2, WP-C1, WP-C2, WP-C4, WP-C8, WP-C9, WP-D2, WP-HI3 |
| Component architecture | DOC-011 | 7. Component architecture | L209-L236 | `docs/source/v2/BKL-DOC-011_System-Design-Document-SDD.md` | WP-F1, WP-B1, WP-B2, WP-C1, WP-C2, WP-C4, WP-C8, WP-C9, WP-D2, WP-HI3 |
| Attendance event processing (scan transaction) | DOC-011 | 11. Attendance event processing | L269-L284 | `docs/source/v2/BKL-DOC-011_System-Design-Document-SDD.md` | WP-F1, WP-B1, WP-B2, WP-C1, WP-C2, WP-C4, WP-C8, WP-C9, WP-D2, WP-HI3 |
| Live updates (SSE) | DOC-011 | 17. Live updates | L317-L320 | `docs/source/v2/BKL-DOC-011_System-Design-Document-SDD.md` | WP-F1, WP-B1, WP-B2, WP-C1, WP-C2, WP-C4, WP-C8, WP-C9, WP-D2, WP-HI3 |
| Multi-center architecture | DOC-011 | 16. Multi-center architecture | L313-L316 | `docs/source/v2/BKL-DOC-011_System-Design-Document-SDD.md` | WP-F1, WP-B1, WP-B2, WP-C1, WP-C2, WP-C4, WP-C8, WP-C9, WP-D2, WP-HI3 |
| Offline strategy | DOC-011 | 19. Offline strategy, if approved | L331-L338 | `docs/source/v2/BKL-DOC-011_System-Design-Document-SDD.md` | WP-F1, WP-B1, WP-B2, WP-C1, WP-C2, WP-C4, WP-C8, WP-C9, WP-D2, WP-HI3 |
| Data synchronization | DOC-011 | 20. Data synchronization, if required | L339-L342 | `docs/source/v2/BKL-DOC-011_System-Design-Document-SDD.md` | WP-F1, WP-B1, WP-B2, WP-C1, WP-C2, WP-C4, WP-C8, WP-C9, WP-D2, WP-HI3 |
| Security architecture | DOC-011 | 18. Security architecture | L321-L330 | `docs/source/v2/BKL-DOC-011_System-Design-Document-SDD.md` | WP-F1, WP-B1, WP-B2, WP-C1, WP-C2, WP-C4, WP-C8, WP-C9, WP-D2, WP-HI3 |
| Logging and monitoring (architecture) | DOC-011 | 22. Logging and monitoring | L347-L350 | `docs/source/v2/BKL-DOC-011_System-Design-Document-SDD.md` | WP-F1, WP-B1, WP-B2, WP-C1, WP-C2, WP-C4, WP-C8, WP-C9, WP-D2, WP-HI3 |
| Future IMS integration boundary | DOC-011 | 27. Future IMS integration boundaries | L379-L388 | `docs/source/v2/BKL-DOC-011_System-Design-Document-SDD.md` | WP-F1, WP-B1, WP-B2, WP-C1, WP-C2, WP-C4, WP-C8, WP-C9, WP-D2, WP-HI3 |
| Architecture decision record | DOC-011 | 29. Architecture Decision Records | L407-L428 | `docs/source/v2/BKL-DOC-011_System-Design-Document-SDD.md` | WP-F1, WP-B1, WP-B2, WP-C1, WP-C2, WP-C4, WP-C8, WP-C9, WP-D2, WP-HI3 |
| Language/framework selection criteria | DOC-012 | 5. Programming-language/framework evaluation | L160-L182 | `docs/source/v2/BKL-DOC-012_Technical-Requirements-Document-TRD.md` | WP-F1, WP-E1, WP-I1, WP-I2 |
| Supported browsers | DOC-012 | 9. Browsers | L210-L213 | `docs/source/v2/BKL-DOC-012_Technical-Requirements-Document-TRD.md` | WP-F1, WP-E1, WP-I1, WP-I2 |
| Scanner protocols (TRD) | DOC-012 | 10. Scanner protocols | L214-L224 | `docs/source/v2/BKL-DOC-012_Technical-Requirements-Document-TRD.md` | WP-F1, WP-E1, WP-I1, WP-I2 |
| Deployment requirements (TRD) | DOC-012 | 16. Deployment requirements | L255-L262 | `docs/source/v2/BKL-DOC-012_Technical-Requirements-Document-TRD.md` | WP-F1, WP-E1, WP-I1, WP-I2 |
| Data integrity constraints | DOC-013 | 15. Data integrity | L287-L301 | `docs/source/v2/BKL-DOC-013_Database-Design-and-ERD.md` | WP-F1, WP-B2, WP-C1, WP-C2, WP-C5, WP-C6, WP-C12, WP-C15, WP-E1 |
| Indexing | DOC-013 | 16. Indexing | L302-L315 | `docs/source/v2/BKL-DOC-013_Database-Design-and-ERD.md` | WP-F1, WP-B2, WP-C1, WP-C2, WP-C5, WP-C6, WP-C12, WP-C15, WP-E1 |
| Transactions | DOC-013 | 17. Transactions | L316-L319 | `docs/source/v2/BKL-DOC-013_Database-Design-and-ERD.md` | WP-F1, WP-B2, WP-C1, WP-C2, WP-C5, WP-C6, WP-C12, WP-C15, WP-E1 |
| Data retention (database) | DOC-013 | 18. Data retention | L320-L332 | `docs/source/v2/BKL-DOC-013_Database-Design-and-ERD.md` | WP-F1, WP-B2, WP-C1, WP-C2, WP-C5, WP-C6, WP-C12, WP-C15, WP-E1 |
| Logical tables | DOC-013 | 21. Logical tables | L341-L663 | `docs/source/v2/BKL-DOC-013_Database-Design-and-ERD.md` | WP-F1, WP-B2, WP-C1, WP-C2, WP-C5, WP-C6, WP-C12, WP-C15, WP-E1 |
| Table scan_credential | DOC-013 | 21.6 scan_credential | L410-L422 | `docs/source/v2/BKL-DOC-013_Database-Design-and-ERD.md` | WP-F1, WP-B2, WP-C1, WP-C2, WP-C5, WP-C6, WP-C12, WP-C15, WP-E1 |
| Table raw_scan_event | DOC-013 | 21.12 raw_scan_event | L490-L506 | `docs/source/v2/BKL-DOC-013_Database-Design-and-ERD.md` | WP-F1, WP-B2, WP-C1, WP-C2, WP-C5, WP-C6, WP-C12, WP-C15, WP-E1 |
| Table attendance_event | DOC-013 | 21.13 attendance_event | L507-L523 | `docs/source/v2/BKL-DOC-013_Database-Design-and-ERD.md` | WP-F1, WP-B2, WP-C1, WP-C2, WP-C5, WP-C6, WP-C12, WP-C15, WP-E1 |
| Table attendance_session | DOC-013 | 21.14 attendance_session | L524-L538 | `docs/source/v2/BKL-DOC-013_Database-Design-and-ERD.md` | WP-F1, WP-B2, WP-C1, WP-C2, WP-C5, WP-C6, WP-C12, WP-C15, WP-E1 |
| Table correction | DOC-013 | 21.15 correction | L539-L554 | `docs/source/v2/BKL-DOC-013_Database-Design-and-ERD.md` | WP-F1, WP-B2, WP-C1, WP-C2, WP-C5, WP-C6, WP-C12, WP-C15, WP-E1 |
| Table reporting_period | DOC-013 | 21.16 reporting_period | L555-L565 | `docs/source/v2/BKL-DOC-013_Database-Design-and-ERD.md` | WP-F1, WP-B2, WP-C1, WP-C2, WP-C5, WP-C6, WP-C12, WP-C15, WP-E1 |
| Table audit_event | DOC-013 | 21.17 audit_event | L566-L581 | `docs/source/v2/BKL-DOC-013_Database-Design-and-ERD.md` | WP-F1, WP-B2, WP-C1, WP-C2, WP-C5, WP-C6, WP-C12, WP-C15, WP-E1 |
| Table configuration | DOC-013 | 21.18 configuration | L582-L594 | `docs/source/v2/BKL-DOC-013_Database-Design-and-ERD.md` | WP-F1, WP-B2, WP-C1, WP-C2, WP-C5, WP-C6, WP-C12, WP-C15, WP-E1 |
| Table outbox | DOC-013 | 21.22 outbox | L632-L642 | `docs/source/v2/BKL-DOC-013_Database-Design-and-ERD.md` | WP-F1, WP-B2, WP-C1, WP-C2, WP-C5, WP-C6, WP-C12, WP-C15, WP-E1 |
| Table idempotency_key | DOC-013 | 21.23 idempotency_key | L643-L653 | `docs/source/v2/BKL-DOC-013_Database-Design-and-ERD.md` | WP-F1, WP-B2, WP-C1, WP-C2, WP-C5, WP-C6, WP-C12, WP-C15, WP-E1 |
| Station local store (IndexedDB) | DOC-013 | 21.24 station_local_store (IndexedDB) | L654-L663 | `docs/source/v2/BKL-DOC-013_Database-Design-and-ERD.md` | WP-F1, WP-B2, WP-C1, WP-C2, WP-C5, WP-C6, WP-C12, WP-C15, WP-E1 |
| Field definitions | DOC-014 | 3. Field definitions | L204-L480 | `docs/source/v2/BKL-DOC-014_Data-Dictionary-and-Data-Governance.md` | WP-F1, WP-C5, WP-C6, WP-C7, WP-C12, WP-C14, WP-C15, WP-E1, WP-H3 |
| Validation and import validation | DOC-014 | 6. Validation | L489-L511 | `docs/source/v2/BKL-DOC-014_Data-Dictionary-and-Data-Governance.md` | WP-F1, WP-C5, WP-C6, WP-C7, WP-C12, WP-C14, WP-C15, WP-E1, WP-H3 |
| Sensitivity classification | DOC-014 | 9. Sensitivity classification | L527-L537 | `docs/source/v2/BKL-DOC-014_Data-Dictionary-and-Data-Governance.md` | WP-F1, WP-C5, WP-C6, WP-C7, WP-C12, WP-C14, WP-C15, WP-E1, WP-H3 |
| Access permissions (data) | DOC-014 | 10. Access permissions | L538-L541 | `docs/source/v2/BKL-DOC-014_Data-Dictionary-and-Data-Governance.md` | WP-F1, WP-C5, WP-C6, WP-C7, WP-C12, WP-C14, WP-C15, WP-E1, WP-H3 |
| Retention schedule | DOC-014 | 11. Retention | L542-L545 | `docs/source/v2/BKL-DOC-014_Data-Dictionary-and-Data-Governance.md` | WP-F1, WP-C5, WP-C6, WP-C7, WP-C12, WP-C14, WP-C15, WP-E1, WP-H3 |
| Deletion | DOC-014 | 13. Deletion | L550-L553 | `docs/source/v2/BKL-DOC-014_Data-Dictionary-and-Data-Governance.md` | WP-F1, WP-C5, WP-C6, WP-C7, WP-C12, WP-C14, WP-C15, WP-E1, WP-H3 |
| API design principles | DOC-015 | 2. API design principles | L135-L144 | `docs/source/v2/BKL-DOC-015_API-Specification.md` | WP-F1, WP-B1, WP-B2, WP-C1, WP-C2, WP-C8, WP-C9, WP-C10, WP-C13, WP-C14, WP-H1, WP-H2, WP-J1 |
| API resource inventory | DOC-015 | 5. Resource inventory | L175-L199 | `docs/source/v2/BKL-DOC-015_API-Specification.md` | WP-F1, WP-B1, WP-B2, WP-C1, WP-C2, WP-C8, WP-C9, WP-C10, WP-C13, WP-C14, WP-H1, WP-H2, WP-J1 |
| API endpoint descriptions | DOC-015 | 6. Endpoint descriptions | L200-L232 | `docs/source/v2/BKL-DOC-015_API-Specification.md` | WP-F1, WP-B1, WP-B2, WP-C1, WP-C2, WP-C8, WP-C9, WP-C10, WP-C13, WP-C14, WP-H1, WP-H2, WP-J1 |
| API request/response contracts | DOC-015 | 7. Request/response contracts | L233-L238 | `docs/source/v2/BKL-DOC-015_API-Specification.md` | WP-F1, WP-B1, WP-B2, WP-C1, WP-C2, WP-C8, WP-C9, WP-C10, WP-C13, WP-C14, WP-H1, WP-H2, WP-J1 |
| API authentication | DOC-015 | 9. Authentication | L243-L251 | `docs/source/v2/BKL-DOC-015_API-Specification.md` | WP-F1, WP-B1, WP-B2, WP-C1, WP-C2, WP-C8, WP-C9, WP-C10, WP-C13, WP-C14, WP-H1, WP-H2, WP-J1 |
| API authorization | DOC-015 | 10. Authorization | L252-L255 | `docs/source/v2/BKL-DOC-015_API-Specification.md` | WP-F1, WP-B1, WP-B2, WP-C1, WP-C2, WP-C8, WP-C9, WP-C10, WP-C13, WP-C14, WP-H1, WP-H2, WP-J1 |
| API pagination | DOC-015 | 12. Pagination | L260-L263 | `docs/source/v2/BKL-DOC-015_API-Specification.md` | WP-F1, WP-B1, WP-B2, WP-C1, WP-C2, WP-C8, WP-C9, WP-C10, WP-C13, WP-C14, WP-H1, WP-H2, WP-J1 |
| API error handling (problem+json) | DOC-015 | 14. Error handling | L268-L285 | `docs/source/v2/BKL-DOC-015_API-Specification.md` | WP-F1, WP-B1, WP-B2, WP-C1, WP-C2, WP-C8, WP-C9, WP-C10, WP-C13, WP-C14, WP-H1, WP-H2, WP-J1 |
| API idempotency | DOC-015 | 15. Idempotency | L286-L289 | `docs/source/v2/BKL-DOC-015_API-Specification.md` | WP-F1, WP-B1, WP-B2, WP-C1, WP-C2, WP-C8, WP-C9, WP-C10, WP-C13, WP-C14, WP-H1, WP-H2, WP-J1 |
| Attendance event delivery (outbox) | DOC-015 | 16. Attendance event delivery | L290-L293 | `docs/source/v2/BKL-DOC-015_API-Specification.md` | WP-F1, WP-B1, WP-B2, WP-C1, WP-C2, WP-C8, WP-C9, WP-C10, WP-C13, WP-C14, WP-H1, WP-H2, WP-J1 |
| Integration boundaries | DOC-015 | 18. Integration boundaries | L298-L305 | `docs/source/v2/BKL-DOC-015_API-Specification.md` | WP-F1, WP-B1, WP-B2, WP-C1, WP-C2, WP-C8, WP-C9, WP-C10, WP-C13, WP-C14, WP-H1, WP-H2, WP-J1 |
| Example requests/responses | DOC-015 | 21. Example requests/responses | L314-L460 | `docs/source/v2/BKL-DOC-015_API-Specification.md` | WP-F1, WP-B1, WP-B2, WP-C1, WP-C2, WP-C8, WP-C9, WP-C10, WP-C13, WP-C14, WP-H1, WP-H2, WP-J1 |
| Worksheet identifier assumptions | DOC-016 | 2. Worksheet identifier assumptions | L139-L151 | `docs/source/v2/BKL-DOC-016_Scanner-and-Hardware-Integration-Spec.md` | WP-C4, WP-C6, WP-C8, WP-D1, WP-D2, WP-D3, WP-D8, WP-HI1, WP-HI2, WP-HI3 |
| Scanner connection protocol | DOC-016 | 6. Connection protocol | L171-L174 | `docs/source/v2/BKL-DOC-016_Scanner-and-Hardware-Integration-Spec.md` | WP-C4, WP-C6, WP-C8, WP-D1, WP-D2, WP-D3, WP-D8, WP-HI1, WP-HI2, WP-HI3 |
| USB HID / keyboard wedge integration | DOC-016 | 7. USB HID or other integration | L175-L184 | `docs/source/v2/BKL-DOC-016_Scanner-and-Hardware-Integration-Spec.md` | WP-C4, WP-C6, WP-C8, WP-D1, WP-D2, WP-D3, WP-D8, WP-HI1, WP-HI2, WP-HI3 |
| Device readiness | DOC-016 | 9. Device readiness | L189-L206 | `docs/source/v2/BKL-DOC-016_Scanner-and-Hardware-Integration-Spec.md` | WP-C4, WP-C6, WP-C8, WP-D1, WP-D2, WP-D3, WP-D8, WP-HI1, WP-HI2, WP-HI3 |
| Input parsing | DOC-016 | 11. Input parsing | L211-L222 | `docs/source/v2/BKL-DOC-016_Scanner-and-Hardware-Integration-Spec.md` | WP-C4, WP-C6, WP-C8, WP-D1, WP-D2, WP-D3, WP-D8, WP-HI1, WP-HI2, WP-HI3 |
| Duplicate input protection | DOC-016 | 12. Duplicate input protection | L223-L235 | `docs/source/v2/BKL-DOC-016_Scanner-and-Hardware-Integration-Spec.md` | WP-C4, WP-C6, WP-C8, WP-D1, WP-D2, WP-D3, WP-D8, WP-HI1, WP-HI2, WP-HI3 |
| Workstation setup | DOC-016 | 14. Workstation setup | L247-L256 | `docs/source/v2/BKL-DOC-016_Scanner-and-Hardware-Integration-Spec.md` | WP-C4, WP-C6, WP-C8, WP-D1, WP-D2, WP-D3, WP-D8, WP-HI1, WP-HI2, WP-HI3 |
| Scanner failure recovery | DOC-016 | 19. Failure recovery | L273-L287 | `docs/source/v2/BKL-DOC-016_Scanner-and-Hardware-Integration-Spec.md` | WP-C4, WP-C6, WP-C8, WP-D1, WP-D2, WP-D3, WP-D8, WP-HI1, WP-HI2, WP-HI3 |
| Data classification | DOC-017 | 2. Data classification | L137-L149 | `docs/source/v2/BKL-DOC-017_Security-Privacy-and-Child-Protection.md` | WP-F1, WP-C10, WP-C12, WP-C15, WP-D8, WP-HI2, WP-H1, WP-H2, WP-H3, WP-I2 |
| Child data protection | DOC-017 | 3. Child data protection | L150-L161 | `docs/source/v2/BKL-DOC-017_Security-Privacy-and-Child-Protection.md` | WP-F1, WP-C10, WP-C12, WP-C15, WP-D8, WP-HI2, WP-H1, WP-H2, WP-H3, WP-I2 |
| Threat model T-01..T-23 | DOC-017 | 6. Threat model | L180-L211 | `docs/source/v2/BKL-DOC-017_Security-Privacy-and-Child-Protection.md` | WP-F1, WP-C10, WP-C12, WP-C15, WP-D8, WP-HI2, WP-H1, WP-H2, WP-H3, WP-I2 |
| Authentication controls | DOC-017 | 7. Authentication | L212-L219 | `docs/source/v2/BKL-DOC-017_Security-Privacy-and-Child-Protection.md` | WP-F1, WP-C10, WP-C12, WP-C15, WP-D8, WP-HI2, WP-H1, WP-H2, WP-H3, WP-I2 |
| Role permissions matrix | DOC-017 | 9. Role permissions | L224-L248 | `docs/source/v2/BKL-DOC-017_Security-Privacy-and-Child-Protection.md` | WP-F1, WP-C10, WP-C12, WP-C15, WP-D8, WP-HI2, WP-H1, WP-H2, WP-H3, WP-I2 |
| Center isolation | DOC-017 | 10. Center isolation | L249-L252 | `docs/source/v2/BKL-DOC-017_Security-Privacy-and-Child-Protection.md` | WP-F1, WP-C10, WP-C12, WP-C15, WP-D8, WP-HI2, WP-H1, WP-H2, WP-H3, WP-I2 |
| Encryption | DOC-017 | 11. Encryption | L253-L256 | `docs/source/v2/BKL-DOC-017_Security-Privacy-and-Child-Protection.md` | WP-F1, WP-C10, WP-C12, WP-C15, WP-D8, WP-HI2, WP-H1, WP-H2, WP-H3, WP-I2 |
| Session security | DOC-017 | 12. Session security | L257-L260 | `docs/source/v2/BKL-DOC-017_Security-Privacy-and-Child-Protection.md` | WP-F1, WP-C10, WP-C12, WP-C15, WP-D8, WP-HI2, WP-H1, WP-H2, WP-H3, WP-I2 |
| Scanner/workstation security | DOC-017 | 14. Scanner/workstation security | L265-L280 | `docs/source/v2/BKL-DOC-017_Security-Privacy-and-Child-Protection.md` | WP-F1, WP-C10, WP-C12, WP-C15, WP-D8, WP-HI2, WP-H1, WP-H2, WP-H3, WP-I2 |
| Audit integrity | DOC-017 | 15. Audit integrity | L281-L284 | `docs/source/v2/BKL-DOC-017_Security-Privacy-and-Child-Protection.md` | WP-F1, WP-C10, WP-C12, WP-C15, WP-D8, WP-HI2, WP-H1, WP-H2, WP-H3, WP-I2 |
| Bangladesh legal considerations | DOC-017 | 19. Bangladesh legal considerations | L297-L316 | `docs/source/v2/BKL-DOC-017_Security-Privacy-and-Child-Protection.md` | WP-F1, WP-C10, WP-C12, WP-C15, WP-D8, WP-HI2, WP-H1, WP-H2, WP-H3, WP-I2 |
| Security acceptance criteria SAC-01..SAC-09 | DOC-017 | 21. Security acceptance criteria | L321-L349 | `docs/source/v2/BKL-DOC-017_Security-Privacy-and-Child-Protection.md` | WP-F1, WP-C10, WP-C12, WP-C15, WP-D8, WP-HI2, WP-H1, WP-H2, WP-H3, WP-I2 |
| NFR scan responsiveness | DOC-018 | 3. Scan responsiveness | L154-L166 | `docs/source/v2/BKL-DOC-018_Non-Functional-Requirements-NFR.md` | WP-C16, WP-D2, WP-G3, WP-G4, WP-I3 |
| NFR dashboard latency | DOC-018 | 4. Dashboard latency | L167-L177 | `docs/source/v2/BKL-DOC-018_Non-Functional-Requirements-NFR.md` | WP-C16, WP-D2, WP-G3, WP-G4, WP-I3 |
| NFR availability | DOC-018 | 5. Availability | L178-L191 | `docs/source/v2/BKL-DOC-018_Non-Functional-Requirements-NFR.md` | WP-C16, WP-D2, WP-G3, WP-G4, WP-I3 |
| NFR data persistence | DOC-018 | 7. Data persistence | L209-L226 | `docs/source/v2/BKL-DOC-018_Non-Functional-Requirements-NFR.md` | WP-C16, WP-D2, WP-G3, WP-G4, WP-I3 |
| NFR offline behaviour | DOC-018 | 9. Offline behaviour | L241-L253 | `docs/source/v2/BKL-DOC-018_Non-Functional-Requirements-NFR.md` | WP-C16, WP-D2, WP-G3, WP-G4, WP-I3 |
| NFR RPO and RTO | DOC-018 | 19. RPO and RTO | L407-L418 | `docs/source/v2/BKL-DOC-018_Non-Functional-Requirements-NFR.md` | WP-C16, WP-D2, WP-G3, WP-G4, WP-I3 |
| NFR validation summary | DOC-018 | 20. Validation summary | L419-L422 | `docs/source/v2/BKL-DOC-018_Non-Functional-Requirements-NFR.md` | WP-C16, WP-D2, WP-G3, WP-G4, WP-I3 |
| Instructor dashboard (Today) | DOC-019 | 2. Instructor dashboard | L135-L138 | `docs/source/v2/BKL-DOC-019_Reporting-and-Dashboard-Requirements.md` | WP-C3, WP-C9, WP-C11, WP-C13, WP-C14, WP-D4, WP-D7 |
| Daily reports | DOC-019 | 10. Daily reports | L167-L177 | `docs/source/v2/BKL-DOC-019_Reporting-and-Dashboard-Requirements.md` | WP-C3, WP-C9, WP-C11, WP-C13, WP-C14, WP-D4, WP-D7 |
| Periodic reports (monthly summary) | DOC-019 | 11. Periodic reports | L178-L190 | `docs/source/v2/BKL-DOC-019_Reporting-and-Dashboard-Requirements.md` | WP-C3, WP-C9, WP-C11, WP-C13, WP-C14, WP-D4, WP-D7 |
| Exports | DOC-019 | 14. Exports | L199-L202 | `docs/source/v2/BKL-DOC-019_Reporting-and-Dashboard-Requirements.md` | WP-C3, WP-C9, WP-C11, WP-C13, WP-C14, WP-D4, WP-D7 |
| Metric dictionary M01-M17 | DOC-019 | 15. Metric dictionary | L203-L227 | `docs/source/v2/BKL-DOC-019_Reporting-and-Dashboard-Requirements.md` | WP-C3, WP-C9, WP-C11, WP-C13, WP-C14, WP-D4, WP-D7 |
| Report calculations | DOC-019 | 16. Calculations | L228-L237 | `docs/source/v2/BKL-DOC-019_Reporting-and-Dashboard-Requirements.md` | WP-C3, WP-C9, WP-C11, WP-C13, WP-C14, WP-D4, WP-D7 |
| Hosting architecture | DOC-022 | 2. Hosting architecture | L129-L163 | `docs/source/v2/BKL-DOC-022_Deployment-and-Infrastructure-Plan.md` | WP-C16, WP-HI2, WP-H4, WP-I1, WP-I2, WP-I4, WP-J3 |
| CI/CD | DOC-022 | 12. CI/CD | L270-L273 | `docs/source/v2/BKL-DOC-022_Deployment-and-Infrastructure-Plan.md` | WP-C16, WP-HI2, WP-H4, WP-I1, WP-I2, WP-I4, WP-J3 |
| Configuration management | DOC-022 | 13. Configuration | L274-L277 | `docs/source/v2/BKL-DOC-022_Deployment-and-Infrastructure-Plan.md` | WP-C16, WP-HI2, WP-H4, WP-I1, WP-I2, WP-I4, WP-J3 |
| Rollback | DOC-022 | 15. Rollback | L288-L299 | `docs/source/v2/BKL-DOC-022_Deployment-and-Infrastructure-Plan.md` | WP-C16, WP-HI2, WP-H4, WP-I1, WP-I2, WP-I4, WP-J3 |
| Bangladesh deployment considerations | DOC-022 | 18. Bangladesh deployment considerations | L321-L337 | `docs/source/v2/BKL-DOC-022_Deployment-and-Infrastructure-Plan.md` | WP-C16, WP-HI2, WP-H4, WP-I1, WP-I2, WP-I4, WP-J3 |
| Backup frequency | DOC-023 | 3. Backup frequency | L146-L156 | `docs/source/v2/BKL-DOC-023_Backup-and-Disaster-Recovery-Plan.md` | WP-H4, WP-I2 |
| Backup retention | DOC-023 | 6. Retention | L165-L168 | `docs/source/v2/BKL-DOC-023_Backup-and-Disaster-Recovery-Plan.md` | WP-H4, WP-I2 |
| RPO | DOC-023 | 10. Recovery point objective (RPO) | L185-L188 | `docs/source/v2/BKL-DOC-023_Backup-and-Disaster-Recovery-Plan.md` | WP-H4, WP-I2 |
| RTO | DOC-023 | 11. Recovery time objective (RTO) | L189-L203 | `docs/source/v2/BKL-DOC-023_Backup-and-Disaster-Recovery-Plan.md` | WP-H4, WP-I2 |
| Monitoring | DOC-024 | 6. Monitoring | L151-L154 | `docs/source/v2/BKL-DOC-024_DevOps-Monitoring-Maintenance-and-Operations-Runbook.md` | WP-C8, WP-C16, WP-D3, WP-H4, WP-H5, WP-I1, WP-I3, WP-I4, WP-J3 |
| Alerts | DOC-024 | 8. Alerts | L168-L189 | `docs/source/v2/BKL-DOC-024_DevOps-Monitoring-Maintenance-and-Operations-Runbook.md` | WP-C8, WP-C16, WP-D3, WP-H4, WP-H5, WP-I1, WP-I3, WP-I4, WP-J3 |
| Scanner health | DOC-024 | 9. Scanner health | L190-L193 | `docs/source/v2/BKL-DOC-024_DevOps-Monitoring-Maintenance-and-Operations-Runbook.md` | WP-C8, WP-C16, WP-D3, WP-H4, WP-H5, WP-I1, WP-I3, WP-I4, WP-J3 |
| Application updates (station) | DOC-024 | 4. Application updates | L137-L140 | `docs/source/v2/BKL-DOC-024_DevOps-Monitoring-Maintenance-and-Operations-Runbook.md` | WP-C8, WP-C16, WP-D3, WP-H4, WP-H5, WP-I1, WP-I3, WP-I4, WP-J3 |
| Privacy data inventory | DOC-050 | 6. Data inventory | L178-L200 | `docs/source/v2/BKL-DOC-050_Privacy-Impact-Assessment-Child-DPIA.md` | WP-C15, WP-H1, WP-H3 |
| Data not collected in phase one | DOC-050 | 7. Data not collected in phase one | L201-L204 | `docs/source/v2/BKL-DOC-050_Privacy-Impact-Assessment-Child-DPIA.md` | WP-C15, WP-H1, WP-H3 |
| Transfer and hosting location | DOC-050 | 9. Transfer and hosting location | L213-L216 | `docs/source/v2/BKL-DOC-050_Privacy-Impact-Assessment-Child-DPIA.md` | WP-C15, WP-H1, WP-H3 |
| Data subject rights | DOC-050 | 13. Data subject rights | L258-L268 | `docs/source/v2/BKL-DOC-050_Privacy-Impact-Assessment-Child-DPIA.md` | WP-C15, WP-H1, WP-H3 |
| Questions for counsel | DOC-050 | 18. Questions for counsel | L301-L318 | `docs/source/v2/BKL-DOC-050_Privacy-Impact-Assessment-Child-DPIA.md` | WP-C15, WP-H1, WP-H3 |
| Consumer conventions (API) | DOC-051 | 3. Conventions every consumer must follow | L144-L158 | `docs/source/v2/BKL-DOC-051_API-Consumer-and-Future-IMS-Integration-Guide.md` | WP-B1, WP-B2, WP-J1 |
| Identifiers and linking rules (future IMS) | DOC-051 | 9.4 Identifiers and linking rules | L286-L303 | `docs/source/v2/BKL-DOC-051_API-Consumer-and-Future-IMS-Integration-Guide.md` | WP-B1, WP-B2, WP-J1 |
| Not built in phase one (integration) | DOC-051 | 9.11 Not built in phase one | L409-L412 | `docs/source/v2/BKL-DOC-051_API-Consumer-and-Future-IMS-Integration-Guide.md` | WP-B1, WP-B2, WP-J1 |
| Key parameters (provisional values) | QA-001 | 5.3 Key parameters | L207-L223 | `docs/source/v2/BKL-QA-001_Cross-Document-Consistency-Audit-Report.md` | WP-K1, WP-F2 |
| Conflicts between tracks | QA-001 | 7. Conflicts between tracks and how the set resolves them | L272-L308 | `docs/source/v2/BKL-QA-001_Cross-Document-Consistency-Audit-Report.md` | WP-K1, WP-F2 |
| Contradictions and gaps fixed | QA-001 | 8. Contradictions and gaps fixed during the audit | L309-L330 | `docs/source/v2/BKL-QA-001_Cross-Document-Consistency-Audit-Report.md` | WP-K1, WP-F2 |
| Open issues | QA-001 | 9. Open issues that are not contradictions | L331-L347 | `docs/source/v2/BKL-QA-001_Cross-Document-Consistency-Audit-Report.md` | WP-K1, WP-F2 |
| Risks RSK-* | DOC-030 (workbook) | Sheet: Risks | L217-L269 | `docs/source/v2/BKL-DOC-030_Master-Risk-Assumption-Dependency-Decision-OQ-Register.xlsx.md` | WP-K1, WP-A1 |
| Assumptions ASM-* | DOC-030 (workbook) | Sheet: Assumptions | L270-L304 | `docs/source/v2/BKL-DOC-030_Master-Risk-Assumption-Dependency-Decision-OQ-Register.xlsx.md` | WP-K1, WP-A1 |
| Dependencies DEP-* | DOC-030 (workbook) | Sheet: Dependencies | L305-L325 | `docs/source/v2/BKL-DOC-030_Master-Risk-Assumption-Dependency-Decision-OQ-Register.xlsx.md` | WP-K1, WP-A1 |
| Decisions DEC-001..DEC-030 | DOC-030 (workbook) | Sheet: Decisions | L326-L362 | `docs/source/v2/BKL-DOC-030_Master-Risk-Assumption-Dependency-Decision-OQ-Register.xlsx.md` | WP-K1, WP-A1 |
| Architecture decision records (ADRs) | DOC-030 (workbook) | Sheet: ADRs | L363-L382 | `docs/source/v2/BKL-DOC-030_Master-Risk-Assumption-Dependency-Decision-OQ-Register.xlsx.md` | WP-K1, WP-A1 |
| Open questions OQ-001..OQ-055 | DOC-030 (workbook) | Sheet: Open questions | L383-L442 | `docs/source/v2/BKL-DOC-030_Master-Risk-Assumption-Dependency-Decision-OQ-Register.xlsx.md` | WP-K1, WP-A1 |
| Conflicts CNF-01..CNF-30 | DOC-030 (workbook) | Sheet: Conflicts | L443-L477 | `docs/source/v2/BKL-DOC-030_Master-Risk-Assumption-Dependency-Decision-OQ-Register.xlsx.md` | WP-K1, WP-A1 |
| Requirements register (REG-002) | REG-002 (workbook) | Sheet: Requirements | L17-L475 | `docs/source/v2/BKL-REG-002_Master-Requirements-Traceability-Matrix.xlsx.md` | WP-K1 |

## Section map (19 documents, 465 sections)

### DOC-003 - `docs/source/v2/BKL-DOC-003_Product-Requirements-Document-PRD.md`

| Section | Lines |
|---|---|
| 1. Introduction | L176-L179 |
| 2. Purpose, scope and how to read this document | L180-L197 |
| 3. Product overview | L198-L205 |
| 4. Business context | L206-L209 |
| 5. Problem statement | L210-L213 |
| 6. Product objectives | L214-L230 |
| 7. Stakeholders | L231-L245 |
| 8. User personas | L246-L256 |
| 9. User stories | L257-L275 |
| 10. Functional requirements | L276-L489 |
| 10.1 Scan capture at the scanning station (SCN) | L280-L296 |
| 10.2 Attendance interpretation (ATT) | L297-L319 |
| 10.3 Child feedback (CHD) | L320-L329 |
| 10.4 Live dashboard (DSH) | L330-L340 |
| 10.5 Attendance history (HIS) | L341-L348 |
| 10.6 Manual entry and correction (COR) | L349-L362 |
| 10.7 Day close and incomplete sessions (DAY) | L363-L370 |
| 10.8 Student management (STU) | L371-L382 |
| 10.9 Worksheet code (credential) management (CRD) | L383-L392 |
| 10.10 Center management and settings (CEN) | L393-L399 |
| 10.11 Users, roles and authentication (USR) | L400-L411 |
| 10.12 Station, scanner and readiness (DEV) | L412-L422 |
| 10.13 Reports and exports (RPT) | L423-L435 |
| 10.14 Student data import (IMP) | L436-L444 |
| 10.15 Offline tolerance and synchronization (OFF) | L445-L455 |
| 10.16 Audit trail (AUD) | L456-L463 |
| 10.17 Paper fallback (FBK) | L464-L469 |
| 10.18 Language and localization (LOC) | L470-L477 |
| 10.19 Integration readiness and data rights (INT) | L478-L489 |
| 11. Feature specifications | L490-L504 |
| 12. Attendance behaviour | L505-L512 |
| 13. Student management | L513-L526 |
| 14. Center management | L527-L535 |
| 15. Staff and permissions | L536-L553 |
| 16. Scanner interaction | L554-L566 |
| 17. Live dashboard | L567-L574 |
| 18. Attendance history | L575-L578 |
| 19. Manual correction | L579-L582 |
| 20. Reporting | L583-L586 |
| 21. Exception handling | L587-L601 |
| 22. Child-friendly UX requirements | L602-L617 |
| 23. Privacy and security requirements | L618-L634 |
| 24. Business rules | L635-L679 |
| 25. Acceptance criteria | L680-L695 |
| 26. MVP and release scope | L696-L703 |
| 27. Dependencies | L704-L714 |
| 28. Assumptions | L715-L730 |
| 29. Risks | L731-L744 |
| 30. Open questions | L745-L762 |
| 31. Success metrics | L763-L766 |

### DOC-004 - `docs/source/v2/BKL-DOC-004_Software-Requirements-Specification-SRS.md`

| Section | Lines |
|---|---|
| 1. Purpose, scope and how to read this document | L110-L124 |
| 2. Scope and system context | L125-L148 |
| 3. User classes | L149-L161 |
| 4. System interfaces | L162-L175 |
| 5. Functional requirements | L176-L194 |
| 6. Business rules | L195-L198 |
| 7. Input/output requirements | L199-L210 |
| 8. Validation rules | L211-L223 |
| 9. State transitions | L224-L231 |
| 10. Data requirements | L232-L260 |
| 11. Error handling | L261-L288 |
| 12. Security requirements | L289-L309 |
| 13. Non-functional references | L310-L313 |
| 14. External interface requirements | L314-L317 |
| 15. System constraints | L318-L333 |
| 16. Acceptance criteria | L334-L337 |
| 17. Requirements traceability | L338-L386 |

### DOC-005 - `docs/source/v2/BKL-DOC-005_Business-Rules-and-Attendance-States.md`

| Section | Lines |
|---|---|
| 1. Purpose, scope and how to read this document | L118-L132 |
| 2. Business terminology | L133-L175 |
| 3. Attendance event definitions | L176-L179 |
| 4. Session definitions | L180-L190 |
| 5. Arrival rules | L191-L203 |
| 6. Departure rules | L204-L214 |
| 7. Duplicate scan rules | L215-L227 |
| 8. Unknown identifier rules | L228-L239 |
| 9. Child feedback rules | L240-L249 |
| 10. Multiple-visit rules | L250-L266 |
| 11. Incomplete-session rules | L267-L277 |
| 12. Stay-duration calculations | L278-L288 |
| 13. Timestamp rules | L289-L300 |
| 14. Student-status rules | L301-L304 |
| 15. Correction rules | L305-L327 |
| 16. Audit requirements | L328-L337 |
| 17. State-transition diagrams | L338-L359 |
| 18. Invalid transitions | L360-L367 |
| 19. Recovery scenarios | L368-L380 |
| 20. Acceptance examples | L381-L404 |
| 21. Open questions affecting this document | L405-L418 |

### DOC-011 - `docs/source/v2/BKL-DOC-011_System-Design-Document-SDD.md`

| Section | Lines |
|---|---|
| 1. Purpose, scope and how to read this document | L136-L150 |
| 2. Architecture overview | L151-L160 |
| 3. Architecture objectives | L161-L177 |
| 4. Architectural decisions | L178-L194 |
| 5. System context diagram | L195-L198 |
| 6. Deployment diagram | L199-L208 |
| 7. Component architecture | L209-L236 |
| 8. Frontend architecture | L237-L246 |
| 9. Backend architecture | L247-L258 |
| 10. Scanner integration | L259-L268 |
| 11. Attendance event processing | L269-L284 |
| 12. Attendance state model | L285-L292 |
| 13. Student management | L293-L296 |
| 14. Database interaction | L297-L304 |
| 15. API boundary | L305-L312 |
| 16. Multi-center architecture | L313-L316 |
| 17. Live updates | L317-L320 |
| 18. Security architecture | L321-L330 |
| 19. Offline strategy, if approved | L331-L338 |
| 20. Data synchronization, if required | L339-L342 |
| 21. Error handling | L343-L346 |
| 22. Logging and monitoring | L347-L350 |
| 23. Backup and recovery architecture | L351-L358 |
| 24. Deployment environments | L359-L370 |
| 25. Scalability | L371-L374 |
| 26. Reliability | L375-L378 |
| 27. Future IMS integration boundaries | L379-L388 |
| 28. Architectural risks | L389-L406 |
| 29. Architecture Decision Records | L407-L428 |
| 30. Open questions affecting this document | L429-L442 |

### DOC-012 - `docs/source/v2/BKL-DOC-012_Technical-Requirements-Document-TRD.md`

| Section | Lines |
|---|---|
| 1. Purpose, scope and how to read this document | L120-L134 |
| 2. Application technology requirements | L135-L145 |
| 3. Frontend requirements | L146-L153 |
| 4. Backend requirements | L154-L159 |
| 5. Programming-language/framework evaluation | L160-L182 |
| 6. Database technology | L183-L186 |
| 7. Hosting | L187-L201 |
| 8. Operating systems | L202-L209 |
| 9. Browsers | L210-L213 |
| 10. Scanner protocols | L214-L224 |
| 11. Hardware requirements | L225-L236 |
| 12. Network requirements | L237-L240 |
| 13. Security requirements | L241-L244 |
| 14. Development environment | L245-L250 |
| 15. Testing environment | L251-L254 |
| 16. Deployment requirements | L255-L262 |
| 17. Infrastructure requirements | L263-L272 |
| 18. Monitoring | L273-L276 |
| 19. Backup | L277-L280 |
| 20. Technical dependencies | L281-L292 |
| 21. Technology selection rationale | L293-L296 |
| 22. Open questions affecting this document | L297-L307 |

### DOC-013 - `docs/source/v2/BKL-DOC-013_Database-Design-and-ERD.md`

| Section | Lines |
|---|---|
| 1. Purpose, scope and how to read this document | L168-L182 |
| 2. Data architecture | L183-L190 |
| 3. Conceptual entities | L191-L219 |
| 4. Entity relationships | L220-L234 |
| 5. ERD | L235-L242 |
| 6. Student identity | L243-L246 |
| 7. Worksheet identifier | L247-L258 |
| 8. Center assignment | L259-L262 |
| 9. Program enrollment | L263-L266 |
| 10. Staff and roles | L267-L270 |
| 11. Attendance events | L271-L274 |
| 12. Attendance sessions | L275-L278 |
| 13. Manual correction | L279-L282 |
| 14. Audit history | L283-L286 |
| 15. Data integrity | L287-L301 |
| 16. Indexing | L302-L315 |
| 17. Transactions | L316-L319 |
| 18. Data retention | L320-L332 |
| 19. Future external identifiers | L333-L336 |
| 20. Migration considerations | L337-L340 |
| 21. Logical tables | L341-L663 |
| 21.1 center | L343-L355 |
| 21.2 program | L356-L365 |
| 21.3 student | L366-L383 |
| 21.4 student_center_assignment | L384-L396 |
| 21.5 program_enrollment | L397-L409 |
| 21.6 scan_credential | L410-L422 |
| 21.7 credential_assignment | L423-L435 |
| 21.8 external_identifier | L436-L448 |
| 21.9 staff_user | L449-L462 |
| 21.10 role_assignment | L463-L475 |
| 21.11 device | L476-L489 |
| 21.12 raw_scan_event | L490-L506 |
| 21.13 attendance_event | L507-L523 |
| 21.14 attendance_session | L524-L538 |
| 21.15 correction | L539-L554 |
| 21.16 reporting_period | L555-L565 |
| 21.17 audit_event | L566-L581 |
| 21.18 configuration | L582-L594 |
| 21.19 import_batch | L595-L606 |
| 21.20 export_log | L607-L619 |
| 21.21 monthly_summary | L620-L631 |
| 21.22 outbox | L632-L642 |
| 21.23 idempotency_key | L643-L653 |
| 21.24 station_local_store (IndexedDB) | L654-L663 |
| 22. Open questions affecting this document | L664-L678 |

### DOC-014 - `docs/source/v2/BKL-DOC-014_Data-Dictionary-and-Data-Governance.md`

| Section | Lines |
|---|---|
| 1. Purpose, scope and how to read this document | L160-L174 |
| 2. Entity catalogue | L175-L203 |
| 3. Field definitions | L204-L480 |
| 3.1 center | L208-L218 |
| 3.2 program | L219-L226 |
| 3.3 student | L227-L242 |
| 3.4 student_center_assignment | L243-L253 |
| 3.5 program_enrollment | L254-L264 |
| 3.6 scan_credential | L265-L275 |
| 3.7 credential_assignment | L276-L286 |
| 3.8 external_identifier | L287-L297 |
| 3.9 staff_user | L298-L309 |
| 3.10 role_assignment | L310-L320 |
| 3.11 device | L321-L332 |
| 3.12 raw_scan_event | L333-L347 |
| 3.13 attendance_event | L348-L362 |
| 3.14 attendance_session | L363-L375 |
| 3.15 correction | L376-L389 |
| 3.16 reporting_period | L390-L398 |
| 3.17 audit_event | L399-L412 |
| 3.18 configuration | L413-L423 |
| 3.19 import_batch | L424-L433 |
| 3.20 export_log | L434-L444 |
| 3.21 monthly_summary | L445-L454 |
| 3.22 outbox | L455-L463 |
| 3.23 idempotency_key | L464-L472 |
| 3.24 station_local_store (IndexedDB) | L473-L480 |
| 4. Data types | L481-L484 |
| 5. Required/optional status | L485-L488 |
| 6. Validation | L489-L511 |
| 6.1 Import validation (FR-092 to FR-095) | L501-L511 |
| 7. Relationships | L512-L515 |
| 8. Data ownership | L516-L526 |
| 9. Sensitivity classification | L527-L537 |
| 10. Access permissions | L538-L541 |
| 11. Retention | L542-L545 |
| 12. Correction | L546-L549 |
| 13. Deletion | L550-L553 |
| 14. Data quality | L554-L566 |
| 15. External mapping | L567-L570 |
| 16. Governance responsibilities | L571-L585 |
| 17. Open questions affecting this document | L586-L598 |

### DOC-015 - `docs/source/v2/BKL-DOC-015_API-Specification.md`

| Section | Lines |
|---|---|
| 1. Purpose, scope and how to read this document | L120-L134 |
| 2. API design principles | L135-L144 |
| 3. API readiness definition | L145-L159 |
| 4. Internal service interfaces | L160-L174 |
| 5. Resource inventory | L175-L199 |
| 6. Endpoint descriptions | L200-L232 |
| 7. Request/response contracts | L233-L238 |
| 8. Validation | L239-L242 |
| 9. Authentication | L243-L251 |
| 10. Authorization | L252-L255 |
| 11. Versioning | L256-L259 |
| 12. Pagination | L260-L263 |
| 13. Filtering | L264-L267 |
| 14. Error handling | L268-L285 |
| 15. Idempotency | L286-L289 |
| 16. Attendance event delivery | L290-L293 |
| 17. Audit | L294-L297 |
| 18. Integration boundaries | L298-L305 |
| 19. Future IMS synchronization | L306-L309 |
| 20. Security | L310-L313 |
| 21. Example requests/responses | L314-L460 |
| 22. Open questions affecting this document | L461-L470 |

### DOC-016 - `docs/source/v2/BKL-DOC-016_Scanner-and-Hardware-Integration-Spec.md`

| Section | Lines |
|---|---|
| 1. Purpose, scope and how to read this document | L124-L138 |
| 2. Worksheet identifier assumptions | L139-L151 |
| 3. Confirmed supported code types | L152-L155 |
| 4. Scanner category | L156-L159 |
| 5. Exact model, if verified | L160-L170 |
| 6. Connection protocol | L171-L174 |
| 7. USB HID or other integration | L175-L184 |
| 8. Browser/desktop implications | L185-L188 |
| 9. Device readiness | L189-L206 |
| 10. Connection monitoring | L207-L210 |
| 11. Input parsing | L211-L222 |
| 12. Duplicate input protection | L223-L235 |
| 13. Device configuration | L236-L246 |
| 14. Workstation setup | L247-L256 |
| 15. Power requirements | L257-L260 |
| 16. Physical placement | L261-L264 |
| 17. Child accessibility | L265-L268 |
| 18. Cable safety | L269-L272 |
| 19. Failure recovery | L273-L287 |
| 20. Installation | L288-L291 |
| 21. Testing | L292-L295 |
| 22. Maintenance | L296-L301 |
| 23. Replacement | L302-L305 |
| 24. Open questions affecting this document | L306-L320 |

### DOC-017 - `docs/source/v2/BKL-DOC-017_Security-Privacy-and-Child-Protection.md`

| Section | Lines |
|---|---|
| 1. Purpose, scope and how to read this document | L120-L136 |
| 2. Data classification | L137-L149 |
| 3. Child data protection | L150-L161 |
| 4. Data minimization | L162-L165 |
| 5. Privacy principles | L166-L179 |
| 6. Threat model | L180-L211 |
| 7. Authentication | L212-L219 |
| 8. Authorization | L220-L223 |
| 9. Role permissions | L224-L248 |
| 10. Center isolation | L249-L252 |
| 11. Encryption | L253-L256 |
| 12. Session security | L257-L260 |
| 13. API security | L261-L264 |
| 14. Scanner/workstation security | L265-L280 |
| 15. Audit integrity | L281-L284 |
| 16. Backup security | L285-L288 |
| 17. Data retention | L289-L292 |
| 18. Incident response | L293-L296 |
| 19. Bangladesh legal considerations | L297-L316 |
| 20. International frameworks | L317-L320 |
| 21. Security acceptance criteria | L321-L349 |
| 22. Open questions affecting this document | L350-L363 |

### DOC-018 - `docs/source/v2/BKL-DOC-018_Non-Functional-Requirements-NFR.md`

| Section | Lines |
|---|---|
| 1. Purpose, scope and how to read this document | L118-L134 |
| 2. Performance | L135-L153 |
| 3. Scan responsiveness | L154-L166 |
| 4. Dashboard latency | L167-L177 |
| 5. Availability | L178-L191 |
| 6. Reliability | L192-L208 |
| 7. Data persistence | L209-L226 |
| 8. Recovery | L227-L240 |
| 9. Offline behaviour | L241-L253 |
| 10. Security | L254-L273 |
| 11. Privacy | L274-L289 |
| 12. Accessibility | L290-L305 |
| 13. Usability | L306-L327 |
| 14. Compatibility | L328-L341 |
| 15. Scalability | L342-L354 |
| 16. Maintainability | L355-L371 |
| 17. Observability | L372-L390 |
| 18. Backup | L391-L406 |
| 19. RPO and RTO | L407-L418 |
| 20. Validation summary | L419-L422 |
| 21. Open questions affecting this document | L423-L433 |

### DOC-019 - `docs/source/v2/BKL-DOC-019_Reporting-and-Dashboard-Requirements.md`

| Section | Lines |
|---|---|
| 1. Purpose, scope and how to read this document | L118-L134 |
| 2. Instructor dashboard | L135-L138 |
| 3. Center manager dashboard | L139-L142 |
| 4. Head-office reporting, if approved | L143-L146 |
| 5. Current presence | L147-L150 |
| 6. Arrivals/departures | L151-L154 |
| 7. Duration | L155-L158 |
| 8. Student history | L159-L162 |
| 9. Incomplete sessions | L163-L166 |
| 10. Daily reports | L167-L177 |
| 11. Periodic reports | L178-L190 |
| 12. Filters | L191-L194 |
| 13. Search | L195-L198 |
| 14. Exports | L199-L202 |
| 15. Metric dictionary | L203-L227 |
| 16. Calculations | L228-L237 |
| 17. Permissions | L238-L241 |
| 18. Privacy | L242-L245 |
| 19. Data quality | L246-L249 |
| 20. Acceptance criteria | L250-L272 |
| 21. Open questions affecting this document | L273-L283 |

### DOC-022 - `docs/source/v2/BKL-DOC-022_Deployment-and-Infrastructure-Plan.md`

| Section | Lines |
|---|---|
| 1. Purpose, scope and how to read this document | L114-L128 |
| 2. Hosting architecture | L129-L163 |
| 3. Server requirements | L164-L173 |
| 4. Database hosting | L174-L177 |
| 5. Environment setup | L178-L192 |
| 6. Network | L193-L202 |
| 7. Workstation setup | L203-L218 |
| 8. Scanner installation | L219-L234 |
| 9. Security configuration | L235-L247 |
| 10. Domain and TLS | L248-L251 |
| 11. Deployment procedure | L252-L269 |
| 12. CI/CD | L270-L273 |
| 13. Configuration | L274-L277 |
| 14. Release management | L278-L287 |
| 15. Rollback | L288-L299 |
| 16. Verification | L300-L303 |
| 17. Production readiness | L304-L320 |
| 18. Bangladesh deployment considerations | L321-L337 |
| 19. Open questions affecting this document | L338-L350 |

### DOC-023 - `docs/source/v2/BKL-DOC-023_Backup-and-Disaster-Recovery-Plan.md`

| Section | Lines |
|---|---|
| 1. Purpose, scope and how to read this document | L112-L126 |
| 2. Backup scope | L127-L145 |
| 3. Backup frequency | L146-L156 |
| 4. Storage | L157-L160 |
| 5. Encryption | L161-L164 |
| 6. Retention | L165-L168 |
| 7. Off-site copies | L169-L172 |
| 8. Backup monitoring | L173-L180 |
| 9. Restoration | L181-L184 |
| 10. Recovery point objective (RPO) | L185-L188 |
| 11. Recovery time objective (RTO) | L189-L203 |
| 12. Database recovery | L204-L221 |
| 13. Center workstation recovery | L222-L225 |
| 14. Computer replacement | L226-L239 |
| 15. Failure scenarios | L240-L263 |
| 16. Disaster recovery responsibilities | L264-L276 |
| 17. Restoration test procedures | L277-L300 |
| 18. Open questions affecting this document | L301-L311 |

### DOC-024 - `docs/source/v2/BKL-DOC-024_DevOps-Monitoring-Maintenance-and-Operations-Runbook.md`

| Section | Lines |
|---|---|
| 1. Purpose, scope and how to read this document | L114-L128 |
| 2. Environment management | L129-L132 |
| 3. Deployment | L133-L136 |
| 4. Application updates | L137-L140 |
| 5. Database operations | L141-L150 |
| 6. Monitoring | L151-L154 |
| 7. Logs | L155-L167 |
| 8. Alerts | L168-L189 |
| 9. Scanner health | L190-L193 |
| 10. Infrastructure health | L194-L207 |
| 11. Security patching | L208-L211 |
| 12. Backup monitoring | L212-L215 |
| 13. Troubleshooting | L216-L375 |
| 14. Error handling | L376-L379 |
| 15. Rollback | L380-L383 |
| 16. Routine maintenance | L384-L401 |
| 17. Incident response procedures | L402-L428 |
| 18. Release testing link | L429-L441 |
| 19. Open questions affecting this document | L442-L452 |

### DOC-050 - `docs/source/v2/BKL-DOC-050_Privacy-Impact-Assessment-Child-DPIA.md`

| Section | Lines |
|---|---|
| 1. Purpose, scope and how to read this document | L118-L137 |
| 2. Why a child-focused assessment is needed | L138-L141 |
| 3. Legal and child-rights frame (to verify) | L142-L158 |
| 4. Description of the processing | L159-L168 |
| 5. Roles: fiduciary, processor and sub-processors | L169-L177 |
| 6. Data inventory | L178-L200 |
| 7. Data not collected in phase one | L201-L204 |
| 8. Data flows | L205-L212 |
| 9. Transfer and hosting location | L213-L216 |
| 10. Necessity and proportionality | L217-L228 |
| 11. Consultation | L229-L232 |
| 12. Risk assessment | L233-L257 |
| 13. Data subject rights | L258-L268 |
| 14. Retention | L269-L280 |
| 15. Security measures (summary) | L281-L292 |
| 16. Best interests of the child | L293-L296 |
| 17. Privacy notice outline | L297-L300 |
| 18. Questions for counsel | L301-L318 |
| 19. Residual risk and sign-off | L319-L332 |
| 20. Review triggers and review log | L333-L358 |
| 21. Open questions affecting this document | L359-L375 |

### DOC-051 - `docs/source/v2/BKL-DOC-051_API-Consumer-and-Future-IMS-Integration-Guide.md`

| Section | Lines |
|---|---|
| 1. Purpose, scope and how to read this document | L118-L132 |
| 2. Who consumes the API in phase one | L133-L143 |
| 3. Conventions every consumer must follow | L144-L158 |
| 4. Authentication for consumers | L159-L166 |
| 5. Idempotency and retries | L167-L184 |
| 6. Example consumer flows (illustrative) | L185-L217 |
| 7. Versioning and deprecation | L218-L227 |
| 8. Data handling rules for every consumer | L228-L237 |
| 9. Phase two: framing a future IMS integration | L238-L412 |
| 9.1 What is known and what is not | L243-L253 |
| 9.2 Readiness levels | L254-L266 |
| 9.3 Candidate use cases | L267-L285 |
| 9.4 Identifiers and linking rules | L286-L303 |
| 9.5 Ownership models | L304-L315 |
| 9.6 Synchronization approaches | L316-L329 |
| 9.7 Future integration security (designed, not issued) | L330-L339 |
| 9.8 Conflict defaults | L340-L353 |
| 9.9 IMS discovery questionnaire | L354-L386 |
| 9.10 Integration risks | L387-L408 |
| 9.11 Not built in phase one | L409-L412 |
| 10. Open questions affecting this document | L413-L427 |

### DOC-054 - `docs/source/v2/BKL-DOC-054_Incident-Response-and-Security-Incident-Playbook.md`

| Section | Lines |
|---|---|
| 1. Purpose, scope and how to read this document | L106-L121 |
| 2. Legal frame for notifications (to verify) | L122-L133 |
| 3. Severity | L134-L146 |
| 4. Roles | L147-L161 |
| 5. Detection sources | L162-L173 |
| 6. Response steps | L174-L192 |
| 7. Evidence preservation | L193-L204 |
| 8. Playbooks | L205-L229 |
| 9. Notification decisions | L230-L241 |
| 10. Communication templates | L242-L266 |
| 11. Contacts | L267-L280 |
| 12. Exercises | L281-L290 |
| 13. Post-incident review | L291-L303 |
| 14. Measures | L304-L317 |
| 15. Open questions affecting this document | L318-L331 |

### QA-001 - `docs/source/v2/BKL-QA-001_Cross-Document-Consistency-Audit-Report.md`

| Section | Lines |
|---|---|
| 1. Purpose, scope and how to read this document | L104-L121 |
| 2. Audit method | L122-L131 |
| 3. Summary | L132-L144 |
| 4. Part 12 checks | L145-L176 |
| 5. Add-on checks | L177-L239 |
| 5.1 Files, tracks and IDs | L179-L193 |
| 5.2 Terminology | L194-L206 |
| 5.3 Key parameters | L207-L223 |
| 5.4 Requirements, tests and commercial rules | L224-L239 |
| 6. Research coverage by track | L240-L271 |
| 7. Conflicts between tracks and how the set resolves them | L272-L308 |
| 8. Contradictions and gaps fixed during the audit | L309-L330 |
| 9. Open issues that are not contradictions | L331-L347 |
| 10. Conclusion | L348-L353 |
