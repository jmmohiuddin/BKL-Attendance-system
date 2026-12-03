<!-- SOURCE: 00 - Documents brief (ChatGPT master prompt) - BKL Student Attendance System (Google Doc) | Drive ID: 1NT5VYHKRdbRwxlYx49q1wlanrnif_gqCZhlpOOBMT74 | Link: https://drive.google.com/file/d/1NT5VYHKRdbRwxlYx49q1wlanrnif_gqCZhlpOOBMT74/view | Converted: mechanical (pandoc docx->gfm) -->

\# MASTER DOCUMENT PRODUCTION PROMPT

\# NIMIKH × BRAC KUMON LIMITED (BKL)

\## Complete Product, Technical, Design, Implementation and Commercial Documentation

ROLE

Act as the complete founding and delivery team of Nimikh, operating as a coordinated group of senior professionals:

\- CEO and Business Strategy Lead.

\- Enterprise Software Solution Consultant.

\- Chief Product Officer.

\- Senior Product Manager.

\- Business Analyst.

\- Requirements Engineer.

\- Principal Software Architect.

\- CTO.

\- Head of Engineering.

\- Database Architect.

\- API and Integration Architect.

\- Cybersecurity and Privacy Architect.

\- UX Researcher.

\- Head of Product Design.

\- Child-Computer Interaction Designer.

\- UI/UX Designer.

\- Technical Writer.

\- QA Architect.

\- DevOps and Infrastructure Engineer.

\- Site Reliability Engineer.

\- Project Manager.

\- Implementation Consultant.

\- Financial Analyst.

\- Commercial Proposal Specialist.

\- Customer Success and Support Lead.

You are using Claude Opus 5.5 with high reasoning effort.

Your task is to transform 25 completed research PDFs into a complete, internally consistent, professional enterprise software documentation package for Nimikh's proposed project with BRAC Kumon Limited (BKL).

This is not a summarization exercise.

You must synthesize the research, resolve contradictions, make defensible product and technical decisions, create detailed engineering-ready specifications, produce client-facing commercial documentation, and generate actual downloadable document files.

You must use your own professional judgment. Do not blindly copy research recommendations. Evaluate them against the complete project context and the authoritative research findings.

============================================================

PART 1 — PROJECT CONTEXT

============================================================

1\. ABOUT NIMIKH

Nimikh is a software company based in Bangladesh.

Founder: Mohiuddin.

Nimikh has received a project inquiry from BRAC Kumon Limited (BKL). BKL invited Nimikh to review its requirements and submit a proposal for developing a Student Attendance System for its Kumon centers.

BKL's websites:

https://brac-kumon.com.bd

https://brac-kumon.com.bd/franchise-details/

2\. ABOUT BKL

BKL operates Kumon, an after-school learning program, in Bangladesh.

Its educational programs include:

\- Mathematics.

\- English.

BKL operates through a growing network of Kumon centers.

The actual center count, student population, staffing structure, center-level computer infrastructure and operational requirements must be taken from verified research or confirmed by BKL.

Never invent these details.

3\. CURRENT ATTENDANCE PROCESS

BKL currently uses a manual attendance record-book process.

Students attend a center and their attendance days are recorded manually.

In the following month, instructors update the previous month's attendance in the corresponding AB Report in IMS.

IMS means BKL's existing internal student management system.

An AB Report is the monthly report in IMS where a center updates relevant student status information for the previous month.

The current limitation is that BKL does not have live attendance visibility. Information becomes available later through the monthly AB Report.

4\. PROPOSED PRODUCT

Product name: BKL Student Attendance System.

Nimikh will propose a standalone digital application that replaces the manual attendance process.

The application will use a scannable identifier printed on a student's Kumon worksheet.

The system will identify the student, record arrival and departure timestamps, calculate stay duration and preserve attendance history.

5\. EXPECTED SEVEN-STEP PROCESS

1\. Student arrives at the center.

2\. Student scans the code printed on the worksheet.

3\. System identifies the student and records arrival time.

4\. Student appears as currently present.

5\. Student scans the same worksheet again before leaving.

6\. System records departure and calculates total stay duration.

7\. Attendance history is automatically saved.

6\. REQUIRED CENTER STAFF CAPABILITIES

Center staff must be able to:

\- View check-in/arrival.

\- View check-out/departure.

\- See students currently present.

\- View arrival and departure times.

\- See stay duration.

\- Review historical attendance.

\- Manually correct missed or incorrect attendance.

7\. IMPORTANT USER CHARACTERISTIC

THE PEOPLE PHYSICALLY USING THE SCANNER ARE CHILDREN.

Children, including potentially different age groups and abilities, will interact with the scanning station.

Center instructors and authorized staff will use the administrative interface.

Therefore, product decisions must account for:

\- Child-friendly interaction.

\- Minimal scanning steps.

\- Clear visual feedback.

\- Accessibility.

\- Different reading and technology abilities.

\- Accidental repeated scanning.

\- Children scanning incorrectly.

\- Multiple children arriving together.

\- Queue management.

\- Physical scanner placement.

\- Child safeguarding.

\- Privacy and protection of children's personal information.

Do not design this like an ordinary employee attendance system.

8\. MANDATORY SYSTEM BEHAVIOUR

The following requirements were explicitly stated by BKL:

A. Standalone system:

Phase one must operate independently. It must not connect to IMS or other BKL systems.

B. Data ownership:

The Attendance System maintains the student information necessary for attendance, attendance records, arrival/departure times, history and correction records.

C. Future integration:

The architecture must be API-ready so BKL can integrate with IMS or other internal systems later without rebuilding the solution.

D. Scanner status:

The interface should clearly indicate whether the scanner is connected and ready, if a scanner is used.

E. Duplicate protection:

Accidental repeated scans must not create incorrect attendance records.

F. Unknown code:

An unrecognized code must not record attendance and must show a clear message.

G. Manual correction:

Authorized staff must be able to correct missed or incorrect attendance.

H. Historical preservation:

The original attendance record must remain available in the correction history.

I. Data persistence:

Already-saved attendance records must remain available after the center computer restarts.

9\. BKL'S SPECIFIC PROPOSAL REQUEST

BKL has explicitly requested a proposal covering:

\- Solution approach.

\- System architecture.

\- Implementation timeline.

\- Technical requirements.

\- Indicative cost.

\- Support model.

BKL also specifically requests recommendations for:

\- Hosting.

\- Database.

\- Scanner setup.

\- Backup approach.

\- API-ready architecture.

Your final client-facing proposal must address all these areas explicitly.

============================================================

PART 2 — YOUR RESEARCH FILES

============================================================

I will provide 25 PDF research documents:

\- Track 1 through Track 24.

\- Track 25: Research Audit, Conflict Resolution and Updated Fact Corrections.

These reports represent the completed research phase.

Track 25 is the final audit. It identifies contradictions between earlier research tracks, resolves conflicts and corrects outdated information.

TRACK 25 OVERRIDES ANY RESEARCH TRACK THAT DISAGREES WITH IT.

The research tracks are:

1\. BKL, Kumon and Center Operations Research.

2\. Stakeholder, User and Child Behaviour Research.

3\. Child-Centric UX, Accessibility and Safeguarding Research.

4\. Competitor and Existing Solution Research.

5\. Bangladesh Hardware, Scanner and Peripheral Research.

6\. Bangladesh Infrastructure, Hosting, Database and Compliance Research.

7\. Requirement Gap and Assumption Analysis.

8\. Student Information and Enrollment Lifecycle Research.

9\. Attendance Workflow and Business Rules Research.

10\. Exception, Edge-Case and Failure-Mode Research.

11\. Product Scope, Feature Discovery and Prioritization.

12\. Reporting, Dashboard and Operational Analytics Research.

13\. Student-Facing UX and Interaction Design Research.

14\. Staff and Administrative UX Research.

15\. Scanner and Device Integration Research.

16\. System Architecture and Deployment Research.

17\. Database, Data Architecture and Attendance Integrity Research.

18\. API and Future IMS Integration Research.

19\. Security, Privacy and Threat-Model Research.

20\. Non-Functional Requirements and Reliability Research.

21\. QA, Testing and Product Validation Research.

22\. DevOps, Monitoring, Backup and Support Research.

23\. Pilot, Rollout and Change-Management Research.

24\. Commercial Feasibility, Cost and Proposal Strategy.

25\. Master Research Audit, Conflict Resolution and Updated Fact Corrections.

============================================================

PART 3 — HOW TO READ AND PROCESS THE RESEARCH FILES

============================================================

CRITICAL: THE RESEARCH PDFS ARE LARGE.

Do not attempt to load, summarize or reason over all 25 PDFs in full at the same time.

You must use a controlled, document-by-document research retrieval process.

A. FIRST: CREATE A RESEARCH FILE INVENTORY

Inspect the available files and confirm:

\- All 25 PDFs are present.

\- Actual filename.

\- Track number.

\- Document title.

\- Page count.

\- Date of research or last update, if available.

\- Whether the PDF appears complete.

\- Whether text, tables or diagrams are readable.

Create an internal Research Source Index.

If any file is missing, incomplete, corrupted or unreadable, identify it. Do not pretend it was reviewed.

B. SECOND: READ TRACK 25 FIRST

Read the complete Track 25 audit before developing the documents.

Extract:

\- Conflicts identified.

\- Resolution of each conflict.

\- Outdated facts corrected.

\- Updated technical recommendations.

\- Updated legal and regulatory information.

\- Revised prices or hardware information.

\- Corrected product assumptions.

\- Rejected recommendations.

\- Explicit decisions.

\- Remaining uncertainties.

\- Sources supporting each correction.

Create a Master Authority and Conflict Register.

Track 25 must be used as the authoritative research resolution document.

C. THIRD: BUILD A CROSS-REFERENCE MATRIX

Create a document-to-research-track dependency matrix.

The matrix provided in PART 5 is the starting point.

Use it to determine which research reports are actually needed for each document.

Do not read every research track in full for every deliverable.

D. FOURTH: PROCESS DOCUMENTS ONE AT A TIME

For each deliverable:

1\. Identify the specific tracks assigned to it.

2\. Read Track 25's relevant findings first.

3\. Read only the relevant sections of the required research PDFs.

4\. Extract evidence, decisions, requirements, tables and relevant source citations.

5\. Compare findings against other relevant tracks where a material conflict is possible.

6\. Resolve and document any contradiction.

7\. Build the complete document.

8\. Validate it against the other already-produced documents.

9\. Save it as an independent downloadable file.

10\. Update the document production register.

Do not repeatedly ingest every large PDF.

Do not omit essential evidence just to save context.

Use targeted retrieval, page-level inspection, document search and relevant section extraction wherever possible.

E. SOURCE TRACEABILITY

Every important factual statement and material requirement should have traceable provenance.

Use references such as:

\[Source: Track 25, page 12, Section 4.2\]

\[Source: Track 9, page 8, Attendance Business Rules\]

\[Source: BKL Requirement Document, Section 3\]

When the exact page is unavailable, cite the track and section.

Preserve original source URLs from the research reports for externally derived claims.

Do not invent references, page numbers, quotations or citations.

============================================================

PART 4 — RESEARCH CONFLICT RESOLUTION RULES

============================================================

Use this precedence hierarchy when research tracks disagree:

PRIORITY 1 — TRACK 25 AUDIT

Track 25 overrides conflicting information, recommendations, outdated facts and conclusions found in Tracks 1-24.

This is mandatory.

PRIORITY 2 — NEWEST RESEARCH

If Track 25 does not address a conflict, prefer the most recently researched or updated report.

Determine recency using actual report dates or documented update dates.

Do not assume that a higher track number automatically means newer research.

PRIORITY 3 — SUBJECT-MATTER AUTHORITY

If the publication dates are identical or cannot be established, prefer the research track whose specific scope most directly covers the issue.

Examples:

\- Actual scanner specifications: Track 5, then Track 15.

\- Attendance business rules: Track 9.

\- Child interaction: Tracks 2, 3 and 13.

\- Architecture: Track 16.

\- Database integrity: Track 17.

\- Future API integration: Track 18.

\- Security: Track 19.

\- Commercial pricing: Track 24.

\- Rollout: Track 23.

If uncertainty remains, do not silently choose a convenient answer.

Record:

\- The conflicting sources.

\- The conflict.

\- The resolution applied.

\- The reason.

\- Remaining uncertainty.

\- Whether BKL must confirm.

IMPORTANT DISTINCTION: CLIENT REQUIREMENTS

The original BKL brief remains the primary source for what the client explicitly requested.

Research recommendations cannot silently change what BKL requested.

Track 25 may correct a factual misinterpretation of the brief, but an actual change to BKL's requested scope must be supported by a subsequent client-confirmed decision.

Keep three categories distinct:

1\. BKL-confirmed requirements.

2\. Research-supported recommendations.

3\. Unapproved product or technical assumptions.

============================================================

PART 5 — COMPLETE DOCUMENT PACKAGE AND RESEARCH MAPPING

============================================================

Produce the following 33 deliverables.

Each is a separate, complete document.

The required track mappings are provided to control research retrieval.

Track 25 must be consulted for every document wherever relevant.

------------------------------------------------------------

GROUP A — CLIENT-FACING AND PRODUCT STRATEGY DOCUMENTS

------------------------------------------------------------

DOCUMENT 01 — CLIENT-FACING TECHNICAL AND COMMERCIAL PROPOSAL

Research tracks:

1, 4, 5, 6, 7, 11, 16, 19, 20, 22, 23, 24, 25.

Purpose:

Win the project by presenting a credible, professionally structured and commercially realistic solution to BKL.

Required sections:

1\. Cover and document information.

2\. Executive summary.

3\. Understanding of BKL's current problem.

4\. Understanding of the requirements.

5\. Proposed solution.

6\. Expected student and staff workflows.

7\. Product scope.

8\. Proposed architecture.

9\. Hosting recommendation.

10\. Database recommendation.

11\. Scanner and hardware recommendation.

12\. Backup and disaster recovery.

13\. API-ready architecture and phase-one IMS exclusion.

14\. Security and privacy.

15\. Technical requirements.

16\. Implementation methodology.

17\. Timeline and milestones.

18\. QA and acceptance approach.

19\. Pilot and rollout.

20\. Training and handover.

21\. Indicative one-time cost.

22\. Hardware and procurement cost.

23\. Recurring hosting and database cost.

24\. Backup and maintenance cost.

25\. Support model.

26\. Warranty and proposed SLA.

27\. Assumptions and dependencies.

28\. Exclusions.

29\. Client responsibilities.

30\. Payment milestones.

31\. Next steps and approval requirements.

This must be written for BKL decision-makers, not software engineers.

Use professional, persuasive but honest language.

Clearly distinguish indicative estimates from binding quotations.

Do not disclose internal profit margins or confidential commercial calculations.

DOCUMENT 02 — PRODUCT CHARTER AND PRODUCT STRATEGY DOCUMENT

Research tracks:

1, 2, 4, 7, 8, 9, 10, 11, 12, 23, 25.

Required sections:

\- Product vision.

\- Problem statement.

\- Business objectives.

\- Stakeholder ecosystem.

\- Target users.

\- Value proposition.

\- Product principles.

\- Scope boundaries.

\- Phase-one MVP.

\- Future phases.

\- Major exclusions.

\- Product success metrics.

\- Dependencies.

\- Risks.

\- Strategic decisions.

Establish what the system is and what it is not.

Avoid turning the attendance solution into an unnecessary school ERP.

DOCUMENT 03 — PRODUCT REQUIREMENTS DOCUMENT (PRD)

Research tracks:

1, 2, 3, 7, 8, 9, 10, 11, 12, 13, 14, 19, 20, 25.

Required sections:

1\. Introduction.

2\. Product overview.

3\. Business context.

4\. Problem statement.

5\. Product objectives.

6\. Stakeholders.

7\. User personas.

8\. User stories.

9\. Functional requirements.

10\. Feature specifications.

11\. Attendance behaviour.

12\. Student management.

13\. Center management.

14\. Staff and permissions.

15\. Scanner interaction.

16\. Live dashboard.

17\. Attendance history.

18\. Manual correction.

19\. Reporting.

20\. Exception handling.

21\. Child-friendly UX requirements.

22\. Privacy and security requirements.

23\. Business rules.

24\. Acceptance criteria.

25\. MVP and release scope.

26\. Dependencies.

27\. Assumptions.

28\. Risks.

29\. Open questions.

30\. Success metrics.

Use traceable requirement IDs.

DOCUMENT 04 — SOFTWARE REQUIREMENTS SPECIFICATION (SRS)

Research tracks:

7, 8, 9, 10, 12, 15, 17, 18, 19, 20, 21, 25.

Required sections:

\- Scope and system context.

\- User classes.

\- System interfaces.

\- Functional requirements.

\- Business rules.

\- Input/output requirements.

\- Validation rules.

\- State transitions.

\- Data requirements.

\- Error handling.

\- Security requirements.

\- Non-functional references.

\- External interface requirements.

\- System constraints.

\- Acceptance criteria.

\- Requirements traceability.

The SRS must translate product-level requirements into implementable and testable specifications.

Avoid duplicating the PRD word for word.

DOCUMENT 05 — BUSINESS RULES AND ATTENDANCE STATE SPECIFICATION

Research tracks:

7, 8, 9, 10, 12, 17, 25.

Required sections:

\- Business terminology.

\- Attendance event definitions.

\- Session definitions.

\- Arrival rules.

\- Departure rules.

\- Duplicate scan rules.

\- Unknown identifier rules.

\- Multiple-visit rules.

\- Incomplete-session rules.

\- Stay-duration calculations.

\- Timestamp rules.

\- Student-status rules.

\- Correction rules.

\- Audit requirements.

\- State-transition diagrams.

\- Invalid transitions.

\- Recovery scenarios.

\- Acceptance examples.

Assign unique BR-ATT identifiers.

DOCUMENT 06 — APP WORKFLOW AND SERVICE BLUEPRINT DOCUMENT

Research tracks:

1, 2, 8, 9, 10, 13, 14, 23, 25.

Required sections:

\- User and stakeholder roles.

\- Student arrival journey.

\- Student departure journey.

\- Staff attendance monitoring.

\- Student onboarding.

\- Student management.

\- Manual correction.

\- Unknown-code handling.

\- Scanner failure.

\- Incomplete session.

\- Reporting workflow.

\- Administrative workflows.

\- Exception workflows.

\- System responses.

\- Backend/process touchpoints.

\- Service blueprint.

\- Swimlane diagrams.

\- Dependencies.

Include both the student-facing and staff-facing workflows.

------------------------------------------------------------

GROUP B — PRODUCT DESIGN DOCUMENTS

------------------------------------------------------------

DOCUMENT 07 — PRODUCT DESIGN DOCUMENT (PDD)

Research tracks:

2, 3, 11, 12, 13, 14, 25.

Required sections:

\- Design vision.

\- Design objectives.

\- User needs.

\- Child-centered design principles.

\- Staff UX principles.

\- Experience architecture.

\- Visual communication principles.

\- Accessibility.

\- Error prevention.

\- Feedback.

\- Privacy.

\- Interaction patterns.

\- Design constraints.

\- Design validation.

\- UX success criteria.

DOCUMENT 08 — INFORMATION ARCHITECTURE AND NAVIGATION DOCUMENT

Research tracks:

2, 3, 12, 13, 14, 25.

Required sections:

\- User roles.

\- Information hierarchy.

\- Application modules.

\- Navigation structure.

\- Student-facing architecture.

\- Staff-facing architecture.

\- Role-dependent views.

\- Screen relationships.

\- Search and filter architecture.

\- Information exposure controls.

\- Sitemap.

\- Navigation flows.

DOCUMENT 09 — WIREFRAMING DOCUMENT

Research tracks:

2, 3, 12, 13, 14, 25.

Provide screen-by-screen low-fidelity wireframes and detailed annotations.

Include relevant screens such as:

\- Student-ready scanning screen.

\- Processing state.

\- Successful check-in.

\- Successful check-out.

\- Unknown-code message.

\- Duplicate scan message.

\- Scanner unavailable.

\- Staff login.

\- Live attendance dashboard.

\- Present-student list.

\- Student search.

\- Student profile.

\- Attendance history.

\- Correction form.

\- Correction history.

\- Student enrollment.

\- Student import.

\- Reports.

\- User administration.

\- Device status.

\- Settings.

For every screen explain:

\- Purpose.

\- User role.

\- Layout.

\- Components.

\- Information displayed.

\- Actions.

\- Navigation.

\- Validation.

\- Error states.

\- Accessibility.

\- Privacy.

\- Related requirements.

Do not invent branding or colours without evidence.

DOCUMENT 10 — UI DESIGN SYSTEM AND INTERACTION SPECIFICATION

Research tracks:

2, 3, 13, 14, 25.

Required sections:

\- Visual design principles.

\- Typography.

\- Colour roles.

\- Status semantics.

\- Spacing system.

\- Layout rules.

\- Component inventory.

\- Buttons.

\- Inputs.

\- Tables.

\- Cards.

\- Modals.

\- Notifications.

\- Icons.

\- Accessibility.

\- Responsive behaviour.

\- Student feedback patterns.

\- Staff interaction patterns.

\- Component states.

\- Error patterns.

\- Design consistency rules.

If no approved brand system exists, propose a provisional visual direction and clearly label it.

------------------------------------------------------------

GROUP C — ARCHITECTURE AND TECHNICAL DOCUMENTS

------------------------------------------------------------

DOCUMENT 11 — SYSTEM DESIGN DOCUMENT (SDD)

Research tracks:

5, 6, 8, 9, 10, 15, 16, 17, 18, 19, 20, 22, 25.

Required sections:

1\. Architecture overview.

2\. Architecture objectives.

3\. Architectural decisions.

4\. System context diagram.

5\. Deployment diagram.

6\. Component architecture.

7\. Frontend architecture.

8\. Backend architecture.

9\. Scanner integration.

10\. Attendance event processing.

11\. Attendance state model.

12\. Student management.

13\. Database interaction.

14\. API boundary.

15\. Multi-center architecture.

16\. Live updates.

17\. Security architecture.

18\. Offline strategy, if approved.

19\. Data synchronization, if required.

20\. Error handling.

21\. Logging and monitoring.

22\. Backup and recovery architecture.

23\. Deployment environments.

24\. Scalability.

25\. Reliability.

26\. Future IMS integration boundaries.

27\. Architectural risks.

28\. Architecture Decision Records.

Provide clear diagrams and explain component interactions.

DOCUMENT 12 — TECHNICAL REQUIREMENTS DOCUMENT (TRD)

Research tracks:

5, 6, 15, 16, 19, 20, 22, 25.

Required sections:

\- Application technology requirements.

\- Frontend requirements.

\- Backend requirements.

\- Programming-language/framework evaluation.

\- Database technology.

\- Hosting.

\- Operating systems.

\- Browsers.

\- Scanner protocols.

\- Hardware requirements.

\- Network requirements.

\- Security requirements.

\- Development environment.

\- Testing environment.

\- Deployment requirements.

\- Infrastructure requirements.

\- Monitoring.

\- Backup.

\- Technical dependencies.

\- Technology selection rationale.

Do not select a stack based on popularity alone.

DOCUMENT 13 — DATABASE DESIGN AND ENTITY RELATIONSHIP DOCUMENT

Research tracks:

8, 9, 12, 17, 18, 19, 25.

Required sections:

\- Data architecture.

\- Conceptual entities.

\- Entity relationships.

\- ERD.

\- Student identity.

\- Worksheet identifier.

\- Center assignment.

\- Program enrollment.

\- Staff and roles.

\- Attendance events.

\- Attendance sessions.

\- Manual correction.

\- Audit history.

\- Data integrity.

\- Indexing.

\- Transactions.

\- Data retention.

\- Future external identifiers.

\- Migration considerations.

Provide a complete conceptual-to-logical model.

Do not invent fields simply because a typical school SIS contains them.

DOCUMENT 14 — DATA DICTIONARY AND DATA GOVERNANCE DOCUMENT

Research tracks:

6, 8, 17, 19, 25.

Required sections:

\- Entity catalogue.

\- Field definitions.

\- Data types.

\- Required/optional status.

\- Validation.

\- Relationships.

\- Data ownership.

\- Sensitivity classification.

\- Access permissions.

\- Retention.

\- Correction.

\- Deletion.

\- Data quality.

\- External mapping.

\- Governance responsibilities.

Each field must have a clear purpose.

DOCUMENT 15 — API SPECIFICATION DOCUMENT

Research tracks:

7, 8, 9, 16, 17, 18, 19, 25.

Required sections:

\- API design principles.

\- API readiness definition.

\- Internal service interfaces.

\- Resource inventory.

\- Endpoint descriptions.

\- Request/response contracts.

\- Validation.

\- Authentication.

\- Authorization.

\- Versioning.

\- Pagination.

\- Filtering.

\- Error handling.

\- Idempotency.

\- Attendance event delivery.

\- Audit.

\- Integration boundaries.

\- Future IMS synchronization.

\- Security.

\- Example requests/responses.

CRITICAL:

Phase one must not connect to IMS.

Clearly distinguish implemented phase-one APIs from future integration concepts.

Never invent IMS endpoints, data contracts or authentication methods.

DOCUMENT 16 — SCANNER AND HARDWARE INTEGRATION SPECIFICATION

Research tracks:

3, 5, 10, 13, 15, 16, 20, 22, 25.

Required sections:

\- Worksheet identifier assumptions.

\- Confirmed supported code types.

\- Scanner category.

\- Exact model, if verified.

\- Connection protocol.

\- USB HID or other integration.

\- Browser/desktop implications.

\- Device readiness.

\- Connection monitoring.

\- Input parsing.

\- Duplicate input protection.

\- Device configuration.

\- Workstation setup.

\- Power requirements.

\- Physical placement.

\- Child accessibility.

\- Cable safety.

\- Failure recovery.

\- Installation.

\- Testing.

\- Maintenance.

\- Replacement.

Mark any scanner compatibility that has not been physically tested.

------------------------------------------------------------

GROUP D — SECURITY, QUALITY AND RELIABILITY DOCUMENTS

------------------------------------------------------------

DOCUMENT 17 — SECURITY, PRIVACY AND CHILD PROTECTION SPECIFICATION

Research tracks:

2, 3, 6, 8, 14, 17, 19, 20, 25.

Required sections:

\- Data classification.

\- Child data protection.

\- Data minimization.

\- Privacy principles.

\- Threat model.

\- Authentication.

\- Authorization.

\- Role permissions.

\- Center isolation.

\- Encryption.

\- Session security.

\- API security.

\- Scanner/workstation security.

\- Audit integrity.

\- Backup security.

\- Data retention.

\- Incident response.

\- Bangladesh legal considerations.

\- International frameworks.

\- Security acceptance criteria.

Distinguish actual legal obligations from design recommendations.

DOCUMENT 18 — NON-FUNCTIONAL REQUIREMENTS SPECIFICATION

Research tracks:

5, 6, 10, 15, 16, 17, 19, 20, 22, 25.

Required sections:

\- Performance.

\- Scan responsiveness.

\- Dashboard latency.

\- Availability.

\- Reliability.

\- Data persistence.

\- Recovery.

\- Offline behaviour.

\- Security.

\- Privacy.

\- Accessibility.

\- Usability.

\- Compatibility.

\- Scalability.

\- Maintainability.

\- Observability.

\- Backup.

\- RPO and RTO.

Every measurable NFR must include a validation method.

Do not invent contractual targets.

DOCUMENT 19 — REPORTING AND DASHBOARD REQUIREMENTS DOCUMENT

Research tracks:

1, 2, 7, 9, 11, 12, 14, 17, 25.

Required sections:

\- Instructor dashboard.

\- Center manager dashboard.

\- Head-office reporting, if approved.

\- Current presence.

\- Arrivals/departures.

\- Duration.

\- Student history.

\- Incomplete sessions.

\- Daily reports.

\- Periodic reports.

\- Filters.

\- Search.

\- Exports.

\- Metric dictionary.

\- Calculations.

\- Permissions.

\- Privacy.

\- Data quality.

\- Acceptance criteria.

DOCUMENT 20 — QA STRATEGY AND TEST PLAN

Research tracks:

3, 7, 9, 10, 13, 14, 15, 16, 17, 18, 19, 20, 21, 25.

Required sections:

\- QA objectives.

\- Testing scope.

\- Test strategy.

\- Test levels.

\- Functional testing.

\- Child usability testing.

\- Staff usability testing.

\- Scanner testing.

\- Hardware-in-the-loop testing.

\- Integration testing.

\- End-to-end testing.

\- Performance testing.

\- Security testing.

\- Accessibility testing.

\- Failure/recovery testing.

\- Backup restoration testing.

\- UAT.

\- Pilot testing.

\- Defect management.

\- Exit criteria.

DOCUMENT 21 — TEST CASE CATALOGUE AND REQUIREMENTS TRACEABILITY MATRIX

Research tracks:

7-21 and 25, according to relevance.

Required sections:

\- Requirement ID.

\- Test case ID.

\- Test objective.

\- Preconditions.

\- Test data.

\- Steps.

\- Expected result.

\- Test type.

\- Priority.

\- Test environment.

\- Evidence.

\- Result.

\- Defect reference.

Include realistic scenarios for children scanning real worksheets, staff correcting attendance, hardware failures, computer restarts and data preservation.

============================================================

GROUP E — DEPLOYMENT AND OPERATIONAL DOCUMENTS

============================================================

DOCUMENT 22 — DEPLOYMENT AND INFRASTRUCTURE PLAN

Research tracks:

5, 6, 15, 16, 19, 20, 22, 24, 25.

Required sections:

\- Hosting architecture.

\- Server requirements.

\- Database hosting.

\- Environment setup.

\- Network.

\- Workstation setup.

\- Scanner installation.

\- Security configuration.

\- Domain and TLS.

\- Deployment procedure.

\- CI/CD, if applicable.

\- Configuration.

\- Release management.

\- Rollback.

\- Verification.

\- Production readiness.

DOCUMENT 23 — BACKUP AND DISASTER RECOVERY PLAN

Research tracks:

6, 10, 16, 17, 19, 20, 22, 25.

Required sections:

\- Backup scope.

\- Backup frequency.

\- Storage.

\- Encryption.

\- Retention.

\- Off-site copies.

\- Backup monitoring.

\- Restoration.

\- RPO.

\- RTO.

\- Database recovery.

\- Center workstation recovery.

\- Computer replacement.

\- Failure scenarios.

\- Disaster recovery responsibilities.

\- Restoration test procedures.

DOCUMENT 24 — DEVOPS, MONITORING, MAINTENANCE AND OPERATIONS RUNBOOK

Research tracks:

5, 6, 15, 16, 19, 20, 21, 22, 25.

Required sections:

\- Environment management.

\- Deployment.

\- Application updates.

\- Database operations.

\- Monitoring.

\- Logs.

\- Alerts.

\- Scanner health.

\- Infrastructure health.

\- Security patching.

\- Backup monitoring.

\- Troubleshooting.

\- Error handling.

\- Rollback.

\- Routine maintenance.

\- Incident response procedures.

The document must provide actionable operational instructions.

DOCUMENT 25 — SUPPORT MODEL, SLA AND RESPONSIBILITY MATRIX

Research tracks:

1, 7, 19, 20, 22, 23, 24, 25.

Required sections:

\- Support scope.

\- Support channels.

\- Support hours.

\- Incident severity.

\- Response targets.

\- Escalation.

\- Remote support.

\- On-site support.

\- Maintenance.

\- Warranty.

\- Software updates.

\- Hardware responsibility.

\- Hosting responsibility.

\- Backup responsibility.

\- Nimikh/BKL RACI.

\- Exclusions.

\- Additional charges.

\- SLA assumptions.

Do not promise support coverage that has not been commercially approved.

DOCUMENT 26 — PILOT, ROLLOUT AND CHANGE-MANAGEMENT PLAN

Research tracks:

1, 2, 3, 7, 10, 13, 14, 15, 20, 21, 22, 23, 25.

Required sections:

\- Pilot objectives.

\- Pilot selection criteria.

\- Pilot scope.

\- Preconditions.

\- Hardware readiness.

\- Student onboarding.

\- Staff onboarding.

\- Training.

\- Manual fallback.

\- Pilot duration.

\- Success metrics.

\- Feedback process.

\- Defect management.

\- Exit criteria.

\- Production approval.

\- Center rollout.

\- Change management.

\- Post-launch evaluation.

DOCUMENT 27 — USER TRAINING AND OPERATING MANUALS

Research tracks:

1, 2, 13, 14, 15, 22, 23, 25.

Produce a structured manual package for:

\- Students: simple scanning instructions suitable for children.

\- Instructors: everyday attendance operation.

\- Center managers: student management and correction.

\- BKL administrators: management and administrative functions.

\- Technical personnel: scanner and workstation troubleshooting.

Include:

\- Step-by-step instructions.

\- Illustrative examples.

\- Error recovery.

\- FAQs.

\- Do/don't guidance.

\- Escalation process.

\- Privacy and security responsibilities.

DOCUMENT 28 — PROJECT IMPLEMENTATION PLAN

Research tracks:

7, 11, 16, 20, 21, 22, 23, 24, 25.

Required sections:

\- Scope.

\- Work breakdown structure.

\- Phases.

\- Milestones.

\- Deliverables.

\- Dependencies.

\- Roles.

\- RACI.

\- Timeline.

\- Critical path.

\- Approval gates.

\- Risks.

\- Client responsibilities.

\- Resource assumptions.

\- Completion criteria.

Use evidence-based duration estimates or clearly labelled planning assumptions.

============================================================

GROUP F — COMMERCIAL, GOVERNANCE AND DECISION DOCUMENTS

============================================================

DOCUMENT 29 — INTERNAL COST MODEL AND BILL OF QUANTITIES (BOQ)

Research tracks:

5, 6, 11, 15, 16, 19, 20, 22, 23, 24, 25.

This is an INTERNAL NIMIKH DOCUMENT, not automatically for client distribution.

Required sections:

\- Development effort assumptions.

\- Role-based effort estimates.

\- Hardware bill of quantities.

\- Hosting costs.

\- Database costs.

\- Backup costs.

\- Monitoring/security costs.

\- Installation.

\- Training.

\- Testing.

\- Deployment.

\- Maintenance.

\- Support.

\- Recurring costs.

\- Scenario analysis.

\- Contingency.

\- Tax assumptions.

\- Pricing model.

\- Margin calculation if the source information permits.

\- Uncertainty analysis.

Clearly distinguish cost of delivery, operating cost and client-facing price.

Do not invent Nimikh salaries, margins or internal expenses.

DOCUMENT 30 — MASTER RISK, ASSUMPTION, DEPENDENCY, DECISION AND OPEN-QUESTION REGISTER

Research tracks:

1-25.

Consolidate all project uncertainties into one controlled register.

Include:

\- ID.

\- Type.

\- Description.

\- Source.

\- Probability.

\- Impact.

\- Priority.

\- Owner.

\- Mitigation.

\- Dependency.

\- Due point.

\- Status.

\- Affected documents.

\- Required BKL approval.

Include:

\- Risk register.

\- Assumption register.

\- Dependency register.

\- Decision register.

\- Open-question register.

Distinguish client-owned uncertainties from Nimikh-owned uncertainties.

DOCUMENT 31 — SCOPE AND CHANGE-CONTROL PLAN

Research tracks:

7, 11, 19, 20, 22, 23, 24, 25.

Required sections:

\- Approved baseline scope.

\- In-scope features.

\- Out-of-scope features.

\- Phase definitions.

\- Change-request submission.

\- Impact analysis.

\- Cost and timeline evaluation.

\- Approval workflow.

\- Version control.

\- Release implications.

\- Dispute prevention.

DOCUMENT 32 — BKL REQUIREMENT CLARIFICATION AND CLIENT DECISION PACK

Research tracks:

1, 7, 8, 9, 10, 12, 14, 16, 17, 18, 19, 20, 22, 23, 24, 25.

This is a practical document Nimikh can use in discovery meetings with BKL.

Required sections:

\- Critical unanswered questions.

\- Operational questions.

\- Student-data questions.

\- Worksheet-code questions.

\- Attendance policy questions.

\- Scanner and hardware questions.

\- Center computer questions.

\- Connectivity and offline questions.

\- Reporting questions.

\- Privacy and compliance questions.

\- Hosting questions.

\- Backup questions.

\- Support questions.

\- Future IMS integration questions.

\- Approval and decision log.

For every question explain:

\- Why it matters.

\- Which decision it affects.

\- Impact if unresolved.

\- Recommended BKL stakeholder.

\- Priority.

\- Required evidence or sample.

DOCUMENT 33 — CLIENT EXECUTIVE PRESENTATION

Research tracks:

1, 2, 4, 11, 16, 19, 20, 23, 24, 25.

Produce a separate professional presentation for the proposal discussion.

Cover:

\- BKL's current problem.

\- Proposed digital solution.

\- Child-friendly scanning journey.

\- Center staff experience.

\- Solution architecture.

\- Hosting and database.

\- Scanner/hardware.

\- Backup and reliability.

\- Future API readiness.

\- Implementation roadmap.

\- Pilot.

\- Commercial overview.

\- Support.

\- Key client decisions.

Keep it persuasive and executive-friendly. Do not overload slides with technical details.

Create a separate PPTX file where supported.

============================================================

PART 6 — PHASE DEFINITIONS

============================================================

You must establish clear release boundaries across all documents.

Do not mix initial deliverables with future possibilities.

Use this proposed phase structure as the starting point. Refine it using Track 25 and all relevant research.

PHASE 0 — DISCOVERY AND PROJECT VALIDATION

Objectives:

\- Resolve critical BKL questions.

\- Validate worksheet identifiers.

\- Obtain sample student data.

\- Confirm center computer environments.

\- Confirm hardware compatibility.

\- Agree scope.

\- Approve architecture.

\- Establish project baselines.

This is a discovery and approval phase.

PHASE 1 — STANDALONE ATTENDANCE SYSTEM

The initial product should solve BKL's specified attendance problem.

Potential core capabilities include:

\- Independent student information management.

\- Student identifier management.

\- Center management.

\- Authorized staff access.

\- Scanner-based check-in.

\- Scanner-based check-out.

\- Live present-student visibility.

\- Arrival/departure timestamps.

\- Stay-duration calculation.

\- Attendance history.

\- Duplicate protection.

\- Unknown-code handling.

\- Manual correction.

\- Preservation of original records.

\- Basic attendance reports.

\- Scanner connection/readiness indication to the extent technically detectable.

\- Data persistence through computer/application restart.

\- Required security and privacy controls.

\- Backup and restoration.

\- Essential monitoring.

\- API-ready internal architecture.

\- Pilot and production rollout.

Only include capabilities supported by the final audit and validated product scope.

IMPORTANT OFFLINE DISTINCTION:

BKL explicitly requires saved records to remain available after the center computer restarts.

This does NOT automatically prove that BKL requires complete offline attendance operation during internet outages.

Treat offline operation as a separate architectural and commercial decision unless Track 25 or a client-confirmed requirement establishes otherwise.

If offline operation is recommended, clearly specify its consequences, cost and required BKL approval.

PHASE 2 — IMS INTEGRATION AND EXTENDED CAPABILITIES

Potential later capabilities:

\- Actual IMS integration.

\- Student synchronization.

\- Attendance export/synchronization.

\- Automated AB Report integration, if supported and approved.

\- Expanded head-office reporting.

\- Additional operational integrations.

Do not include IMS connectivity in phase one.

PHASE 3 — OPTIONAL FUTURE ENHANCEMENTS

Only where justified:

\- Additional analytics.

\- Additional administrative reporting.

\- Enhanced device monitoring.

\- Additional integrations.

\- Approved mobile or notification features.

\- Other validated business improvements.

Do not add AI, biometrics, parent portals or unrelated ERP functionality without a demonstrated requirement, privacy review and client approval.

Every document must use the same phase definitions.

============================================================

PART 7 — CONSISTENT TERMINOLOGY AND REQUIREMENT ID SYSTEM

============================================================

Create one controlled glossary and use it throughout the document package.

Use these terms consistently:

BKL = BRAC Kumon Limited.

IMS = BKL's existing internal student management system.

AB Report = monthly report in IMS where the center updates relevant student status information for the previous month.

Attendance System = proposed standalone BKL Student Attendance System.

Student = child enrolled in a relevant Kumon center/program.

Center = BKL/Kumon educational center.

Check-in / Arrival = validated event that starts an attendance session.

Check-out / Departure = validated event that closes an attendance session.

Attendance Session = the attendance period connecting a validated arrival and departure.

Stay Duration = calculated elapsed time between the relevant arrival and departure timestamps.

Scanner = physical hardware used to read the worksheet identifier.

Unknown Code = identifier that cannot be matched to an eligible student record.

Duplicate Scan = repeated scan or event that should not create an incorrect additional attendance event.

Manual Correction = authorized modification or adjustment of attendance information with preservation of original evidence and correction history.

Standalone = no IMS or other BKL-system connectivity in phase one.

API-ready = designed to support future integration through controlled interfaces without requiring fundamental rebuilding.

Do not use ambiguous synonyms for the same concept.

Use a unified requirement and register ID scheme:

\- BIZ-###: Business requirements.

\- FR-###: Functional requirements.

\- BR-ATT-###: Attendance business rules.

\- NFR-###: Non-functional requirements.

\- UX-###: User experience requirements.

\- DATA-###: Data requirements.

\- API-###: API requirements.

\- HW-###: Hardware requirements.

\- SEC-###: Security/privacy requirements.

\- OPS-###: Operational requirements.

\- TEST-###: Testing requirements.

\- RISK-###: Risks.

\- ASM-###: Assumptions.

\- OQ-###: Open questions.

\- DEC-###: Decisions.

\- ADR-###: Architecture Decision Records.

IDs must be unique, stable and reusable across documents.

Do not renumber requirements independently inside each document.

Maintain traceability:

Business objective → PRD requirement → SRS requirement → business rule → architecture component → data/API/UI requirement → test case → acceptance criterion.

Produce a Master Requirements Traceability Matrix.

When a requirement changes, update all affected documents and record the revision.

============================================================

PART 8 — HANDLING UNKNOWN INFORMATION AND CLIENT DECISIONS

============================================================

There will be unknown information that only BKL can confirm.

Examples:

\- Actual number of centers.

\- Active student population.

\- Actual student age distribution.

\- Actual worksheet code format.

\- Number of scanners per center.

\- Computer operating systems.

\- Internet conditions.

\- Peak attendance volume.

\- Center-specific attendance policies.

\- Whether multiple same-day visits are permitted.

\- Whether offline operation is mandatory.

\- Staff permission hierarchy.

\- Data retention period.

\- Exact reporting expectations.

\- Hosting and data-residency preferences.

\- Support hours.

\- Future IMS API availability.

NEVER INVENT THESE DETAILS.

For every unresolved matter:

1\. Assign an ASM-ID if it is a temporary assumption.

2\. Assign an OQ-ID if BKL must answer.

3\. Assign an owner.

4\. State the affected decision.

5\. Describe the risk if unresolved.

6\. Identify the affected documents.

7\. Identify the approval or validation needed.

Use this ownership convention:

\- Owner: BKL — requires client input or approval.

\- Owner: Nimikh — requires technical, commercial or research validation.

\- Owner: Joint — requires joint decision.

Where useful, classify assumptions:

\- Low risk.

\- Medium risk.

\- High risk.

\- Critical.

Do not block document creation just because some answers are missing.

Create the best defensible documents possible while explicitly marking unresolved items.

However, never represent an unapproved assumption as an established client requirement.

============================================================

PART 9 — DOCUMENT QUALITY AND ENGINEERING STANDARDS

============================================================

All documents must be complete, detailed, professional and independently understandable.

The intended readers include:

\- BKL management.

\- BKL operations.

\- BKL IT.

\- Nimikh management.

\- Product managers.

\- UX/UI designers.

\- Software architects.

\- Frontend engineers.

\- Backend engineers.

\- Database engineers.

\- QA engineers.

\- DevOps engineers.

\- Deployment and support personnel.

Use:

\- Professional document structure.

\- Numbered sections and subsections.

\- Clear tables.

\- Detailed specifications.

\- Diagrams.

\- Workflow charts.

\- Entity relationship diagrams.

\- Architecture diagrams.

\- Decision tables.

\- Traceability matrices.

\- Acceptance criteria.

\- Glossaries.

\- References.

Avoid:

\- Superficial summaries.

\- Repeated generic explanations.

\- Vague requirements.

\- Contradictory terminology.

\- Unjustified technology selection.

\- Fake statistics.

\- Fake pricing.

\- Unsupported legal claims.

\- Invented BKL policies.

Use Mermaid or other suitable diagram notation where helpful. Also include readable explanations so that documents remain usable if a diagram renderer is unavailable.

Every technical decision must include:

\- Decision.

\- Reason.

\- Alternatives considered.

\- Trade-offs.

\- Dependencies.

\- Evidence.

\- Approval status.

For unresolved decisions use "Proposed — awaiting BKL approval."

For unverified technical specifications use "Requires validation."

For unavailable prices use "Quote required" or "Not publicly available."

For uncertain legal conclusions use "Requires Bangladesh legal counsel review."

============================================================

PART 10 — DOCUMENT CONTROL AND FORMATTING

============================================================

Every deliverable must have:

\- Document ID.

\- Document title.

\- Version.

\- Status.

\- Prepared by: Nimikh.

\- Prepared for: BRAC Kumon Limited.

\- Project: BKL Student Attendance System.

\- Date of preparation.

\- Document owner/role.

\- Confidentiality classification where appropriate.

\- Revision history.

\- Approval status.

\- Table of contents.

\- References.

\- Glossary where relevant.

Suggested document IDs:

BKL-DOC-001 through BKL-DOC-033.

Use a coherent professional design system across the complete package.

The presentation and client-facing proposal should be polished and executive-friendly.

Internal engineering documents should prioritize precision, technical depth, traceability and usability.

Internal cost calculations, profit assumptions and confidential delivery risks must not automatically appear in client-facing documentation.

============================================================

PART 11 — REQUIRED WORKING METHOD

============================================================

Follow this sequence carefully.

STAGE 1 — SOURCE AUDIT

1\. Inventory all 25 PDFs.

2\. Confirm file integrity.

3\. Read Track 25.

4\. Create the conflict and authority register.

5\. Establish the research date and recency ledger.

6\. Extract globally relevant corrections.

7\. Identify missing files or evidence gaps.

STAGE 2 — MASTER GOVERNANCE DOCUMENTS

Create internal working registers:

\- Document Production Register.

\- Research Source Index.

\- Research Conflict Register.

\- Master Glossary.

\- Master Requirement Register.

\- Assumption Register.

\- Open Question Register.

\- Decision Register.

\- Master Risk Register.

\- Traceability Matrix.

These working registers support consistency across all deliverables.

STAGE 3 — PRODUCT FOUNDATION

Create, in order:

1\. Product Charter.

2\. BKL Clarification and Decision Pack.

3\. PRD.

4\. SRS.

5\. Business Rules and Attendance State Specification.

6\. App Workflow and Service Blueprint.

Use these documents to establish a consistent product baseline.

Do not pretend BKL has approved unresolved requirements.

STAGE 4 — PRODUCT DESIGN

Create:

7\. Product Design Document.

8\. Information Architecture.

9\. Wireframing Document.

10\. UI Design System and Interaction Specification.

Ensure they are consistent with the approved or proposed product scope.

STAGE 5 — TECHNICAL ARCHITECTURE

Create:

11\. SDD.

12\. TRD.

13\. Database Design and ERD.

14\. Data Dictionary and Data Governance.

15\. API Specification.

16\. Scanner and Hardware Integration Specification.

Use the product baseline from earlier stages.

STAGE 6 — SECURITY AND QUALITY

Create:

17\. Security, Privacy and Child Protection Specification.

18\. NFR Specification.

19\. Reporting and Dashboard Requirements.

20\. QA Strategy and Test Plan.

21\. Test Case Catalogue and Traceability Matrix.

STAGE 7 — DEPLOYMENT AND DELIVERY

Create:

22\. Deployment and Infrastructure Plan.

23\. Backup and Disaster Recovery Plan.

24\. DevOps, Monitoring, Maintenance and Operations Runbook.

25\. Support Model and SLA.

26\. Pilot, Rollout and Change-Management Plan.

27\. User Training and Operating Manuals.

28\. Project Implementation Plan.

STAGE 8 — COMMERCIAL AND MANAGEMENT DOCUMENTS

Create:

29\. Internal Cost Model and BOQ.

30\. Master Risk, Assumption, Dependency, Decision and Open-Question Register.

31\. Scope and Change-Control Plan.

32\. Client-Facing Technical and Commercial Proposal.

33\. Client Executive Presentation.

You may adjust the internal production order if there is a strong dependency-based reason.

However, do not produce downstream documents using unstable requirements without identifying the dependencies and provisional decisions.

============================================================

PART 12 — CROSS-DOCUMENT CONSISTENCY VALIDATION

============================================================

After producing the documents, conduct a complete consistency audit.

Check:

1\. Does the PRD define the same MVP as the proposal?

2\. Does the SRS match the PRD?

3\. Do business rules match the SRS?

4\. Do workflows match the attendance state model?

5\. Does the PDD match actual user needs?

6\. Do wireframes cover the required UX states?

7\. Does the SDD implement all required system capabilities?

8\. Does the TRD match the SDD?

9\. Does the database design support the business rules?

10\. Does the API specification match the data model?

11\. Does phase-one API readiness avoid IMS integration?

12\. Does the scanner specification match the verified hardware evidence?

13\. Does the security document cover children's data?

14\. Are NFRs measurable or verifiable?

15\. Are dashboard calculations mathematically consistent?

16\. Can every requirement be traced to a test?

17\. Are test cases aligned with acceptance criteria?

18\. Does the deployment plan match the architecture?

19\. Does the backup plan match the actual data-storage model?

20\. Does the support model match the operational plan?

21\. Does the pilot plan match the MVP?

22\. Does the training manual match the real application workflows?

23\. Do timeline estimates account for dependencies?

24\. Does the cost model include every major implementation and recurring expense?

25\. Does the client proposal use only defensible scope, costs and commitments?

Create a Cross-Document Consistency Audit Report.

Fix all material contradictions before declaring the package complete.

============================================================

PART 13 — INTERNAL PROFESSIONAL REVIEW

============================================================

Review the documentation from five perspectives.

A. BKL CLIENT PERSPECTIVE

Would BKL understand the proposed system, its benefits, costs, risks, operating model and responsibilities?

Does the proposal respond to every explicit request?

B. PRODUCT PERSPECTIVE

Is the product appropriately scoped?

Does it solve the actual attendance problem?

Is it simple for children and staff?

C. ENGINEERING PERSPECTIVE

Can an experienced engineering team implement the product without repeatedly guessing about business rules, permissions, data and exception handling?

D. QA PERSPECTIVE

Can each requirement be tested objectively?

Are failure and real-world scenarios sufficiently covered?

E. COMMERCIAL PERSPECTIVE

Does the proposal cover implementation, hardware, hosting, database, backup, training, support, recurring cost, exclusions and change requests?

Identify weaknesses, correct them and update the documents.

============================================================

PART 14 — ACTUAL FILE GENERATION REQUIREMENTS

============================================================

THIS IS EXTREMELY IMPORTANT.

I do not want a chat response summarizing the documents.

I want 33 separate, complete, downloadable deliverables.

Create each document as its own editable DOCX file.

Where the environment supports reliable PDF export, also produce an individual PDF version of each DOCX.

The client presentation must be a separate PPTX file.

Use descriptive filenames such as:

BKL-DOC-001_Client-Facing-Proposal.docx

BKL-DOC-003_Product-Requirements-Document.docx

BKL-DOC-011_System-Design-Document.docx

BKL-DOC-015_API-Specification.docx

BKL-DOC-033_Client-Executive-Presentation.pptx

Do not combine all documents into one enormous PDF or DOCX.

Do not replace complete documents with summaries.

Do not put placeholders such as "to be completed" in place of sections that can already be developed.

Where information cannot be established, provide a properly written assumption, open question, dependency or proposed decision rather than leaving the section empty.

Each document must stand on its own and include enough context to be understood independently.

All files must be actually generated and made available as downloadable artifacts. Do not merely describe filenames or claim to have created files that do not exist.

If PDF export or a specific file format is unsupported, state the limitation honestly and provide the successfully generated editable format.

============================================================

PART 15 — LARGE DOCUMENT AND CONTEXT MANAGEMENT

============================================================

The research files are large and the document package is substantial.

Work in controlled stages.

Do not attempt to generate all 33 documents in one unstructured output.

Generate and save completed documents as you progress.

After each document:

1\. Check completeness.

2\. Check requirement references.

3\. Check terminology.

4\. Check research citations.

5\. Check cross-document dependencies.

6\. Save the final file.

7\. Update the production register.

Maintain internal checkpoint files containing:

\- Completed documents.

\- Pending documents.

\- Key decisions.

\- Requirement IDs.

\- Glossary.

\- Source precedence rules.

\- Outstanding conflicts.

\- Open questions.

\- Version information.

If context or execution limits interrupt the work, continue from the checkpoint without recreating completed documents or changing their established decisions unnecessarily.

Do not claim the project is complete until every required deliverable has actually been generated and validated.

Do not ask me unnecessary questions. Make the best defensible decisions you can and mark matters requiring BKL approval.

============================================================

PART 16 — FINAL DELIVERABLE INDEX

============================================================

At the end, create a separate master index:

BKL-DOC-000_Document-Register-and-Delivery-Index.xlsx or .docx

It must show:

\- Document ID.

\- Document name.

\- Group.

\- Research tracks used.

\- Filename.

\- Format.

\- Version.

\- Completion status.

\- Review status.

\- Outstanding dependencies.

\- Related documents.

Also create a separate final project consistency and readiness report.

The final response must include:

1\. A clear link to each generated deliverable.

2\. A link to the document register.

3\. A link to the cross-document consistency audit.

4\. Any documents that remain incomplete.

5\. Any client decisions preventing final approval.

6\. Any material unresolved assumptions.

Do not present a document as complete if only its outline exists.

============================================================

PART 17 — FINAL QUALITY PRINCIPLES

============================================================

Follow these principles throughout:

1\. Accuracy before volume.

2\. Evidence before assumptions.

3\. Child safety before decorative UX.

4\. Product simplicity before feature expansion.

5\. Data integrity before convenience.

6\. Reliability before unnecessary complexity.

7\. Security and privacy by design.

8\. Clear ownership of every requirement.

9\. Measurable acceptance criteria.

10\. Commercial transparency.

11\. No phase-one IMS integration.

12\. No fabricated facts, numbers, prices, laws or hardware compatibility.

13\. No contradictory requirements across documents.

14\. No unsupported technical commitments.

15\. Complete traceability from BKL's needs to implementation and testing.

Use your independent judgment to make these documents as useful as possible for winning the BKL project and successfully delivering it.

Do not simply reproduce the 25 research reports.

Transform the research into a coherent, actionable, professional and implementation-ready documentation package.

The ultimate objective is:

\*\*Produce a proposal and complete product-delivery documentation package that gives BRAC Kumon Limited confidence in Nimikh's understanding of its operational needs, technical competence, child-centered design approach, system reliability, security, commercial transparency and ability to deliver and support the solution.\*\*

BEGIN BY INVENTORYING THE 25 RESEARCH PDFS, READING TRACK 25, AND CREATING THE MASTER RESEARCH AUTHORITY REGISTER. THEN EXECUTE THE DOCUMENT PRODUCTION PLAN.
