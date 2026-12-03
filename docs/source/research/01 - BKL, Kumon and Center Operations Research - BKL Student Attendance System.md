<!-- SOURCE: 01 - BKL, Kumon and Center Operations Research - BKL Student Attendance System (Google Doc) | Drive ID: 1PSe7s742LCwAiASFeycO-_jISHENUh7Euin4oDGk8Bw | Link: https://drive.google.com/file/d/1PSe7s742LCwAiASFeycO-_jISHENUh7Euin4oDGk8Bw/view | Converted: mechanical (pandoc) -->
# **Track 1 Research Report: BRAC Kumon Limited, Kumon Methodology, and Center Operations Analysis**

## **1. Executive Summary**

BRAC Kumon Limited (BKL) operates Kumon Math and English after-school learning centers across Bangladesh under a license partnership between Kumon Institute of Education Co. Ltd. (KIE) and BRAC (https://www.kumongroup.com/eng/about/sdgs/index.html

; https://brac-kumon.com.bd/find-us/

). Launched in Dhaka in 2017 by the late Sir Fazle Hasan Abed, BKL grew to 35 centers and nearly 10,000 students across Dhaka and Chattogram by April 2026 (https://www.dhakatribune.com/business/408606/brac-kumon-ashr-2026-celebrates-3-413-students-for

), while its public directory lists 47 center addresses across Dhaka City, Savar, and Chattogram (https://brac-kumon.com.bd/find-us/

). For Nimikh's proposed standalone Student Attendance System, the foundational operational reality is that BKL centers do not run synchronized classroom lectures; instead, they operate individualized, worksheet-driven, mastery-based sessions in which students typically attend twice per week for roughly 30 minutes per subject inside afternoon-to-evening windows (https://brac-kumon.com.bd/how-kumon-works/

; https://brac-kumon.com.bd/wp-content/uploads/2024/03/Enrolment-Bookolet-BRAC-Kumon-Ltd.pdf

).

Replacing paper record books and retrospective monthly AB Report updates in BKL's internal student management system (IMS) with a worksheet-scanning workflow surfaces three critical operational tensions that Nimikh must validate in the field before defining product requirements. First, BKL's documented daily routine states that students submit completed homework upon arrival, receive classwork inside, submit completed classwork for grading, and carry new homework home (https://brac-kumon.com.bd/how-kumon-works/

), yet **Not found** in public records is whether BKL worksheets carry a unique student-identifying barcode or QR code, or whether a child holds the same coded sheet at both arrival and departure. Second, BKL's 2024 Enrolment Booklet documents a Bangladesh-specific schedule—paired class days of Saturdays/Tuesdays or Sundays/Wednesdays across five one-hour windows from 2:00 PM to 7:00 PM, Mondays for Diagnostic Tests and parent consultations, and Thursdays/Fridays closed (https://brac-kumon.com.bd/wp-content/uploads/2024/03/Enrolment-Bookolet-BRAC-Kumon-Ltd.pdf

)—which concentrates entries and exits at hourly boundaries and creates queue risk if young children (ages 4–14) must self-scan (https://brac-kumon.com.bd/enrollnowat50mid/

). Third, BKL's franchise rules prohibit absentee ownership, making the Franchisee/Instructor the full-time operational anchor supported by hired assistants (https://brac-kumon.com.bd/franchise-details/

), meaning the software must minimize administrative friction during live class supervision and persist reliably across upper-floor urban layouts and IPS/generator power switchovers (https://brac-kumon.com.bd/find-us/

; https://www.scribd.com/document/703462727/Kumon-Center-Design-Guidelines-8187

).

## **2. Scope, Methodology and Research Limitations**

This Track 1 research establishes the educational, organizational, physical, and staffing environment of BKL centers prior to authoring a Product Requirements Document (PRD), Software Design Document (SDD), Technical Requirements Document (TRD), UI design, or code. Its purpose is to ground Nimikh's CEO, Product Manager, UX Designer, and engineering team in realistic center conditions rather than an idealized attendance workflow.

Evidence was synthesized from official BKL program pages, center directories, franchise portals, and enrollment documentation (https://brac-kumon.com.bd/

), official BRAC and Kumon Group disclosures (https://www.brac.net/solutions/investments/brac-kumon-ltd/

; https://www.kumongroup.com/eng/about/sdgs/index.html

), global and regional Kumon resources (https://www.kumon.com/kumon-connect

; https://kumon.sg/wp-content/uploads/2021/08/Table-of-Learning-ENGLISH.pdf

), national Bangladesh journalism through April 2026 (https://www.dhakatribune.com/business/408606/brac-kumon-ashr-2026-celebrates-3-413-students-for

; https://en.prothomalo.com/corporate/local/rmqsjvz04m

), and third-party or archived operational references (https://www.scribd.com/document/703462727/Kumon-Center-Design-Guidelines-8187

; https://www.scribd.com/document/818242308/Grading-and-Instruction-in-the-Kumon-Reading-Program

; https://lectoria.net/kumon-learning-center-complete-guide/

). Every major finding is classified throughout as **Verified Fact**, **Industry Best Practice**, **Informed Recommendation**, **Assumption**, or **Unknown — BKL Must Confirm**, with inline URLs and source identifiers.

Significant research limitations prevent certainty on several internal processes. BKL's internal operational manuals, IMS database schema, AB Report column definitions, center-level IT hardware baselines, assistant staffing ratios, fee schedules, and worksheet barcode specifications are non-public and therefore recorded as **Not found**. Additionally, only structural schedule excerpts from BKL's 2024 Enrolment Booklet (https://brac-kumon.com.bd/wp-content/uploads/2024/03/Enrolment-Bookolet-BRAC-Kumon-Ltd.pdf

) were accessible, leaving full enrollment rules and fee figures unverified. Global Kumon practices and third-party guides are cited strictly for comparative context and are never treated as confirmed BKL policies.

## **3. Kumon Educational and Business Model**

### **Methodology, Subject Structure, Worksheets, and Progression**

**\[Verified Fact\]** Kumon is a structured, worksheet-based after-school self-learning program operating across 62 countries and regions globally (https://brac-kumon.com.bd/

). Unlike conventional school tutoring or homework-help centers, the Kumon methodology places each learner at an individualized starting point determined by a free Diagnostic Test (DT) or Placement Test (https://brac-kumon.com.bd/how-kumon-works/

; https://www.kumon.com/reading-program

). New learners often start on worksheets covering familiar, previously mastered material to build speed, confidence, and foundational fluency before advancing (https://brac-kumon.com.bd/how-kumon-works/

), which a third-party education guide notes may sit one to three grade levels below a student's school grade initially (https://lectoria.net/kumon-learning-center-complete-guide/

).

**\[Verified Fact\]** Both BKL and global Kumon structure instruction into two standalone subjects: Mathematics and English (titled "Reading" in several global markets) (https://brac-kumon.com.bd/

; https://www.kumon.com/reading-program

). BKL's Math curriculum spans counting, number sequencing, addition, subtraction, multiplication, and division through fractions, order of operations, positive and negative numbers, equations, graphs, elementary-to-advanced algebra, trigonometry, logarithms, probability, statistics, and calculus, practiced strictly without calculators (https://brac-kumon.com.bd/math-program/

). BKL's English curriculum spans pre-reading phonemic awareness, vocabulary, grammar, punctuation, sentence building, paragraph comprehension, summarizing, interpretation, and critical analysis of complex literature (https://brac-kumon.com.bd/english-program/

).

**\[Verified Fact\]** Worksheets perform the core instructional role in Kumon rather than teacher lectures or note-taking (https://brac-kumon.com.bd/how-kumon-works/

). Each worksheet advances by small incremental steps and includes solved examples demonstrating how to tackle new problem types independently (https://brac-kumon.com.bd/how-kumon-works/

). Students complete assigned classwork at the center and daily homework on non-center days (https://brac-kumon.com.bd/how-kumon-works/

). Progression is strictly mastery-gated: completed sheets are marked, errors are returned to the student for self-correction and re-marking until achieving 100 marks, and both completion time and scores are recorded on every worksheet (https://brac-kumon.com.bd/how-kumon-works/

). A Kumon Reading grading manual hosted on Scribd illustrates the precision of this cycle in global Kumon practice, detailing colored marking pens, Answer Books from Math Level 3A and Reading Level 2A upward, standardized error symbols (circles for zero errors, partial-error deductions of 5% in Reading), and front-page summaries of page scores and time taken for instructor review at check-out (https://www.scribd.com/document/818242308/Grading-and-Instruction-in-the-Kumon-Reading-Program

).

**\[Verified Fact\]** Learning sessions are **individualized** rather than group-based (https://brac-kumon.com.bd/how-kumon-works/

). Although dozens of students may work simultaneously in the same study room, every child progresses through an individualized study plan at their own pace (https://brac-kumon.com.bd/

; https://en.prothomalo.com/corporate/local/rmqsjvz04m

). Instructors supervise by administering the Diagnostic Test, setting the "Just Right Level," observing study behavior during class, guiding students to self-correct without lecturing, adjusting study projections after grading, and conducting regular parent conferences (https://brac-kumon.com.bd/how-kumon-works/

).

### **Age-Group, Program, and Modality Differences**

<table>
<colgroup>
<col style="width: 16%" />
<col style="width: 36%" />
<col style="width: 46%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Learner Segment / Modality</strong></th>
<th><strong>Verified Pedagogical Characteristics</strong></th>
<th><strong>Operational Impact on Center Attendance</strong></th>
</tr>
<tr class="odd">
<th><strong>Preschool / Early Learners (Ages 4–5; e.g., Pencil Skills ZI–ZII, English 7A–5A)</strong></th>
<th><p>Counting, tracing, fine motor control, listen-repeat exercises, and phonemic foundations (https://brac-kumon.com.bd/</p>
<p>; https://kumon.sg/wp-content/uploads/2021/08/Table-of-Learning-ENGLISH.pdf</p>
<p>).</p></th>
<th><p>Global Level 7A guidance specifies constant supervision (https://www.kumonbaulkhamhills.com/wp-content/uploads/2017/08/7A-english.pdf</p>
<p>); young children struggle with trigger scanners, height reach, and remembering check-out scans without adult assistance.</p></th>
</tr>
<tr class="header">
<th><strong>Primary / Elementary (Ages 6–12)</strong></th>
<th><p>Core arithmetic fluency, mental calculation, sentence construction, grammar, and reading comprehension (https://brac-kumon.com.bd/math-program/</p>
<p>).</p></th>
<th><p>Largest enrollment band targeted in BKL promotions (ages 4–14</p>
<p>); capable of independent self-scanning if hardware is ergonomic, though prone to rushing in groups.</p></th>
</tr>
<tr class="odd">
<th><strong>Secondary / High School (Ages 12+)</strong></th>
<th><p>Advanced algebra, trigonometry, calculus, statistics, and literary criticism (https://brac-kumon.com.bd/math-program/</p>
<p>).</p></th>
<th><p>Autonomous study habits; complex worksheets can push center stay duration well past the initial 30-minute benchmark (https://brac-kumon.com.bd/how-kumon-works/</p>
<p>).</p></th>
</tr>
<tr class="header">
<th><strong>Paper Worksheets vs. Kumon Connect (Global)</strong></th>
<th><p>Global Kumon operates <strong>Kumon Connect</strong>, a bring-your-own-tablet browser app with stylus handwriting, unique Student ID login, and automatic daily grading (https://www.kumon.com/kumon-connect</p>
<p>).</p></th>
<th><p>Whether Kumon Connect is offered or piloted in Bangladesh is <strong>Not found</strong>; BKL's public materials describe physical worksheets and Kumon bags (https://brac-kumon.com.bd/enrollnowat50mid/</p>
<p>).</p></th>
</tr>
</thead>
<tbody>
</tbody>
</table>

### **Elements Relevant to Attendance-System Design**

**\[Informed Recommendation\]** Four structural traits of the Kumon model directly shape attendance software behavior. First, because arrival and departure are continuous and individual rather than synchronized to a bell, the system must capture exact per-student timestamps and maintain a real-time "currently present" roster. Second, because initial study takes roughly 30 minutes per subject (https://brac-kumon.com.bd/how-kumon-works/

) while correction loops and dual-subject study extend stays to 60–75+ minutes, stay duration is a vital operational metric rather than a fixed constant. Third, because BKL actively promotes dual-subject enrollment with a 10% bundle discount (https://brac-kumon.com.bd/

), attendance logic must account for students studying both Math and English in one visit without letting a mid-session subject switch trigger a false departure. Fourth, because students as young as 4 years old attend alongside parents (https://brac-kumon.com.bd/

), scanning hardware and UI feedback must require minimal dexterity and tolerate parent-assisted or staff-assisted check-ins.

## **4. BKL Bangladesh Organization and Publicly Verified Operations**

### **Organization, Leadership, Programs, and Expansion Scale**

**\[Verified Fact\]** BRAC Kumon Limited (BKL) is a BRAC enterprise established in partnership with Kumon Institute of Education Co. Ltd. (KIE), which signed a formal license agreement with BRAC and BKL in 2019 (https://www.kumongroup.com/eng/about/sdgs/index.html

; https://www.brac.net/solutions/investments/brac-kumon-ltd/

). BKL's Bangladesh operations began in 2017 when late Sir Fazle Hasan Abed inaugurated the first center in Dhanmondi (https://www.thedailystar.net/business/organisation-news/press-releases/news/brac-kumon-franchise-orientation-held-3030846

; https://www.dhakatribune.com/business/408606/brac-kumon-ashr-2026-celebrates-3-413-students-for

). BKL's head office operates from BRAC Tower, 8th Floor, 65 Bir Uttam AK Khandaker Road, Mohakhali, Dhaka 1212 (https://brac-kumon.com.bd/contact-us/

). Leadership identified in public reports includes Asif Saleh (Executive Director of BRAC and Chairperson of BKL), Nehal Bin Hasan (Chief Business Officer of BKL), and Tamara Hasan Abed (Managing Director, BRAC Enterprises) (https://www.dhakatribune.com/business/408606/brac-kumon-ashr-2026-celebrates-3-413-students-for

; https://www.brac.net/solutions/investments/brac-kumon-ltd/

).

**\[Verified Fact\]** BKL advertises the Kumon Math Program, Kumon English Program, complimentary Diagnostic Tests (DT), retail Kumon Basic/Verbal/Math/Thinking/Speed & Accuracy Skill Workbooks priced between BDT 989 and BDT 1,141 (https://brac-kumon.com.bd/books/

), and promotional offers including up to 10% off Math + English bundles, 25% GP Star enrollment waivers, and a 50% admission fee waiver for first-time enrollees aged 4–14 during June–July 2026 (https://brac-kumon.com.bd/

; https://brac-kumon.com.bd/enrollnowat50mid/

). Beyond commercial centers, BKL supports social-impact initiatives, including a 2022 partnership with Ekmattra Society at the Ekmattra–Dutch Bangla Bank Academy (https://www.brac.net/solutions/investments/brac-kumon-ltd/

) and a Kumon Math pilot across 17 BRAC Primary Schools serving 510 students (https://brac-kumon.com.bd/wp-content/uploads/2024/03/Enrolment-Bookolet-BRAC-Kumon-Ltd.pdf

).

| **Metric / Expansion Milestone**    | **Publicly Verified Figure**                                                                                                                                               | **Source & Vintage**                       |
|-------------------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------|
| **July 2023 Network Size**          | 10 operating centers in Dhaka; stated target of 50 centers nationwide by 2025.                                                                                             | en.prothomalo.com (Jul 2023)               |
| **BRAC Corporate Profile Snapshot** | More than 7,000 learners enrolled across 29 BRAC Kumon centers nationwide.                                                                                                 | brac.net (undated corporate page)          |
| **April 2026 Press Report**         | **35 centers** across Dhaka and Chattogram; nearly **10,000 students** enrolled; **3,413 students** recognized at ASHR 2026 for studying 1–5+ years ahead of school grade. | dhakatribune.com (Apr 25, 2026)            |
| **Live Center Directory Listings**  | **47 center addresses** listed publicly: **43** in Dhaka City, **1** in Savar, and **3** in Chattogram.                                                                    | brac-kumon.com.bd/find-us/ (accessed 2026) |

*Note on Center Count Discrepancy:* While April 2026 press coverage cited 35 operating centers (https://www.dhakatribune.com/business/408606/brac-kumon-ashr-2026-celebrates-3-413-students-for

), BKL's directory lists 47 locations (https://brac-kumon.com.bd/find-us/

), which may reflect rapid openings through late 2026 or inclusion of newly signed/upcoming centers.

### **Publicly Listed Center Locations and Expansion Targets**

**\[Verified Fact\]** BKL's 47 listed centers are concentrated across Dhaka City neighborhoods—Adabor, Aftabnagar, Badda, Banani, Banasree, Baridhara DOHS, Baridhara J Block, Basabo, Dhanmondi (H-08, R-14, 6th Floor), ECB Chattar, Gulshan 2, Iqbal Road (Mohammadpur), Jatrabari, Kachukhet, Kallyanpur, Kazipara, Khilgaon, Lalmatia, Luxmibazar, Mirpur 1, Mirpur 6, Mirpur 10, Mirpur 60 Feet, Mirpur DOHS, Pallabi, Moghbazar, Ring Road (Mohammadpur), Monipuripara, Panthapath, Purana Paltan, Satmasjid Road (Dhanmondi), Shantinagar, Siddheswari, South Banasree, Uttara Sectors 3, 4, 5, 6, 7, and 12, Wari, West Rampura, and Zigatola—plus Savar (Radio Colony) and three centers in Chattogram (Chawkbazar, GEC More, and Jamalkhan) (https://brac-kumon.com.bd/find-us/

; https://brac-kumon.com.bd/center/dhanmondi/

). Multiple addresses explicitly specify upper-floor commercial or mixed-use buildings (2nd to 6th floors with lifts) (https://brac-kumon.com.bd/find-us/

). BKL is actively soliciting franchisees for additional Dhaka zones (including Azimpur, Dakshin Khan, Gabtoli-Mazar Road, Gazipur, Gopibag, Green Road, Paribagh/Hatirpool, Narayanganj, Niketan, Nikunja, Rayerbazar, Tilpapara, and Tongi), Chattogram zones (Agrabad, Chandgaon Abashik, Hathazari, Nasirabad Housing, Oxygen/Bayezid), and four new regional cities: **Cumilla, Mymensingh, Noakhali, and Rajshahi** (https://brac-kumon.com.bd/franchise-details/

; https://brac-kumon.com.bd/brac-kumon-franchise-referral/

).

### **Franchise Model and Documented Operational Practices**

**\[Verified Fact\]** BKL operates an active owner-operator franchise model requiring a bachelor's degree from a reputed university, Math and English proficiency (verified via a Proficiency Test), passion for working with children, and full-time engagement (https://brac-kumon.com.bd/franchise-details/

). BKL's main franchise page lists ready capital starting at **BDT 25 lakh+** (https://brac-kumon.com.bd/franchise-details/

), whereas its franchise referral page lists **BDT 30–35 lakhs** (and a BDT 20,000 referral bonus) (https://brac-kumon.com.bd/brac-kumon-franchise-referral/

), covering renovation, furniture, rental advance, and branding without direct BKL financing (https://brac-kumon.com.bd/franchise-details/

). Note that BKL's marketing claim of reaching return on investment and profit "in just a year" (https://brac-kumon.com.bd/franchise-details/

) is vendor promotional copy and is not independently verified. Onboarding spans eight steps culminating in a **10-day New Instructor Training (NIT)** and hands-on center visits, with launch typically occurring within three months of agreement signing (https://brac-kumon.com.bd/franchise-details/

). Critically, **absentee ownership is prohibited**: franchisees must personally run day-to-day operations as the face of the center while deciding how many assistants to hire (https://brac-kumon.com.bd/franchise-details/

).

**\[Verified Fact\]** Documented Bangladesh operational practices include twice-weekly student attendance paired with four days of home practice (https://brac-kumon.com.bd/math-program/

; https://brac-kumon.com.bd/english-program/

), structured class sessions on **Saturdays & Tuesdays** or **Sundays & Wednesdays** from **2:00 PM to 7:00 PM** in one-hour blocks, **Mondays** reserved for Diagnostic Tests and parent consultations, **10:00 AM – 6:00 PM** office hours, and **Thursdays & Fridays closed** (https://brac-kumon.com.bd/wp-content/uploads/2024/03/Enrolment-Bookolet-BRAC-Kumon-Ltd.pdf

). BKL also maintains a central warehouse operation (https://fr.scribd.com/document/980001250/Officer-Warehouse-BRAC-Kumon-Limited

) and hosts large annual student recognition events (ASHR) (https://www.dhakatribune.com/business/408606/brac-kumon-ashr-2026-celebrates-3-413-students-for

).

### **Verified Differences from Global Kumon and Unavailable Information**

**\[Verified Fact\]** Three structural differences distinguish BKL from global Kumon benchmarks: BKL brands its language track as the **Kumon English Program** (https://brac-kumon.com.bd/english-program/

) rather than "Reading Program"; BKL aligns center operating and closed days to Bangladesh's weekend and school rhythm (closing Thursdays and Fridays) (https://brac-kumon.com.bd/wp-content/uploads/2024/03/Enrolment-Bookolet-BRAC-Kumon-Ltd.pdf

); and BKL embeds social-impact schooling pilots alongside fee-paying franchises (https://www.brac.net/solutions/investments/brac-kumon-ltd/

; https://brac-kumon.com.bd/wp-content/uploads/2024/03/Enrolment-Bookolet-BRAC-Kumon-Ltd.pdf

).

**\[Unknown — BKL Must Confirm\]** The following internal operational data are **Not found** in public sources: exact count of currently open centers (reconciling 35 vs. 47 listings), per-center student enrollment ranges, center-by-center staffing counts, admission and monthly tuition fees, internal SOPs for attendance and pickup, IMS database architecture and AB Report field schemas, worksheet barcode/QR printing specifications, center PC and internet infrastructure specs, and whether Kumon Connect is piloted in Bangladesh.

## **5. Kumon Center Operating Model**

This section reconstructs the end-to-end operating lifecycle of a BKL center, strictly separating verified BKL practices (\[Verified Fact\]), non-BKL facility/Kumon manuals (\[Industry Best Practice\]), and operational hypotheses (\[Assumption\]).

### **Before Opening, Reception, Arrival Flow, and Student Identification**

**\[Verified Fact\]** BKL's 2024 Enrolment Booklet specifies center office hours starting at **10:00 AM** prior to **2:00 PM** student sessions, while Mondays are dedicated to Diagnostic Tests and parent consultations (https://brac-kumon.com.bd/wp-content/uploads/2024/03/Enrolment-Bookolet-BRAC-Kumon-Ltd.pdf

). Note a minor discrepancy in a third-party 2023 interior design firm listing for BKL's 3,400 sq. ft. Uttara Housebuilding Center, which states Saturday - Thursday 9:00 am - 8:00 pm (https://mavinstudiobd.com/project/uttara-housebuilding-center-brac-kumon/

), suggesting hours may vary slightly by center or evolved by 2024. **\[Assumption\]** Before 2:00 PM on class days, Instructors and assistants prepare individualized student worksheet folders on storage shelves, mark pre-submitted packets, ready the reception terminal/scanner, and conduct morning Diagnostic Tests or parent consultations.

**\[Industry Best Practice\]** According to an archived Kumon Center Design Guidelines document hosted on Scribd—which explicitly references Bangladesh/South Asia building realities such as IPS power backup, AC load support, fireballs, and minimum 8–10 passenger elevators above the 2nd floor (https://www.scribd.com/document/703462727/Kumon-Center-Design-Guidelines-8187

)—centers are partitioned into a Reception Area and waiting room, an Instructor's Office, and a bright, distraction-minimized Classroom with strategically placed worksheet shelves that do not obstruct student movement (https://www.scribd.com/document/703462727/Kumon-Center-Design-Guidelines-8187

).

**\[Verified Fact / Assumption\]** Upon arrival, students enter the reception area, where current manual attendance is recorded in a physical record book (Project Context), submit completed homework from non-center days, and receive that day's classwork worksheets (https://brac-kumon.com.bd/how-kumon-works/

). How students are currently identified at reception—whether by verbal name check, pulling pre-sorted folders from shelves, or a student ID number—is **Not found** in public records, though visually verifying regular students alongside folder lookup is a standard \[Assumption\] for community-based centers.

### **Seating, Classwork Execution, Supervision, and Departure**

**\[Industry Best Practice\]** Classroom desk sizing in general educational standards typically uses individual child tables 60–75 cm wide with 50–75 cm spacing and clear perimeter aisles (https://www.dimensions.com/element/classroom-layout-clearances

). Within Kumon classrooms, \[Assumption\] early learners (ages 4–5) are commonly seated near instructors/assistants for close guidance (https://www.kumonbaulkhamhills.com/wp-content/uploads/2017/08/7A-english.pdf

), while older students sit in independent rows.

**\[Verified Fact\]** Inside the classroom, students work individually through their assigned worksheets (~30 minutes per subject initially), submit finished sheets for marking, immediately correct any mistakes until earning 100 marks, and have their completion time and scores recorded before receiving new homework for non-center days (https://brac-kumon.com.bd/how-kumon-works/

). Throughout study, Instructors and assistants observe focus, encourage self-learning rather than lecturing, and review daily score summaries at check-out (https://brac-kumon.com.bd/how-kumon-works/

; https://www.scribd.com/document/818242308/Grading-and-Instruction-in-the-Kumon-Reading-Program

).

### **Departure, Parent Pickup, Absences, and Schedule Flexibility**

**\[Assumption\]** Upon completing study and receiving take-home worksheets, students exit via reception—often meeting waiting parents or guardians in the reception waiting room or building lobby, particularly for ages 4–12. In urban Dhaka and Chattogram, pickup frequently involves parents, relatives, or family drivers/house-help (\[Assumption\]). Whether BKL centers enforce a formal guardian sign-out or visual handoff protocol is **Not found**.

**\[Verified Fact / Unknown\]** BKL's 2024 Enrolment Booklet displays structured 1-hour time bands (2:00–3:00 PM through 6:00–7:00 PM) on fixed day pairs (Sat/Tue or Sun/Wed) (https://brac-kumon.com.bd/wp-content/uploads/2024/03/Enrolment-Bookolet-BRAC-Kumon-Ltd.pdf

), indicating scheduled time cohorts. However, whether centers enforce strict slot boundaries or allow flexible arrival windows and drop-in make-ups—and how unannounced absences or unexpected visits are handled—is **Not found** and requires BKL confirmation.

## **6. Complete Student Journey**

Understanding where Nimikh's proposed scanner fits requires tracing both initial onboarding and the physical artifacts moving through a recurring visit.

**\[Verified Fact\]** During onboarding, a parent books a free Diagnostic Test (DT) appointment, meets the Instructor, and brings the child for the assessment (https://brac-kumon.com.bd/how-kumon-works/

; https://brac-kumon.com.bd/enrollnowat50mid/

). The Instructor determines the starting point, builds an individual study projection, completes enrollment, and provides a Kumon bag (https://brac-kumon.com.bd/how-kumon-works/

; https://brac-kumon.com.bd/enrollnowat50mid/

). **\[Informed Recommendation\]** Because Phase 1 operates independently of IMS, staff must create the student's profile (and register their barcode/QR value) in Nimikh's system prior to their first class visit so Day-1 arrival does not trigger an "Unknown Code" error.

**\[Verified Fact / Assumption\]** On a recurring class day, a student physically traverses five touchpoints: building entrance/elevator, reception check-in, worksheet submission/collection counter, study desk, and grading/check-out desk. Because BKL's daily routine specifies that students *submit* completed homework upon arrival and *collect* new classwork inside (https://brac-kumon.com.bd/how-kumon-works/

), Nimikh's expected 7-step flow—where the student scans "the same worksheet again before leaving"—faces four distinct physical possibilities that must be verified before finalizing product logic:

<table>
<colgroup>
<col style="width: 30%" />
<col style="width: 32%" />
<col style="width: 36%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Physical Placement of Scannable Code</strong></th>
<th><strong>Physical Movement During Visit</strong></th>
<th><strong>Compatibility with Proposed 7-Step Flow</strong></th>
</tr>
<tr class="odd">
<th><strong>Printed on daily classwork sheet</strong> <em>(Hypothesis A)</em></th>
<th><p>Student collects classwork <em>inside</em> after arriving, completes it, and submits it for marking/filing (how-kumon-works/</p>
<p>).</p></th>
<th><strong>High friction:</strong> Student does not hold today's classwork upon walking through the front door, and may hand it back before walking out.</th>
</tr>
<tr class="header">
<th><strong>Printed on homework sheet</strong> <em>(Hypothesis B)</em></th>
<th><p>Student arrives holding <em>completed</em> homework (submitted at Step 1) and departs holding <em>new</em> homework (issued at Step 6) (how-kumon-works/</p>
<p>).</p></th>
<th><strong>Code mismatch risk:</strong> Arrival packet and departure packet are physically different sheets; arrival and exit strings would differ unless both embed the identical Student ID.</th>
</tr>
<tr class="odd">
<th><strong>Printed on persistent student folder / pouch / cover card</strong> <em>(Hypothesis C)</em></th>
<th>Student carries a dedicated Kumon bag/pouch or persistent barcode card/label across visits.</th>
<th><strong>Optimal fit:</strong> Student holds the exact same scannable token at both entry and exit, eliminating packet-turnover mismatches.</th>
</tr>
<tr class="header">
<th><strong>Generic curriculum/level code only</strong> <em>(Hypothesis D)</em></th>
<th>Pre-printed KIE sheets carry only level/page identifiers (e.g., Math C11), shared across all students at that level.</th>
<th><strong>Fatal blocker:</strong> Cannot identify individual students; requires BKL to adopt student-specific stickers, cover sheets, or ID cards.</th>
</tr>
</thead>
<tbody>
</tbody>
</table>

**\[Unknown — BKL Must Confirm\]** Determining which of Hypotheses A–D reflects reality inside BKL centers is **Not found** in public sources and is Nimikh's top-priority field verification item.

## **7. Student Attendance and Visit Patterns**

### **Attendance Frequency, Scheduling, Dual-Subject Visits, and Multiple Visits**

**\[Verified Fact\]** BKL officially prescribes **twice-weekly center attendance** paired with four days of home practice, estimating **about 30 minutes per subject** for initial classwork (https://brac-kumon.com.bd/math-program/

; https://brac-kumon.com.bd/english-program/

; https://brac-kumon.com.bd/how-kumon-works/

). BKL's 2024 Enrolment Booklet organizes class attendance around two weekly day tracks—**Saturdays & Tuesdays** or **Sundays & Wednesdays**—divided into five one-hour windows between **2:00 PM and 7:00 PM**, with Mondays reserved for DTs/consultations and Thursdays/Fridays closed (https://brac-kumon.com.bd/wp-content/uploads/2024/03/Enrolment-Bookolet-BRAC-Kumon-Ltd.pdf

).

**\[Verified Fact\]** Students frequently enroll in both Math and English (10% Bundle Offer

), and BKL's daily workflow confirms that steps 1–5 (receive classwork, study, submit, correct to 100 marks, record results) repeat when a student takes multiple subjects (https://brac-kumon.com.bd/how-kumon-works/

). **\[Assumption\]** Consequently, dual-subject students studying both subjects in one visit typically remain inside the center for **60–75+ minutes**. However, exact BKL policies regarding **how strictly 1-hour slots are enforced vs. flexible drop-in windows**, **whether Math and English attendance are tracked separately or per visit**, **whether dual-subject students ever split subjects across separate days or make multiple visits in one day**, and **whether homework-only drop-offs count as attendance** are **Not found**.

### **Arrival/Departure Patterns, Peak Windows, Seasonal Rhythms, and Challenges**

**\[Informed Recommendation\]** Although center-level arrival logs are unavailable (**Not found**), Bangladesh's urban school calendar and traffic patterns create predictable operational pressures requiring BKL validation. Because Bangladeshi schools largely finish by early-to-mid afternoon, the **3:00–4:00 PM, 4:00–5:00 PM, and 5:00–6:00 PM** blocks likely carry peak student density, with simultaneous arrivals and departures colliding at top-of-hour :00 transitions. Moreover, because Friday and Saturday are non-school weekend days across Bangladesh while BKL closes Thursdays and Fridays (https://brac-kumon.com.bd/wp-content/uploads/2024/03/Enrolment-Bookolet-BRAC-Kumon-Ltd.pdf

), **Saturday** represents the sole non-school class day and may exhibit heavier daytime/afternoon concentration or flexible timing compared to Tuesday, Wednesday, or Sunday evenings.

Across the academic year, Bangladesh maintains formal school holiday schedules (https://www.dainikshiksha.com/bn/news/view-the-draft-list-of-school-holidays-for-the-2027-academic-year-389959

), and \[Assumption\] religious observances (such as Ramadan, Eid breaks, and Durga Puja), school exam cycles, and severe monsoon traffic disruptions in Dhaka and Chattogram are likely to drive seasonal dips followed by clustered make-up attendance. In addition, BKL runs concentrated mid-year enrollment drives—such as its June–July 2026 50% fee waiver requiring students to start classes in early August (https://brac-kumon.com.bd/enrollnowat50mid/

)—producing predictable August onboarding spikes where unregistered newcomers could trigger "Unknown Code" errors if not pre-enrolled in standalone software.

## **8. Center Staff Roles and Responsibilities**

Public BKL franchise materials confirm only two center-level positions: the **Franchisee/Instructor** and hired **Assistants** (https://brac-kumon.com.bd/franchise-details/

), while corporate and press materials verify **BKL Head Office Management** (https://www.dhakatribune.com/business/408606/brac-kumon-ashr-2026-celebrates-3-413-students-for

) and **Warehouse Operations** (https://fr.scribd.com/document/980001250/Officer-Warehouse-BRAC-Kumon-Limited

). Because franchisees independently decide assistant headcount (https://brac-kumon.com.bd/franchise-details/

), not every center employs separate **Center Managers** or dedicated **Reception/Admin Staff**; in smaller centers, the Franchisee and 1–2 assistants likely absorb all roles.

<table>
<colgroup>
<col style="width: 20%" />
<col style="width: 27%" />
<col style="width: 24%" />
<col style="width: 27%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Role (Verification Status)</strong></th>
<th><strong>Daily Responsibilities &amp; Student Interaction</strong></th>
<th><strong>Attendance Responsibilities &amp; Reporting Needs</strong></th>
<th><strong>Software Tasks &amp; Operational Decisions</strong></th>
</tr>
<tr class="odd">
<th><p><strong>Center Owner / Franchisee / Instructor</strong> (Verified</p>
<p>)</p></th>
<th><p>Full-time on-site lead; runs DTs, plans study progression, observes students, reviews check-out scores, meets parents (how-kumon-works/</p>
<p>).</p></th>
<th>Ultimately accountable for center attendance logs and monthly AB Report submission in IMS; needs daily/monthly summaries and audit oversight.</th>
<th>Registers new students, configures center settings, authorizes/performs attendance corrections, reviews stay durations, exports monthly summary for IMS.</th>
</tr>
<tr class="header">
<th><p><strong>Assistant Instructor</strong> (Verified</p>
<p>)</p></th>
<th><p>Hands out packets, grades worksheets against Answer Books, tracks times, assists early learners (how-kumon-works/</p>
<p>; Grading-and-Instruction</p>
<p>).</p></th>
<th>Helps young children scan, spots students sitting in class who missed check-in, flags unclosed check-outs; needs live Currently Present roster.</th>
<th>Monitors scanner readiness, executes manual check-in/out exceptions (if authorized), resolves "Unknown Code" errors during rush periods.</th>
</tr>
<tr class="odd">
<th><strong>Reception / Admin Staff</strong> <em>(Unknown — likely only in larger centers)</em></th>
<th><p>Greets families, coordinates waiting parents, manages DT bookings and fee inquiries (Enrolment Booklet</p>
<p>).</p></th>
<th>Front-line oversight of arrival/departure flow and parent pickup queries; needs instant lookup of whether a child is currently inside.</th>
<th>Clears reception queues, handles manual fallback when scanner stalls, verifies guardian queries against live presence screen.</th>
</tr>
<tr class="header">
<th><p><strong>Center Manager</strong> (Unknown — limited by no-absentee-owner rule</p>
<p>)</p></th>
<th>If employed at company-owned/flagship hubs, oversees shift coverage, facilities, and parent relations.</th>
<th>Monitors peak-hour congestion, attendance anomalies, and monthly AB Report readiness.</th>
<th>Audits correction history logs, checks staffing vs. hourly arrival peaks, oversees backup compliance.</th>
</tr>
<tr class="odd">
<th><p><strong>BKL Head Office Management</strong> (Verified</p>
<p>)</p></th>
<th><p>Network expansion, franchise governance, partnerships, national events like ASHR (dhakatribune.com</p>
<p>).</p></th>
<th>Currently waits until next month's AB Report for network visibility; needs Phase 2 aggregated attendance &amp; retention metrics.</th>
<th>No daily Phase 1 center tasks; defines Phase 2 network reporting standards and API governance.</th>
</tr>
<tr class="header">
<th><p><strong>BKL Operations Staff</strong> (Assumed from NIT &amp; center visits</p>
<p>)</p></th>
<th><p>Conducts 10-day NIT, center audits, curriculum/franchise support (franchise-details/</p>
<p>).</p></th>
<th>Standardizes attendance SOPs, training guides, and parallel-run protocols across centers.</th>
<th>Decides mandatory training rollout, paper fallback policies, and rollout sequencing across franchises.</th>
</tr>
<tr class="odd">
<th><p><strong>BKL IT &amp; Support Staff</strong> (Unknown — implied by IMS &amp; BRAC IT</p>
<p>)</p></th>
<th>Maintains IMS and corporate technology standards.</th>
<th>Defines AB Report compatibility rules and Phase 2 IMS integration specifications.</th>
<th>Evaluates Nimikh's hosting, database, backup, and API-ready architecture proposals; supports center deployment troubleshooting.</th>
</tr>
</thead>
<tbody>
</tbody>
</table>

## **9. Multi-Center and Franchise Considerations**

**\[Verified Fact\]** BKL's network of 35–47+ centers across Dhaka, Savar, and Chattogram—and planned expansion into Cumilla, Mymensingh, Noakhali, and Rajshahi (https://brac-kumon.com.bd/find-us/

; https://brac-kumon.com.bd/franchise-details/

; https://www.dhakatribune.com/business/408606/brac-kumon-ashr-2026-celebrates-3-413-students-for

)—operates through independently capitalized franchisees (BDT 25–35 lakh+) who locally procure spaces, furniture, and assistant staffing (https://brac-kumon.com.bd/franchise-details/

; https://brac-kumon.com.bd/brac-kumon-franchise-referral/

).

**\[Industry Best Practice / Informed Recommendation\]** In educational franchise networks, centralized brand, curriculum, and reporting standards must function atop uneven local infrastructure. Because Phase 1 operates **standalone at each center** without live IMS connectivity, multi-center standardization introduces five critical operational considerations. First, **centralized vs. center-level authority** creates a split: BKL head office mandates IMS AB Reports and brand standards centrally, while franchisees manage daily rosters, local staff permissions, and local backups until Phase 2 API sync connects centers to headquarters. Second, **staffing asymmetry** means a flagship hub like Dhanmondi may have multiple assistants and dedicated reception support, whereas a new center in Savar or Noakhali may rely solely on the Instructor and one assistant; software workflows must therefore work seamlessly for a single busy operator. Third, **hardware and environmental diversity** across 35–47+ independently fitted centers likely means varying PC ages, Windows builds, desk dimensions, and broadband stability (**Not found**—requires audit), alongside Bangladesh power switchovers on IPS/generators (https://www.scribd.com/document/703462727/Kumon-Center-Design-Guidelines-8187

) that make crash-safe persistence essential. Fourth, **student transfers** between centers (e.g., across Dhaka neighborhoods or between Dhaka and Chattogram) cannot auto-sync in standalone Phase 1; Origin centers must preserve historical logs for prior AB Reports by marking transferred students Inactive/Transferred (never deleting them), while Destination centers need rapid onboarding that retains the student's BKL/IMS Student ID so Phase 2 integration avoids duplicate identities. Fifth, **network-wide deployment standardization** requires zero-friction installation, plug-and-play USB HID scanner compatibility, automated backup routines, and a clean bilingual-friendly UI usable in both Dhaka hubs and smaller regional cities.

## **10. Current Manual Attendance Process Analysis**

**\[Verified Fact\]** Currently, BKL center staff record student visits manually in a physical **record book**, and instructors update the previous month's attendance inside the **AB Report** module of **IMS** during the following month (Project Context).

**\[Informed Recommendation\]** Evaluating paper record books objectively is essential so Nimikh neither underestimates their resilience nor overstates unverified failure rates. Paper record books offer real operational strengths: they never crash during IPS/generator transitions, require zero training, handle walk-in exceptions trivially with handwritten notes, and allow rapid ticking without hardware queues. However, tying live center attendance to monthly retrospective IMS entry imposes structural trade-offs across the network:

| **Operational Dimension**         | **Current Paper + Monthly AB Report Reality**                                                                                                                                          | **Digital Transition Implications for Nimikh**                                                                                                                                           |
|-----------------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Recording Workload**            | Staff log attendance manually during peak afternoon sessions and **re-enter** monthly aggregates into IMS AB Reports the following month.                                              | Phase 1 eliminates live paper writing, *but* until Phase 2 IMS API integration ships, instructors still need a one-click AB-Report-aligned monthly export to avoid manual recalculation. |
| **Data Granularity & Accuracy**   | Paper books typically verify presence/arrival, whereas exact departure times and stay durations are tedious to track and compute manually. Exact error rates at BKL are **Not found**. | Automated arrival/departure timestamps capture exact stay duration effortlessly, though missed scans will still require manual staff correction.                                         |
| **Management Visibility**         | Head office has **zero real-time visibility** (1 to 5+ week reporting lag until next month's AB Report), and center staff lack an instant live headcount dashboard.                    | Phase 1 immediately gives center staff a live Currently Present safety view; head-office visibility awaits Phase 2 API integration.                                                      |
| **Digital Transition & Training** | Franchisees vary in technical fluency; cutting over abruptly during 3:00–6:00 PM peaks risks queue jams if staff hesitate on error screens.                                            | BKL should run a **1–2 week parallel operation** (digital scan + paper log) per center with concise visual SOPs for new and existing staff.                                              |
| **Manual Fallback & Outages**     | Paper continues working seamlessly during PC freezes, OS updates, or unplugged scanners.                                                                                               | Centers must retain a structured paper fallback sheet for outages, paired with an easy batch/backdated manual-entry screen once the computer recovers.                                   |

## **11. Operational Challenges and Opportunities**

Synthesizing BKL's verified practices with Bangladesh center conditions reveals four core operational challenges and two high-value opportunities for Nimikh.

The foremost operational challenge is the **Worksheet Possession Paradox**: because BKL's published workflow states that students submit homework on arrival, receive classwork inside, submit classwork for grading, and carry new homework out (https://brac-kumon.com.bd/how-kumon-works/

), scanning "the same worksheet" at both arrival and departure fails if the student exchanges physical packets mid-visit—unless the barcode encodes a persistent Student ID across packets or sits on a permanent student folder/card. A second challenge is **Child Ergonomics at Peak** :00 **Turnovers**: serving ages 4–14 (https://brac-kumon.com.bd/enrollnowat50mid/

) inside concentrated 1-hour blocks (2:00–7:00 PM) (https://brac-kumon.com.bd/wp-content/uploads/2024/03/Enrolment-Bookolet-BRAC-Kumon-Ltd.pdf

) means elevator arrivals from multi-story Dhaka buildings (https://brac-kumon.com.bd/find-us/

) collide with departing children and waiting parents; clumsy trigger scanners or blocking error pop-ups will create reception bottlenecks. A third challenge is **Dual-Subject Visit Logic**: because BKL incentivizes combined Math and English enrollment (https://brac-kumon.com.bd/

), duplicate-scan protection must neither fail to block accidental double-taps nor mistakenly check out a student halfway through a 60-minute two-subject session. A fourth challenge is **Infrastructure and Date-Rollover Resilience**: IPS switchovers (https://www.scribd.com/document/703462727/Kumon-Center-Design-Guidelines-8187

) require crash-safe disk writes, while missed departure scans must be date-isolated so an unclosed Tuesday visit never corrupts a Saturday arrival scan.

Conversely, digital attendance unlocks immediate value. For center staff and parents, a live Currently Present roster with elapsed stay time strengthens child safeguarding and eliminates classroom interruptions during pickup queries. For instructors and BKL operations, automated stay calculation and AB-Report-ready monthly summaries dramatically reduce month-end administrative overhead even before Phase 2 IMS API integration arrives.

## **12. Detailed Workflow Tables for All Requested Scenarios**

The twelve scenarios below trace real-world center workflows across verified steps (\[Verified Fact\]), operational hypotheses (\[Assumption\]), and explicit validation gaps (\[Unknown\]).

### **12.1 Scenario 1: Normal Student Arrival**

<table>
<colgroup>
<col style="width: 23%" />
<col style="width: 76%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Dimension</strong></th>
<th><strong>Workflow Analysis</strong></th>
</tr>
<tr class="odd">
<th><strong>Actors</strong></th>
<th>Student (ages 4–14+); Reception/Assistant Staff; Parent/Guardian (for young children).</th>
</tr>
<tr class="header">
<th><strong>Starting Event</strong></th>
<th><p>Student arrives at center reception for a scheduled class session (e.g., Sat/Tue or Sun/Wed, 2:00–7:00 PM</p>
<p>).</p></th>
</tr>
<tr class="odd">
<th><strong>Sequential Activities</strong></th>
<th><p>1. Student enters reception with Kumon bag. 2. Approaches scanner station. 3. Presents coded worksheet/folder under scanner. 4. System validates code, logs arrival timestamp, displays confirmation, and adds student to Currently Present. 5. Student submits completed homework, receives classwork (how-kumon-works/</p>
<p>), and proceeds to study desk.</p></th>
</tr>
<tr class="header">
<th><strong>Decisions</strong></th>
<th>Is scanner connected/ready? Is code valid? Is student already marked present within duplicate-debounce window?</th>
</tr>
<tr class="odd">
<th><strong>Information Exchanged</strong></th>
<th>Scanned code → Student ID, Student Name, Arrival Timestamp, green Checked In visual + audio chime.</th>
</tr>
<tr class="header">
<th><strong>Physical Interactions</strong></th>
<th>Unzipping bag, holding sheet/folder steady under optical beam, placing homework in drop box, taking classwork.</th>
</tr>
<tr class="odd">
<th><strong>Bottlenecks</strong></th>
<th>Young children (ages 4–5) struggling to locate sheets or reach high adult counters.</th>
</tr>
<tr class="header">
<th><strong>Potential Errors</strong></th>
<th>Double-scan within 2 seconds; creased barcode failing to read; scanning sibling's sheet.</th>
</tr>
<tr class="odd">
<th><strong>Attendance Implications</strong></th>
<th>Arrival logged; status set to Currently Present; stay timer begins.</th>
</tr>
<tr class="header">
<th><strong>Recovery Opportunities</strong></th>
<th>Configurable duplicate-scan debounce (e.g., 2–5 min cooldown showing "Already Checked In"); visible scanner-ready status indicator on staff screen.</th>
</tr>
<tr class="odd">
<th><strong>Questions for BKL</strong></th>
<th>Where is the scannable code physically printed—homework sheet, classwork sheet, or persistent folder/card?</th>
</tr>
</thead>
<tbody>
</tbody>
</table>

### **12.2 Scenario 2: Normal Student Departure**

<table>
<colgroup>
<col style="width: 23%" />
<col style="width: 76%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Dimension</strong></th>
<th><strong>Workflow Analysis</strong></th>
</tr>
<tr class="odd">
<th><strong>Actors</strong></th>
<th>Student; Instructor / Assistant Instructor; Parent/Guardian (if collecting child).</th>
</tr>
<tr class="header">
<th><strong>Starting Event</strong></th>
<th><p>Student finishes assigned worksheets, achieves 100 marks after corrections, receives new homework (how-kumon-works/</p>
<p>), and prepares to leave.</p></th>
</tr>
<tr class="odd">
<th><strong>Sequential Activities</strong></th>
<th><p>1. Instructor/assistant completes check-out review (Grading-and-Instruction</p>
<p>) and hands over homework. 2. Student walks to scanning station. 3. Scans code before exiting. 4. System matches active same-day arrival, logs departure timestamp, computes stay duration, removes student from Currently Present, and saves history. 5. Student exits.</p></th>
</tr>
<tr class="header">
<th><strong>Decisions</strong></th>
<th>Does an open same-day check-in exist? Has minimum stay threshold elapsed (preventing accidental entry double-tap from closing visit)?</th>
</tr>
<tr class="odd">
<th><strong>Information Exchanged</strong></th>
<th>Scanned code → Student ID, Departure Timestamp, Calculated Stay Duration, Checked Out confirmation.</th>
</tr>
<tr class="header">
<th><strong>Physical Interactions</strong></th>
<th>Holding worksheet/folder under scanner before zipping Kumon bag; walking out to lift/stairs.</th>
</tr>
<tr class="odd">
<th><strong>Bottlenecks</strong></th>
<th>Check-out review desk backing up into reception exit path.</th>
</tr>
<tr class="header">
<th><strong>Potential Errors</strong></th>
<th>Student scans <em>new</em> homework packet whose code differs from arrival sheet (if packet-specific); double-scan on exit.</th>
</tr>
<tr class="odd">
<th><strong>Attendance Implications</strong></th>
<th>Visit record closed cleanly; accurate stay duration persisted to local history.</th>
</tr>
<tr class="header">
<th><strong>Recovery Opportunities</strong></th>
<th>Minimum-stay guard before departure trigger (overrideable by staff); one-click staff manual check-out if student exits with hands full.</th>
</tr>
<tr class="odd">
<th><strong>Questions for BKL</strong></th>
<th>Does the student carry the exact same barcode string at exit as at entry?</th>
</tr>
</thead>
<tbody>
</tbody>
</table>

### **12.3 Scenario 3: Multiple Students Arriving Together**

<table>
<colgroup>
<col style="width: 24%" />
<col style="width: 75%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Dimension</strong></th>
<th><strong>Workflow Analysis</strong></th>
</tr>
<tr class="odd">
<th><strong>Actors</strong></th>
<th><p>2–5+ students (siblings, carpool peers, or elevator group from upper-floor centers</p>
<p>); Reception/Assistant Staff.</p></th>
</tr>
<tr class="header">
<th><strong>Starting Event</strong></th>
<th>Lift doors open or group enters reception simultaneously.</th>
</tr>
<tr class="odd">
<th><strong>Sequential Activities</strong></th>
<th>1. Students queue briefly at scanner. 2. First student scans and steps toward worksheet tray. 3. Subsequent students scan back-to-back in rapid succession. 4. Staff glance at live confirmation feed to verify every child registered.</th>
</tr>
<tr class="header">
<th><strong>Decisions</strong></th>
<th>Can scanner handle 1–2 second successive reads cleanly? Do siblings accidentally present each other's bags/sheets?</th>
</tr>
<tr class="odd">
<th><strong>Information Exchanged</strong></th>
<th>Rapid batch of Student IDs → sequential arrival logs and rolling list of recently scanned names.</th>
</tr>
<tr class="header">
<th><strong>Physical Interactions</strong></th>
<th>Crowding at reception table; Kumon bags colliding; children reaching over one another.</th>
</tr>
<tr class="odd">
<th><strong>Bottlenecks</strong></th>
<th>One child digging inside a backpack while others wait behind.</th>
</tr>
<tr class="header">
<th><strong>Potential Errors</strong></th>
<th>Child in middle of group skips scanning thinking the beep was theirs; sibling scans twice.</th>
</tr>
<tr class="odd">
<th><strong>Attendance Implications</strong></th>
<th>Missed child sits in class unmarked (Absent falsely); sibling swaps misattribute arrival times.</th>
</tr>
<tr class="header">
<th><strong>Recovery Opportunities</strong></th>
<th>Display last 3–5 scanned names clearly ("Checked In: Ayan, Sara, Tariq"); distinct success chime; easy staff add-missed-student action.</th>
</tr>
<tr class="odd">
<th><strong>Questions for BKL</strong></th>
<th>How many students typically enter together at peak lift/carpool drops? Do siblings use separate Kumon bags?</th>
</tr>
</thead>
<tbody>
</tbody>
</table>

### **12.4 Scenario 4: Student Arriving During a Busy Period**

<table>
<colgroup>
<col style="width: 24%" />
<col style="width: 75%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Dimension</strong></th>
<th><strong>Workflow Analysis</strong></th>
</tr>
<tr class="odd">
<th><strong>Actors</strong></th>
<th>Arriving student(s); departing students from prior slot; waiting parents; busy Instructor/Assistants.</th>
</tr>
<tr class="header">
<th><strong>Starting Event</strong></th>
<th><p>Hourly slot transition (e.g., 3:00 PM, 4:00 PM, or 5:00 PM</p>
<p>) when outgoing and incoming cohorts overlap.</p></th>
</tr>
<tr class="odd">
<th><strong>Sequential Activities</strong></th>
<th>1. Incoming and outgoing students converge near reception. 2. Staff are simultaneously grading, briefing parents, and issuing packets. 3. Students self-scan autonomously as system auto-toggles Check-In vs. Check-Out based on live status.</th>
</tr>
<tr class="header">
<th><strong>Decisions</strong></th>
<th>Auto-toggle on single shared scanner vs. separate directional flow? How to handle an error scan without blocking the queue?</th>
</tr>
<tr class="odd">
<th><strong>Information Exchanged</strong></th>
<th>Code → auto-determined IN (green) or OUT (blue) banner with student name and elapsed time.</th>
</tr>
<tr class="header">
<th><strong>Physical Interactions</strong></th>
<th><p>Bidirectional foot traffic; backpacks blocking narrow reception passage (Center Design Guidelines warns against obstruction</p>
<p>).</p></th>
</tr>
<tr class="odd">
<th><strong>Bottlenecks</strong></th>
<th>Single scanning spot shared by arrivals, departures, and parent inquiries; blocking modal error pop-ups freezing self-service flow.</th>
</tr>
<tr class="header">
<th><strong>Potential Errors</strong></th>
<th>Unknown-code modal requiring mouse click while staff are across the room; frustrated child bypassing scanner to avoid waiting.</th>
</tr>
<tr class="odd">
<th><strong>Attendance Implications</strong></th>
<th>Queue friction directly drives missed scans and inaccurate Currently Present counts.</th>
</tr>
<tr class="header">
<th><strong>Recovery Opportunities</strong></th>
<th>Non-blocking, auto-clearing error banners (e.g., 4-second alert + distinct tone + failed-scan log) so the next student can scan immediately; place scanner away from parent consultation chairs.</th>
</tr>
<tr class="odd">
<th><strong>Questions for BKL</strong></th>
<th>What is peak headcount inside a center during the 4:00–5:00 PM and 5:00–6:00 PM blocks?</th>
</tr>
</thead>
<tbody>
</tbody>
</table>

### **12.5 Scenario 5: Student Attending Math and English**

<table>
<colgroup>
<col style="width: 24%" />
<col style="width: 75%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Dimension</strong></th>
<th><strong>Workflow Analysis</strong></th>
</tr>
<tr class="odd">
<th><strong>Actors</strong></th>
<th><p>Dual-subject student (10% Bundle</p>
<p>); Math/English grading assistants; Instructor.</p></th>
</tr>
<tr class="header">
<th><strong>Starting Event</strong></th>
<th><p>Student arrives intending to complete both Math (~30 min) and English (~30 min) in a single visit (how-kumon-works/</p>
<p>).</p></th>
</tr>
<tr class="odd">
<th><strong>Sequential Activities</strong></th>
<th><p>1. Student scans on arrival. 2. Completes Subject 1, corrects to 100 marks (how-kumon-works/</p>
<p>). 3. Collects Subject 2 classwork and studies another ~30 minutes. 4. Submits, corrects to 100 marks, receives both homework packets. 5. Scans once on final departure (~60–75 min stay).</p></th>
</tr>
<tr class="header">
<th><strong>Decisions</strong></th>
<th>Does BKL track <strong>visit attendance</strong> (1 entry + 1 exit) or <strong>subject-level attendance</strong>? What if Math and English packets carry different barcodes?</th>
</tr>
<tr class="odd">
<th><strong>Information Exchanged</strong></th>
<th>If subject codes differ, both codes must resolve to the same Student ID (with optional subject metadata) without closing the visit mid-session.</th>
</tr>
<tr class="header">
<th><strong>Physical Interactions</strong></th>
<th>Carrying two folders/packets; returning to worksheet counter midway through visit.</th>
</tr>
<tr class="odd">
<th><strong>Bottlenecks</strong></th>
<th>Mid-session counter visit: if student scans second packet at minute 30, naive toggle logic checks them <em>out</em> while they sit down for Subject 2!</th>
</tr>
<tr class="header">
<th><strong>Potential Errors</strong></th>
<th>Scanning both packets at entry → immediate Check-In + Check-Out (0 min duration); scanning Math at arrival and English at departure.</th>
</tr>
<tr class="odd">
<th><strong>Attendance Implications</strong></th>
<th>Naive packet-level toggling corrupts stay duration (0 min or 30 min instead of 60+ min) and hides active students from Currently Present.</th>
</tr>
<tr class="header">
<th><strong>Recovery Opportunities</strong></th>
<th>Anchor state machine to <strong>Student ID</strong> (not packet ID); support multiple mapped codes per student; validate with BKL whether dual-subject check-in needs one scan or subject tagging.</th>
</tr>
<tr class="odd">
<th><strong>Questions for BKL</strong></th>
<th>Does the IMS AB Report track attendance per physical visit or separately for Math and English? Do dual-subject students have one code or two?</th>
</tr>
</thead>
<tbody>
</tbody>
</table>

### **12.6 Scenario 6: Damaged or Incorrect Worksheet**

<table>
<colgroup>
<col style="width: 23%" />
<col style="width: 76%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Dimension</strong></th>
<th><strong>Workflow Analysis</strong></th>
</tr>
<tr class="odd">
<th><strong>Actors</strong></th>
<th>Student; Assistant/Reception Staff; Instructor.</th>
</tr>
<tr class="header">
<th><strong>Starting Event</strong></th>
<th><p>Student presents a torn, rain-soaked, smudged, uncoded retail workbook (books/</p>
<p>), or sibling's/wrong student's worksheet.</p></th>
</tr>
<tr class="odd">
<th><strong>Sequential Activities</strong></th>
<th>1. Student attempts scan. 2. Either scanner fails to read (physical damage) or system rejects "Unknown Code" (no attendance logged, per requirement) or displays wrong child's name. 3. Student notifies staff. 4. Staff verify identity manually, record attendance via authorized admin UI, and replace/re-label cover if needed.</th>
</tr>
<tr class="header">
<th><strong>Decisions</strong></th>
<th>Unreadable code vs. unregistered code vs. swapped packet? Should staff issue a replacement label immediately?</th>
</tr>
<tr class="odd">
<th><strong>Information Exchanged</strong></th>
<th>Clear "Unknown / Unreadable Code — Please See Staff" message; staff search by Student Name / Student ID / Guardian Phone; manual check-in/out entry.</th>
</tr>
<tr class="header">
<th><strong>Physical Interactions</strong></th>
<th>Flattening crumpled sheets; waving paper repeatedly under scanner; staff checking folder cover.</th>
</tr>
<tr class="odd">
<th><strong>Bottlenecks</strong></th>
<th>Child repeatedly re-scanning damaged sheet, blocking queue.</th>
</tr>
<tr class="header">
<th><strong>Potential Errors</strong></th>
<th>Child walks away assuming scan worked; staff select wrong child with a common Bangladeshi name if search lacks Guardian Phone/ID disambiguation.</th>
</tr>
<tr class="odd">
<th><strong>Attendance Implications</strong></th>
<th>Unknown codes rightly prevent bad logs, requiring quick manual intervention so student isn't marked absent.</th>
</tr>
<tr class="header">
<th><strong>Recovery Opportunities</strong></th>
<th>Distinct error sound + clear message; disambiguated search (Name + ID + Phone); keeping backup laminated student barcode cards at reception or in pouches.</th>
</tr>
<tr class="odd">
<th><strong>Questions for BKL</strong></th>
<th><p>Can centers print replacement barcode labels on-site, or are coded materials strictly supplied from BKL's central warehouse (Officer-Warehouse</p>
<p>)?</p></th>
</tr>
</thead>
<tbody>
</tbody>
</table>

### **12.7 Scenario 7: Student Forgetting to Scan (Arrival)**

<table>
<colgroup>
<col style="width: 23%" />
<col style="width: 76%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Dimension</strong></th>
<th><strong>Workflow Analysis</strong></th>
</tr>
<tr class="odd">
<th><strong>Actors</strong></th>
<th>Student; Instructor/Assistant; Parent (possibly).</th>
</tr>
<tr class="header">
<th><strong>Starting Event</strong></th>
<th>Student walks past scanner straight to worksheet tray/desk and starts studying without checking in.</th>
</tr>
<tr class="odd">
<th><strong>Sequential Activities</strong></th>
<th>1. Student studies and submits worksheets. 2. Gap is noticed either via Currently Present check during class OR when student scans at departure! 3. On departure scan with <em>no active arrival today</em>, system alerts staff rather than blindly treating exit as an arrival. 4. Staff verify arrival time (e.g., from worksheet start time or class observation) and manually record arrival + departure (audit history preserved).</th>
</tr>
<tr class="header">
<th><strong>Decisions</strong></th>
<th>When an un-checked-in student scans late in their visit, how does staff prevent the system from marking them "Arrived" right as they walk out the door?</th>
</tr>
<tr class="odd">
<th><strong>Information Exchanged</strong></th>
<th>Alert ("No arrival scan found for [Name] today"); manual arrival timestamp + correction reason ("Forgot arrival scan").</th>
</tr>
<tr class="header">
<th><strong>Physical Interactions</strong></th>
<th>Distracted child walking straight to friends/desk at arrival; scanning once while walking out.</th>
</tr>
<tr class="odd">
<th><strong>Bottlenecks</strong></th>
<th>Catching the error only at exit delays departure during peak rush.</th>
</tr>
<tr class="header">
<th><strong>Potential Errors</strong></th>
<th><strong>Critical Design Trap:</strong> Blindly treating any scan with no open check-in as a new Arrival causes a forgetful departing child to become Currently Present overnight!</th>
</tr>
<tr class="odd">
<th><strong>Attendance Implications</strong></th>
<th>Distorts stay durations and leaves phantom Currently Present records if undetected.</th>
</tr>
<tr class="header">
<th><strong>Recovery Opportunities</strong></th>
<th>Prompt staff when a single scan occurs without prior check-in ("Mark as Missed Arrival + Departure Now?"); let staff enter arrival time easily; show scheduled cohort roster so staff spot missing arrivals early.</th>
</tr>
<tr class="odd">
<th><strong>Questions for BKL</strong></th>
<th><p>Since students log completion time on worksheets (how-kumon-works/</p>
<p>), do they also write start times on sheets that staff can use to reconstruct missed arrivals?</p></th>
</tr>
</thead>
<tbody>
</tbody>
</table>

### **12.8 Scenario 8: Student Leaving Without Scanning (Departure)**

| **Dimension**               | **Workflow Analysis**                                                                                                                                                                                                                                                                                                                 |
|-----------------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Actors**                  | Student; Parent/Guardian; Instructor/Assistant.                                                                                                                                                                                                                                                                                       |
| **Starting Event**          | Student exits center (e.g., rushing to waiting parent/car in rain or traffic) without scanning departure code.                                                                                                                                                                                                                        |
| **Sequential Activities**   | 1\. Student leaves; status remains Currently Present. 2. During hourly check or center closing, staff compare Currently Present list against empty classroom. 3. Staff manually close visit with estimated departure time and reason ("Left without scanning"). 4. Original arrival scan remains preserved in correction audit trail. |
| **Decisions**               | When do staff reconcile open records—hourly or at closing? What timestamp is entered if exact exit minute is forgotten?                                                                                                                                                                                                               |
| **Information Exchanged**   | Currently Present list vs. physical room count; manual departure timestamp; correction reason + staff user ID.                                                                                                                                                                                                                        |
| **Physical Interactions**   | Parent waving from doorway/lift; child running out mid-zipping bag.                                                                                                                                                                                                                                                                   |
| **Bottlenecks**             | Reconciling multiple open records manually at 7:00 PM closing.                                                                                                                                                                                                                                                                        |
| **Potential Errors**        | Closing a 4:00 PM leaver at 7:05 PM using "Current Time" falsely logs a 3-hour stay; failing to isolate unclosed records across days causes Saturday's arrival scan to close Tuesday's session!                                                                                                                                       |
| **Attendance Implications** | **Cross-day rollover hazard:** Unclosed visits MUST be date-scoped so a prior day's open record never hijacks the next visit's arrival scan.                                                                                                                                                                                          |
| **Recovery Opportunities**  | Strict same-day matching (yesterday's unclosed records move to "Needs Review / Unclosed Prior Visits" rather than staying active); amber "In center \>90 min" warning badge prompting timely checks while staff still remember exit time.                                                                                             |
| **Questions for BKL**       | What is the longest legitimate single-visit duration at BKL? Who is authorized to close missed check-outs?                                                                                                                                                                                                                            |

### **12.9 Scenario 9: Student Requiring Instructor Assistance**

<table>
<colgroup>
<col style="width: 24%" />
<col style="width: 75%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Dimension</strong></th>
<th><strong>Workflow Analysis</strong></th>
</tr>
<tr class="odd">
<th><strong>Actors</strong></th>
<th>Student (especially ages 4–5 or student struggling with corrections); Instructor / Assistant.</th>
</tr>
<tr class="header">
<th><strong>Starting Event</strong></th>
<th><p>Student stalls on material, requires repeated correction loops (how-kumon-works/</p>
<p>), or needs constant early-learner guidance (7A-english.pdf</p>
<p>).</p></th>
</tr>
<tr class="odd">
<th><strong>Sequential Activities</strong></th>
<th><p>1. Student scans in normally. 2. Completes initial worksheet set (~30 min). 3. Submits work, receives corrections, and receives guided prompting from Instructor (how-kumon-works/</p>
<p>). 4. Total stay stretches to 50–75+ minutes. 5. Student completes corrections to 100 marks, receives homework, and scans departure normally.</p></th>
</tr>
<tr class="header">
<th><strong>Decisions</strong></th>
<th>Should prolonged stay trigger an Instructor check-in with waiting parent? Does overtime affect seating for the next 1-hour cohort?</th>
</tr>
<tr class="odd">
<th><strong>Information Exchanged</strong></th>
<th>Live elapsed stay duration (55 mins) visible on staff view; check-out summary reviewed with Instructor.</th>
</tr>
<tr class="header">
<th><strong>Physical Interactions</strong></th>
<th>Repeated trips between study desk and grading table; prolonged parent wait in reception.</th>
</tr>
<tr class="odd">
<th><strong>Bottlenecks</strong></th>
<th>Parents asking staff why a 30-minute session is taking an hour; classroom seat occupied past slot boundary.</th>
</tr>
<tr class="header">
<th><strong>Potential Errors</strong></th>
<th>Staff assuming an overdue student already left without scanning and manually closing their attendance while the child is still in class!</th>
</tr>
<tr class="odd">
<th><strong>Attendance Implications</strong></th>
<th>Accurate stay duration becomes an informal pedagogical indicator of heavy correction effort or dual-subject workload.</th>
</tr>
<tr class="header">
<th><strong>Recovery Opportunities</strong></th>
<th>Live elapsed-time column lets reception staff reassure parents immediately ("Checked in 4:05 PM, still studying") without interrupting the Instructor; set amber overdue warnings conservatively (e.g., &gt;90–120 min) to prevent premature manual closure.</th>
</tr>
<tr class="odd">
<th><strong>Questions for BKL</strong></th>
<th>How long do extended correction sessions typically run for single-subject vs. dual-subject learners?</th>
</tr>
</thead>
<tbody>
</tbody>
</table>

### **12.10 Scenario 10: Parent/Guardian Pickup**

<table>
<colgroup>
<col style="width: 24%" />
<col style="width: 75%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Dimension</strong></th>
<th><strong>Workflow Analysis</strong></th>
</tr>
<tr class="odd">
<th><strong>Actors</strong></th>
<th>Parent/Guardian (or driver/relative/house-help); Student; Reception/Assistant Staff.</th>
</tr>
<tr class="header">
<th><strong>Starting Event</strong></th>
<th>Guardian arrives at waiting area or building lobby to collect child (common for ages 4–12).</th>
</tr>
<tr class="odd">
<th><strong>Sequential Activities</strong></th>
<th>1. Guardian waits in reception or messages/calls center. 2. Staff verify child's status via Currently Present screen (Checked in 3:08 PM). 3. Child completes work, gets homework, scans departure code. 4. Child joins guardian and exits.</th>
</tr>
<tr class="header">
<th><strong>Decisions</strong></th>
<th>Does the center enforce authorized-pickup verification before releasing younger children?</th>
</tr>
<tr class="odd">
<th><strong>Information Exchanged</strong></th>
<th>Guardian inquiry → staff verbal confirmation of check-in/out status; departure scan updates live roster.</th>
</tr>
<tr class="header">
<th><strong>Physical Interactions</strong></th>
<th><p>Guardians congregating in reception (Center Design Guidelines</p>
<p>); children rushing toward parents and bypassing scanner.</p></th>
</tr>
<tr class="odd">
<th><strong>Bottlenecks</strong></th>
<th>Crowded waiting areas near exit door; parents interrupting classroom staff to check progress.</th>
</tr>
<tr class="header">
<th><strong>Potential Errors</strong></th>
<th>Child exits straight into parent's hand without scanning out (Scenario 8); parent drops off homework alone without child attending.</th>
</tr>
<tr class="odd">
<th><strong>Attendance Implications</strong></th>
<th>Reliable entry/exit timestamps resolve parent inquiries ("When did my child leave?") and improve child safety accountability.</th>
</tr>
<tr class="header">
<th><strong>Recovery Opportunities</strong></th>
<th>Quick-glance Currently Present search by student name/parent phone; place exit scanner directly in the path between grading desk and waiting room before parent handoff.</th>
</tr>
<tr class="odd">
<th><strong>Questions for BKL</strong></th>
<th>Do parents wait inside reception or downstairs in building lobbies? How are drivers/relatives verified during pickup?</th>
</tr>
</thead>
<tbody>
</tbody>
</table>

### **12.11 Scenario 11: Unexpected Student Visit**

<table>
<colgroup>
<col style="width: 24%" />
<col style="width: 75%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Dimension</strong></th>
<th><strong>Workflow Analysis</strong></th>
</tr>
<tr class="odd">
<th><strong>Actors</strong></th>
<th><p>Enrolled student arriving off-schedule (make-up/rescheduled visit) OR prospective DT walk-in visitor (Enrolment Booklet</p>
<p>); Staff.</p></th>
</tr>
<tr class="header">
<th><strong>Starting Event</strong></th>
<th>Student arrives on an unscheduled day/time (e.g., Sat/Tue student visiting Wednesday due to school exam or rain), or walk-in DT visitor arrives.</th>
</tr>
<tr class="odd">
<th><strong>Sequential Activities</strong></th>
<th><em>Enrolled off-schedule:</em> 1. Student scans code. 2. System identifies active student and logs arrival cleanly (optionally tagging "Off-Schedule" without blocking). 3. Staff retrieve student's folder and assign a desk. <em>Walk-in DT:</em> 1. Visitor has no code; staff conduct DT separately without polluting regular attendance logs.</th>
</tr>
<tr class="header">
<th><strong>Decisions</strong></th>
<th>Should software enforce strict slot schedules (blocking unscheduled scans) OR accept any active student? How to handle inactive/paused students scanning old sheets?</th>
</tr>
<tr class="odd">
<th><strong>Information Exchanged</strong></th>
<th>Student ID, Active/Inactive Status, Scheduled Days (if stored), Arrival Timestamp.</th>
</tr>
<tr class="header">
<th><strong>Physical Interactions</strong></th>
<th>Staff pulling folder from non-today storage shelf; finding spare desk space.</th>
</tr>
<tr class="odd">
<th><strong>Bottlenecks</strong></th>
<th>Rigid software schedule-locks rejecting valid make-up visits during busy hours.</th>
</tr>
<tr class="header">
<th><strong>Potential Errors</strong></th>
<th>Newly enrolled Day-1 student not yet entered into standalone DB triggers "Unknown Code"; paused/withdrawn student scanning old packet generates active attendance.</th>
</tr>
<tr class="odd">
<th><strong>Attendance Implications</strong></th>
<th>Software must allow flexible off-slot visits for Active students while warning staff if an Inactive/Paused student scans in.</th>
</tr>
<tr class="header">
<th><strong>Recovery Opportunities</strong></th>
<th>Permissive check-in for all Active students regardless of hour/day; fast "Register Student" workflow for Day-1 newcomers; separate "Inactive Student Alert" warning.</th>
</tr>
<tr class="odd">
<th><strong>Questions for BKL</strong></th>
<th>How frequently do make-up visits occur across Sat/Tue and Sun/Wed cohorts? Are DT visits or homework-only drop-offs counted in AB Reports?</th>
</tr>
</thead>
<tbody>
</tbody>
</table>

### **12.12 Scenario 12: Student Transferring Between Centers**

<table>
<colgroup>
<col style="width: 23%" />
<col style="width: 76%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Dimension</strong></th>
<th><strong>Workflow Analysis</strong></th>
</tr>
<tr class="odd">
<th><strong>Actors</strong></th>
<th>Transferring student &amp; parent; Origin Center Instructor; Destination Center Instructor; BKL Head Office.</th>
</tr>
<tr class="header">
<th><strong>Starting Event</strong></th>
<th><p>Family relocates (e.g., within Dhaka or Dhaka ↔︎ Chattogram</p>
<p>) and shifts child to another BKL center.</p></th>
</tr>
<tr class="odd">
<th><strong>Sequential Activities</strong></th>
<th><em>Phase 1 (Standalone):</em> 1. Origin center marks student Transferred / Inactive (retaining historical logs for prior AB Reports). 2. Student arrives at Destination center. 3. Destination staff register student (preserving official BKL Student ID and barcode) into Destination's local database before Day-1 scan. 4. Student scans normally at new center.</th>
</tr>
<tr class="header">
<th><strong>Decisions</strong></th>
<th>Does the student keep their exact BKL Student ID and worksheet code across centers, or get re-issued a new ID?</th>
</tr>
<tr class="odd">
<th><strong>Information Exchanged</strong></th>
<th>Student ID, Name, Program(s), Transfer Date, Historical Logs (stay at Origin).</th>
</tr>
<tr class="header">
<th><strong>Physical Interactions</strong></th>
<th>Student presenting existing Kumon bag/worksheets from Origin center on Day 1.</th>
</tr>
<tr class="odd">
<th><strong>Bottlenecks</strong></th>
<th>Unannounced transfer student arriving at Destination before local registration causes "Unknown Code" delay.</th>
</tr>
<tr class="header">
<th><strong>Potential Errors</strong></th>
<th>Deleting student at Origin wipes past AB Report audit logs; creating an arbitrary new local ID at Destination breaks future Phase 2 IMS API matching.</th>
</tr>
<tr class="odd">
<th><strong>Attendance Implications</strong></th>
<th>Historical logs must be immutable/archived at Origin; Phase 1 local records must store BKL's canonical IMS Student ID field for clean Phase 2 reconciliation.</th>
</tr>
<tr class="header">
<th><strong>Recovery Opportunities</strong></th>
<th>Status: Active / Inactive / Transferred flag (soft archive, never hard delete); optional JSON/CSV student-profile export/import between centers in Phase 1 prior to Phase 2 API sync.</th>
</tr>
<tr class="odd">
<th><strong>Questions for BKL</strong></th>
<th>Do transferring students retain one permanent BKL Student ID across all centers in IMS?</th>
</tr>
</thead>
<tbody>
</tbody>
</table>

## **13. Implications for the Proposed Attendance System**

Translating BKL's real center environment into operational design principles clarifies physical placement, congestion control, staff data needs, automation boundaries, and mandatory field validations.

**Fitting Scanning into the Student Journey & Station Placement:** \[Informed Recommendation\] Scanning must sit directly along the natural arrival-to-worksheet-tray path and the grading-desk-to-exit path, without forcing young children to detour behind an adult counter. Practically, a **child-height counter (70–85 cm)** positioned inside reception—within direct line-of-sight and earshot of reception/assistant staff—paired with a **hands-free, fixed-mount 2D presentation scanner** (omni-directional, triggerless optical reading of 1D barcodes and 2D QR codes) matches the ergonomics of 4–14-year-olds far better than a handheld trigger gun. Crucially, if BKL's arrival homework and departure homework carry *different* packet codes, the system must either parse a persistent Student ID embedded inside both codes or anchor scanning to a persistent Kumon folder/card rather than disposable daily sheets.

**Preventing Queues and Missed Scans:** \[Informed Recommendation\] Queues form when students dig inside backpacks at a single pinch point, when children struggle with scanner aim, or when an "Unknown Code" pop-up locks the screen until clicked. Sub-second auto-read scanning, distinct non-blocking audio chimes (Check-In, Check-Out, Duplicate Warning, Unknown/Error), and a rolling screen banner showing the last 3–5 scanned names keep lines moving during :00 hourly turnovers. Missed scans arise primarily from multi-child lift arrivals, hurried parent pickups, Day-1 enrollees missing from the standalone roster, and children bypassing reception straight to friends; mitigating them requires staff-visible Currently Present headcounts, pre-class Day-1 registration, and overdue-stay alerts.

**Student Information Staff Need:** \[Informed Recommendation\] To manage live sessions, disambiguate common Bangladeshi student names, resolve exceptions, and compile monthly AB Reports, center staff need concise visibility into: Student Full Name, Canonical/IMS Student ID, Enrolled Program(s) (Math / English / Both), Active/Inactive/Transferred Status, Guardian Name & Contact Phone (for disambiguation and pickup inquiries), Scheduled Days/Slot (informational, non-blocking), Today's Arrival Time, Live Elapsed Stay Time, Departure Time, Calculated Stay Duration, and Correction Audit History (Original vs. Edited + Staff User + Reason).

**Automation vs. Staff Control Boundaries:**

<table>
<colgroup>
<col style="width: 33%" />
<col style="width: 26%" />
<col style="width: 39%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Workflow Function</strong></th>
<th><strong>Recommended Control Mode</strong></th>
<th><strong>Operational Justification</strong></th>
</tr>
<tr class="odd">
<th><strong>Arrival, Departure &amp; Stay Duration Logging</strong></th>
<th><strong>Automated</strong></th>
<th><p>Eliminates manual record-book writing during peak sessions (2:00–7:00 PM</p>
<p>).</p></th>
</tr>
<tr class="header">
<th><strong>Duplicate-Scan Debounce &amp; Same-Day Session Isolation</strong></th>
<th><strong>Automated</strong></th>
<th>Prevents accidental double-taps from closing a visit (0 min stay) and stops unclosed prior-day records from hijacking today's arrival scan.</th>
</tr>
<tr class="odd">
<th><strong>Unknown Code Rejection &amp; Logging</strong></th>
<th><strong>Automated Block + Passive Alert</strong></th>
<th>Meets BKL safety rule without freezing the queue behind a modal dialog.</th>
</tr>
<tr class="header">
<th><strong>Missed Arrival/Departure &amp; Time Corrections</strong></th>
<th><strong>Staff-Controlled (Role-Gated)</strong></th>
<th>Staff must supply real context ("Forgot scan" / "Left with parent"), with original timestamps preserved immutably in correction history.</th>
</tr>
<tr class="odd">
<th><strong>Off-Schedule / Make-up Visit Acceptance</strong></th>
<th><strong>Automated Acceptance (Flagged)</strong></th>
<th>Prevents rejecting legitimate rescheduled visits caused by Dhaka traffic, school exams, or Ramadan shifts.</th>
</tr>
<tr class="header">
<th><strong>Monthly AB-Report-Ready Summary Export</strong></th>
<th><strong>Automated Generation</strong></th>
<th>Cuts manual monthly IMS transcription labor immediately during standalone Phase 1.</th>
</tr>
</thead>
<tbody>
</tbody>
</table>

**Workflows Requiring Mandatory Field Validation:** \[Informed Recommendation\] Before finalizing product specs, Nimikh must physically validate (1) actual worksheet/folder barcode symbology and whether arrival and departure sheets share the same code, (2) dual-subject Math + English check-in/out behavior, (3) reception floor layouts and IPS power wiring at multi-floor centers, (4) real :00 peak arrival congestion, and (5) exact IMS AB Report data fields.

## **14. Assumptions and Evidence Limitations**

Because internal BKL procedures, IMS technical schemas, and physical worksheet layouts are unavailable in public documentation, Nimikh's current understanding relies on five temporary **Assumptions** that carry direct product risk if disproven:

<table>
<colgroup>
<col style="width: 36%" />
<col style="width: 33%" />
<col style="width: 29%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Assumption ([Assumption])</strong></th>
<th><strong>Basis in Available Evidence</strong></th>
<th><strong>Consequence for Product if Disproven</strong></th>
</tr>
<tr class="odd">
<th><strong>1. Worksheets (or folders) carry a student-unique scannable code consistent across arrival &amp; departure.</strong></th>
<th>Stated in client's expected 7-step flow (Project Context).</th>
<th>If sheets carry only generic level codes (e.g., Math C11), scanning worksheets cannot identify students; BKL must adopt student barcode labels or persistent ID cards.</th>
</tr>
<tr class="header">
<th><strong>2. Attendance is tracked per physical visit (even for Math + English dual enrollees).</strong></th>
<th><p>BKL promotes 10% Math+English bundles (brac-kumon.com.bd</p>
<p>) and repeats steps 1–5 per subject in one visit (how-kumon-works/</p>
<p>).</p></th>
<th>If IMS AB Reports require separate Math and English attendance counts, single-visit scanning must map enrollment or prompt/scan per subject.</th>
</tr>
<tr class="odd">
<th><strong>3. Centers run Windows PCs with USB ports and IPS/generator backup, though internet stability varies.</strong></th>
<th><p>Archived Kumon guidelines require generator/IPS backup (Center Design Guidelines</p>
<p>); centers are urban retail/residential suites (find-us/</p>
<p>).</p></th>
<th>If some centers lack dedicated reception PCs or run tablets/low-spec hardware, hardware procurement or tablet-kiosk options must be scoped.</th>
</tr>
<tr class="header">
<th><strong>4. Franchisee/Instructor holds admin correction authority, while Assistants handle routine scans/exceptions.</strong></th>
<th><p>BKL prohibits absentee owners and lets franchisees hire assistants (franchise-details/</p>
<p>).</p></th>
<th>If BKL restricts corrections strictly to the Lead Instructor, simple PIN-based role separation is mandatory even on a shared terminal.</th>
</tr>
<tr class="odd">
<th><strong>5. BKL centers currently operate 100% paper worksheets (no Kumon Connect tablets).</strong></th>
<th><p>All BKL pages highlight paper worksheets and Kumon bags (how-kumon-works/</p>
<p>; enrollnowat50mid/</p>
<p>).</p></th>
<th>If any center pilots Kumon Connect, tablet students would have no paper sheet to scan unless issued a digital/printed ID token.</th>
</tr>
</thead>
<tbody>
</tbody>
</table>

## **15. Prioritized Unknowns BKL Must Confirm**

The following unresolved operational and technical questions must be answered by BKL prior to locking the PRD and SDD:

<table>
<colgroup>
<col style="width: 13%" />
<col style="width: 20%" />
<col style="width: 20%" />
<col style="width: 24%" />
<col style="width: 20%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Priority</strong></th>
<th><strong>Question for BKL</strong></th>
<th><strong>Why It Matters</strong></th>
<th><strong>Decision Affected</strong></th>
<th><strong>Best BKL Contact</strong></th>
</tr>
<tr class="odd">
<th><strong>P0</strong></th>
<th>What exact barcode/QR code is printed on BKL worksheets? Does it encode a <strong>Student ID</strong> or only a <strong>Curriculum Level/Set ID</strong>?</th>
<th>Determines whether existing worksheets can uniquely identify students at all.</th>
<th>Core scanner identification logic; need for student labels/ID cards.</th>
<th>Head of Operations / Warehouse Team / Lead Instructor</th>
</tr>
<tr class="header">
<th><strong>P0</strong></th>
<th><p>Given that homework is submitted at arrival and new homework is issued at departure (how-kumon-works/</p>
<p>), does the student hold the <strong>same coded sheet/folder</strong> at both entry and exit?</p></th>
<th>Determines whether arrival and departure scan identical strings or different packets linked to one student.</th>
<th>Check-in/check-out matching logic and physical scanning workflow.</th>
<th>Experienced Center Instructor (e.g., Dhanmondi / Gulshan)</th>
</tr>
<tr class="odd">
<th><strong>P0</strong></th>
<th>What exact fields, rules, and aggregations appear in the <strong>monthly AB Report inside IMS</strong>?</th>
<th>Phase 1 outputs must align with what instructors manually enter into IMS every month.</th>
<th>Data model, visit-duration rules, Phase 1 export layout, Phase 2 API contract.</th>
<th>BKL IT / IMS Owner &amp; Operations Lead</th>
</tr>
<tr class="header">
<th><strong>P1</strong></th>
<th>For <strong>Math + English</strong> dual students, does IMS track one visit or separate subject attendance? Do they hold one code or two?</th>
<th>Prevents mid-session subject switches from triggering premature departure logs.</th>
<th>Multi-subject state logic and duplicate-scan cooldown rules.</th>
<th>BKL Operations &amp; Center Instructor</th>
</tr>
<tr class="odd">
<th><strong>P1</strong></th>
<th><p>Do all 35–47+ centers follow the <strong>Sat/Tue &amp; Sun/Wed (2:00–7:00 PM)</strong> schedule with Thu/Fri closed</p>
<p>, or do hours vary (cf. Uttara listing</p>
<p>)?</p></th>
<th>Controls expected-roster scheduling, non-operating day handling, and end-of-day rollover times.</th>
<th>Center calendar configuration and midnight/session cutoff rules.</th>
<th>BKL Franchise Operations Manager</th>
</tr>
<tr class="header">
<th><strong>P1</strong></th>
<th>What <strong>computers, OS versions, and internet reliability</strong> exist across Dhaka, Chattogram, and planned regional centers?</th>
<th>Determines whether Phase 1 must be offline-first local storage vs. cloud-hosted with offline resilience.</th>
<th>Hosting model, database engine, backup automation, scanner compatibility.</th>
<th>BKL IT Lead &amp; Sample Franchisees</th>
</tr>
<tr class="odd">
<th><strong>P1</strong></th>
<th>How are <strong>Student IDs</strong> formatted across BKL, and how are <strong>inter-center transfers</strong> managed in IMS?</th>
<th>Ensures Phase 1 standalone IDs map seamlessly onto IMS during Phase 2 integration.</th>
<th>Primary keys, transfer archive workflow, Phase 2 API readiness.</th>
<th>BKL IT / IMS Administrator</th>
</tr>
<tr class="header">
<th><strong>P2</strong></th>
<th>What is peak <strong>student headcount per 1-hour slot</strong> at small vs. flagship centers, and how many staff are on duty?</th>
<th>Quantifies queue pressure and determines whether one scanner terminal suffices per center.</th>
<th>Hardware count, kiosk ergonomics, reception UI density.</th>
<th>BKL Operations / 2–3 Franchisees</th>
</tr>
<tr class="odd">
<th><strong>P2</strong></th>
<th>Should <strong>Assistant Instructors</strong> have correction rights, and do centers need individual staff logins?</th>
<th>Ensures "Corrected by" audit history is legally and operationally meaningful.</th>
<th>Role-based access control (RBAC) and quick-switch authentication.</th>
<th>BKL Operations &amp; Compliance</th>
</tr>
<tr class="header">
<th><strong>P2</strong></th>
<th>How are <strong>homework-only parent drop-offs</strong> and <strong>Diagnostic Test (DT)</strong> walk-ins handled relative to attendance?</th>
<th>Prevents brief 2-minute errands or unregistered visitors from distorting study-duration records.</th>
<th>Minimum-stay thresholds and visit-type categorization.</th>
<th>Center Instructors</th>
</tr>
</thead>
<tbody>
</tbody>
</table>

## **16. Recommendations for Additional Field Research**

To replace remaining assumptions with direct empirical evidence, Nimikh should conduct a focused three-part field validation sprint over 3–5 days before writing the PRD or SDD:

1.  **Live Peak-Hour Observation at 3 Contrasting Centers (2:45–6:15 PM):** Observe one high-volume flagship center (such as Dhanmondi or Uttara), one mid-sized neighborhood center (such as Mirpur or Banasree), and—if accessible—one newer or Chattogram center during a Saturday and a Tuesday/Wednesday afternoon. Trace 20+ students from elevator/stair entry through worksheet collection, study, grading, and parent pickup, timing :00 transition congestion, noting how 4–6-year-olds handle bags, and inspecting reception desk power/IPS outlets.

2.  **Physical Worksheet, Record Book, and IMS Artifact Inspection:** Photograph (with BKL consent) actual Math and English classwork/homework sheets, student pouches, the current paper **attendance record book**, and a redacted **IMS AB Report** screen. Test sample worksheets under a real 2D barcode/QR scanner to verify print contrast, symbology, and read speed.

3.  **Structured Stakeholder Interviews:** Conduct 30-minute interviews with two Franchisee/Instructors and two Assistant Instructors (quantifying current monthly AB Report workload and missed-scan patterns), BKL Operations Management (confirming network rollout and transfer rules), and BKL's IT/IMS maintainer (auditing center PC specs, backup expectations, and Phase 2 API standards).

## **17. Sources and Bibliography**

1.  **BRAC Kumon Limited — Official Homepage** (https://brac-kumon.com.bd/

2.  ) — Programs, bundle/GP Star promotions, age-band positioning, and 62-country global reach.

3.  **BRAC Kumon Limited — Center Directory & Center Pages** (https://brac-kumon.com.bd/find-us/

4.  ; https://brac-kumon.com.bd/center/ecb-chattar/

5.  ; https://brac-kumon.com.bd/center/dhanmondi/

6.  ; https://brac-kumon.com.bd/center/uttara-sector-3/

7.  ) — 47 listed center addresses across Dhaka, Savar, and Chattogram, and KIE–BRAC partnership attribution.

8.  **BRAC Kumon Limited — How Kumon Works** (https://brac-kumon.com.bd/how-kumon-works/

9.  ) — 7-step daily center routine, 30-minute initial subject duration, 100-marks correction cycle, Instructor roles, and Diagnostic Test onboarding.

10. **BRAC Kumon Limited — Math & English Programs** (https://brac-kumon.com.bd/math-program/

11. ; https://brac-kumon.com.bd/english-program/

12. ) — Twice-weekly attendance, four-day home practice, and subject scope.

13. **BRAC Kumon Limited — Enrolment Booklet (2024)** (https://brac-kumon.com.bd/wp-content/uploads/2024/03/Enrolment-Bookolet-BRAC-Kumon-Ltd.pdf

14. ) — Sat/Tue and Sun/Wed class days, 2:00–7:00 PM hourly bands, Monday DTs, 10:00 AM–6:00 PM office hours, Thu/Fri closures, and 17-school/510-student BRAC Primary pilot.

15. **BRAC Kumon Limited — Franchise & Referral Portals** (https://brac-kumon.com.bd/franchise-details/

16. ; https://brac-kumon.com.bd/brac-kumon-franchise-referral/

17. ; https://brac-kumon.com.bd/franchise-orientation/

18. ) — Franchise requirements, BDT 25–35 lakh capital ranges, 10-day NIT, non-absentee owner mandate, and expansion locations.

19. **BRAC Kumon Limited — Campaigns, Books & Contact** (https://brac-kumon.com.bd/enrollnowat50mid/

20. ; https://brac-kumon.com.bd/books/

21. ; https://brac-kumon.com.bd/contact-us/

22. ) — June–July 2026 enrollment offer (ages 4–14, Kumon bag), retail workbooks, and Mohakhali head office.

23. **BRAC Corporate Pages** (https://www.brac.net/solutions/investments/brac-kumon-ltd/

24. ; https://www.brac.net/get-involved/contact-us/

25. ) — BKL investment profile, 29-center / \>7,000-learner snapshot, ASHR 2025, Ekmattra Society partnership, and BRAC IT sister-entity context.

26. **Kumon Group Sustainability / Corporate Report** (https://www.kumongroup.com/eng/about/sdgs/index.html

27. ) — 2019 license agreement between KIE and BRAC/BKL.

28. **Dhaka Tribune (April 25, 2026)** (https://www.dhakatribune.com/business/408606/brac-kumon-ashr-2026-celebrates-3-413-students-for

29. ) — ASHR 2026 report confirming 35 centers, nearly 10,000 students, 3,413 honorees, and BKL leadership.

30. **The Daily Star (May 2022) & Prothom Alo (July 2023)** (https://www.thedailystar.net/business/organisation-news/press-releases/news/brac-kumon-franchise-orientation-held-3030846

31. ; https://en.prothomalo.com/corporate/local/rmqsjvz04m

32. ; https://en.prothomalo.com/corporate/local/g4tbve52sm

33. ) — 2017 Dhanmondi launch and 2023 Dhaka expansion milestones.

34. **Global & Regional Kumon Sources** (https://www.kumon.com/kumon-connect

35. ; https://www.kumon.com/reading-program

36. ; https://kumon.sg/wp-content/uploads/2021/08/Table-of-Learning-ENGLISH.pdf

37. ; https://www.kumonbaulkhamhills.com/wp-content/uploads/2017/08/7A-english.pdf

38. ) — Kumon Connect, Reading Placement Test, Singapore English levels 7A–2A / ZI–ZII, and Level 7A supervision guidance.

39. **Archived / Secondary Kumon Manuals & Job Postings (Scribd)** (https://www.scribd.com/document/703462727/Kumon-Center-Design-Guidelines-8187

40. ; https://www.scribd.com/document/818242308/Grading-and-Instruction-in-the-Kumon-Reading-Program

41. ; https://www.scribd.com/document/861219639/Kumon-Connect-Checklist

42. ; https://fr.scribd.com/document/980001250/Officer-Warehouse-BRAC-Kumon-Limited

43. ) — Center layout/IPS/elevator guidelines, Reading grading standards, Kumon Connect checklist, and BKL warehouse hiring.

44. **Third-Party Context & Industry References** (https://lectoria.net/kumon-learning-center-complete-guide/

45. ; https://www.dimensions.com/element/classroom-layout-clearances

46. ; https://mavinstudiobd.com/project/uttara-housebuilding-center-brac-kumon/

47. ; https://www.dainikshiksha.com/bn/news/view-the-draft-list-of-school-holidays-for-the-2027-academic-year-389959

48. ) — Third-party Kumon overview, general classroom desk clearances, Uttara center interior portfolio, and Bangladesh school holiday calendar reference.

## **18. Confidence Assessment**

<table>
<colgroup>
<col style="width: 32%" />
<col style="width: 19%" />
<col style="width: 48%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Research Domain</strong></th>
<th><strong>Confidence</strong></th>
<th><strong>Basis &amp; Evidence Caveats</strong></th>
</tr>
<tr class="odd">
<th><strong>Kumon Pedagogy &amp; Daily 7-Step Student Loop</strong></th>
<th><strong>High</strong></th>
<th><p>Directly verified from BKL's official how-kumon-works/ and Math/English pages</p>
<p>, corroborated by regional/global Kumon documents</p>
<p>.</p></th>
</tr>
<tr class="header">
<th><strong>BKL Corporate Structure, Scale, Locations &amp; Franchise Model</strong></th>
<th><strong>High</strong></th>
<th><p>Verified across brac-kumon.com.bd, brac.net, kumongroup.com, and April 2026 <em>Dhaka Tribune</em> reporting</p>
<p>.</p></th>
</tr>
<tr class="odd">
<th><strong>BKL Operating Days &amp; Hourly Windows</strong></th>
<th><strong>Medium-High</strong></th>
<th><p>Documented in BKL's 2024 Enrolment Booklet</p>
<p>; minor variance with a 2023 third-party interior firm listing</p>
<p>requires center-level check.</p></th>
</tr>
<tr class="header">
<th><strong>Worksheet Barcode/QR Structure &amp; Arrival/Exit Packet Consistency</strong></th>
<th><strong>Low</strong></th>
<th><strong>Not found</strong> in public sources; constitutes the primary technical and workflow risk awaiting physical inspection.</th>
</tr>
<tr class="odd">
<th><strong>Center Staffing Ratios, PC/Network Specs &amp; IMS AB Report Fields</strong></th>
<th><strong>Low</strong></th>
<th><p>Only Franchisee and Assistant roles are publicly verified</p>
<p>; internal IT environments and IMS schemas are unverified.</p></th>
</tr>
</thead>
<tbody>
</tbody>
</table>

## **19. Final Section: Decisions and Open Questions for the PRD and SDD**

This handoff summarizes the validated foundation and unresolved decisions Nimikh's CEO, Product Manager, UX Designer, and engineering team must address before drafting the PRD and SDD.

**Confirmed Operational Facts:**

- BKL operates 35–47+ centers across Dhaka, Savar, and Chattogram (expanding to Cumilla, Mymensingh, Noakhali, and Rajshahi) serving nearly 10,000 students in Math and English (https://www.dhakatribune.com/business/408606/brac-kumon-ashr-2026-celebrates-3-413-students-for

- ; https://brac-kumon.com.bd/find-us/

- ; https://brac-kumon.com.bd/franchise-details/

- ).

- Students (target ages 4–14+) study individually at centers twice weekly (~30 minutes per subject initially), structured on Sat/Tue and Sun/Wed between 2:00 PM and 7:00 PM, with Mondays for Diagnostic Tests/consultations and Thursdays/Fridays closed (https://brac-kumon.com.bd/wp-content/uploads/2024/03/Enrolment-Bookolet-BRAC-Kumon-Ltd.pdf

- ; https://brac-kumon.com.bd/how-kumon-works/

- ).

- Franchisees operate full-time on site (no absentee owners) with hired assistants; many centers sit on upper building floors relying on generator/IPS backup (https://brac-kumon.com.bd/franchise-details/

- ; https://brac-kumon.com.bd/find-us/

- ; https://www.scribd.com/document/703462727/Kumon-Center-Design-Guidelines-8187

- ).

**Proposed Operational Assumptions (Temporary PRD Framing Only):**

- Students scan at a child-height counter near reception using a fixed, hands-free 2D presentation scanner.

- Attendance tracks physical center visits (1 Arrival + 1 Departure per visit), including for Math + English dual enrollees, pending BKL confirmation.

- Centers experience IPS power transitions and uneven broadband reliability, requiring local persistence that survives unexpected computer restarts.

**Student Journey, Center Workflow & Multi-Center Requirements:**

- Sub-second, triggerless scanning with non-blocking audio/visual feedback (Last 3–5 Scanned confirmation feed) to prevent :00 hourly queues.

- Same-day session scoping (isolating prior-day unclosed records), configurable duplicate-scan cooldown (2–5 min), and safe handling when an un-checked-in student scans at departure.

- Authorized manual corrections preserving original timestamps in immutable audit history, plus disambiguated student lookup (Name + ID + Guardian Phone).

- Support for off-schedule make-up visits (Active students never blocked by slot schedules), soft archiving (Transferred/Inactive) retaining past AB Report data, and AB-Report-compatible monthly exports in standalone Phase 1.

**Staff Responsibilities & Architectural Decisions Requiring Resolution:**

- Confirm whether Assistant Instructors or only Lead Instructors hold correction privileges, and whether centers require individual staff accounts/PINs.

- Decide **local offline-first desktop/local-server vs. cloud-hosted web app** after auditing PC OS versions and internet reliability across Dhaka, Chattogram, and regional expansion cities.

- Decide **code-to-student resolution logic** (direct Student ID in worksheet barcode vs. student-specific sticker/folder card) and **single-PC vs. dual-display kiosk setup**.

**Questions That Must Be Resolved Before Writing the PRD and SDD:**

1.  *What exact code is printed on BKL worksheets, does it uniquely identify each student, and does the student hold that same code at both arrival and departure?*

2.  *What exact fields, subject splits, and monthly aggregation rules define the IMS AB Report?*

3.  *Do dual-subject (Math + English) students record one center visit or two separate subject attendance logs?*

4.  *Who is authorized to perform manual attendance corrections, and how are transfers and Student IDs managed across centers?*

5.  *What computing hardware, OS versions, and internet reliability exist across BKL's centers, and what backup ownership model does BKL prefer?*

**Mandatory Field Observations Before Finalizing Product Definition:**

1.  Observe 3 contrasting BKL centers live during peak afternoon hours (2:45–6:15 PM on a Saturday and a Tuesday/Wednesday).

2.  Test actual BKL worksheets/folders under a 2D optical scanner to confirm code content and read reliability.

3.  Walk through a live paper attendance record book and an IMS AB Report entry session with a BKL Instructor and BKL IT lead.
