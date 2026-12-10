# YouTube Resources: Excel, SQL & Power BI for a Business Analyst Roadmap (W5–W7)

**Research date:** 2026-12-10
**Scope correction applied:** Vinutha is not salary-capped (the ₹4–6 LPA figure was from an unrelated infographic, not a real constraint). This file therefore does not artificially cap depth — it marks what is realistic inside a 12-week sprint vs. what is a worthwhile "go further later" extension, for someone who is "non-coding but in tech" and targeting Business Analyst roles, not SWE/DE roles.

**Methodology note on transcripts (updated 2026-12-10, verification pass):** A working transcript-fetch tool is now available (`youtube_transcript_api` wrapped in a local script). Real transcripts were pulled and read (sampled + grepped for specific function/keyword coverage, not read start-to-finish) for **11 videos**: the three W5/W6/W7 "start here" picks, plus Luke Barousse's Excel and Power BI full courses, Alex The Analyst's advanced SQL course, Kevin Stratvert's pivot-table video, Chandoo's dashboard tutorial, Chandoo's VBA crash-course video, and both short Leila Gharani (XelPlus) explainer videos. Every claim below sourced this way is tagged **[TRANSCRIPT-VERIFIED]**, with real in-video timestamps. Claims not backed by a transcript (because the video wasn't in the verification batch, or its transcript could not be fetched) are tagged **[unverified — description only]**, and the specific reason is given where fetching failed. Nothing is invented: if a transcript does not support a claim, the claim was removed, not guessed at. See the new **Part 3 — Transcript-Verified Content Breakdowns** and **Part 4 — Roadmap Topics NOT Covered** sections below for the real findings, including several corrections to the original inference-based write-up.

---

## Part 1 — Per-Channel Profiles

### Alex The Analyst (Alex Freberg)
- **URL:** youtube.com/@AlexTheAnalyst
- **Who:** Alex Freberg, former data analyst, now full-time educator/YouTuber running a paid cohort business (Analyst Builder) alongside the free channel.
- **Best at:** Career-shaped, beginner-friendly, single-sitting "full course" videos that take someone from zero to functional in one tool, plus a well-known end-to-end SQL+Excel+Tableau/Power BI **Data Analyst Bootcamp** playlist (~83 videos / ~23.5 hrs) that mirrors exactly the Excel → SQL → BI tool sequence this roadmap uses.
- **Weaknesses for her goal:** Projects lean toward "Data Analyst" portfolio framing (git, Tableau, some Python) rather than BA-specific framing (stakeholder requirements, process mapping, business case docs). She'll need to mentally translate "Data Analyst project" language into BA deliverables.
- **Practice resources:** GitHub repos (github.com/AlexTheAnalyst) with project datasets used in his SQL and Excel tutorials; free course sign-ups at alextheanalyst.com unlock additional files for some series.

### ExcelIsFun (Mike Girvin)
- **URL:** youtube.com/@excelisfun
- **Who:** Mike Girvin, former Excel MVP (2013–2016), business-stats instructor at Highline College. ~1.3–1.4M subscribers, ~2,800 videos — the largest and most encyclopaedic Excel channel on YouTube.
- **Best at:** Formula mechanics taught with total rigor — lookup functions (VLOOKUP/XLOOKUP/INDEX-MATCH), array formulas, PivotTables, and a huge amount of free downloadable `.xlsx` practice workbooks hosted at people.highline.edu/mgirvin/ExcelIsFun.htm (every video has a matching file).
- **Weaknesses for her goal — judgement call requested, given here:** This channel is **not a good fit as a primary 12-week-sprint resource.** Girvin's style is long-form, classroom-lecture pacing aimed at people who want to become Excel power users/trainers, not someone who needs "working practical fluency" fast. Individual topic videos run 15–45+ min each with a lot of edge-case coverage (array constants, legacy CSE formulas, multiple alternate formula approaches to the same problem) that a BA candidate doesn't need. **Verdict: use ExcelIsFun only as a reference/lookup tool** — e.g., "search ExcelIsFun + VLOOKUP" when one specific function needs a second explanation — not as the channel she works through top-to-bottom. Alex The Analyst or Kevin Stratvert's shorter, applied videos should carry W5 instead.

### Guy in a Cube (Adam Saxton & Patrick LeBlanc)
- **URL:** youtube.com/@GuyInACube
- **Who:** Two Microsoft employees (Adam Saxton, Patrick LeBlanc) who work on/around the Power BI product itself. ~510–515K subscribers.
- **Best at:** Authoritative, product-team-level Power BI content — feature explainers, "Getting Started with Power BI" beginner playlist (connect to data → first report → visuals → share), a full "Power BI Full Course – Learn Power BI in 4 Hours", and sharp, short report-design videos like "5 Tips for AWESOME Power BI Report Design." Because they work on the product, their guidance on what's "best practice" vs. just "possible" is trustworthy.
- **Weaknesses for her goal:** Content is organized as a firehose of short topical videos more than a single structured beginner path (outside the one "Full Course" video and the "Getting Started" playlist) — she'll need to use the playlist/full-course entries specifically rather than browsing recent uploads, which skew toward advanced/Fabric content lately.
- **Practice resources:** No dedicated downloadable datasets found; content is demo-driven rather than exercise-driven.

### Luke Barousse
- **URL:** youtube.com/@LukeBarousse
- **Who:** Independent data-analytics educator, ~680K subscribers, ~36M total views, ~172 videos. Builds full "X for Data Analytics" course videos (Excel, SQL, Power BI, Python) each paired with a public GitHub repo of practice files.
- **Judgement call requested, given here:** Luke Barousse's *Excel for Data Analytics* and *Power BI for Data Analytics* full courses are genuinely excellent fits for this roadmap — structured, beginner-to-working-level, each with a real downloadable practice-file set and two capstone projects (a dashboard + an analysis). These should sit in W5 and W7 as strong alternates/companions to Alex The Analyst's shorter videos.
  His **SQL** content, however, leans toward the data-analyst/data-engineer end: alongside the beginner "SQL for Data Analytics" course he also publishes "Intermediate SQL for Data Analytics" and a full "SQL for Data Engineering" course (14 hrs) covering ETL-pipeline-style SQL. For W6, only his beginner SQL course is appropriate; the Data Engineering course is explicitly **not** for her track and should be skipped.
  Overall **verdict: keep Luke Barousse in the roadmap, but only his beginner-course videos** (Excel full course, Power BI full course, beginner SQL course) — skip anything in his catalog branded "Data Engineering" or Python-pipeline-heavy, since that is a different career track from Business Analyst.
- **Practice resources:** Free GitHub repos for every course (e.g. github.com/lukebarousse/Excel_Data_Analytics_Course, .../PowerBI_Data_Analytics_Course, .../SQL_Project_Data_Job_Analysis) — genuinely usable, well-documented practice datasets. Some supporter-only extras (certificates, extra practice problems) are paid, but the core videos + GitHub files are free.

### Chandoo (Chandoo.org — Purna "Chandoo")
- **URL:** youtube.com/@chandoo_
- **Who:** Long-running Excel-dashboard specialist and trainer (chandoo.org).
- **Best at:** Exactly the thing W5's back half needs — real-world **dashboard building**, advanced PivotTable reporting tricks, and practical VBA/macro automation for business reporting (not software-engineering VBA). His "FREE Excel Course" and "How to make Excel Dashboards" playlists are structured and businesslike rather than academic.
- **Weaknesses for her goal:** Less SQL/Power BI depth than Alex/Luke/Guy in a Cube — best used specifically for Excel dashboards + VBA, not as a full-course spine for any of the three weeks.
- **Practice resources:** Sample files linked from individual chandoo.org blog posts that accompany most videos (confirmed for the dashboard and pivot-table tutorials).

### Tech With Tim
- **URL:** youtube.com/@TechWithTim
- **Who:** Tim (last name not publicized), ~1.8M subscribers, 1,600+ videos. Core content: Python fundamentals, software projects, AI-agent/LangChain tutorials, general programming/CS topics.
- **Judgement call requested, given here — clear verdict: exclude from this roadmap.** This is a software-engineering/Python channel, full stop. It has no meaningful Excel, SQL-for-business, or Power BI content; its SQL-adjacent material (if any) would be database-backend-for-an-app flavored, not BA-query flavored. For a non-coding BA candidate with 12 weeks, this channel would burn time on skills (general Python programming, building apps, AI agent frameworks) that don't map to any W5–W7 topic and aren't needed for the BA role she's targeting. **Recommendation: skip entirely.** It was likely suggested because it's a well-known "learn tech" channel, not because its content fits this brief.

### freeCodeCamp
- **URL:** youtube.com/@freecodecamp
- **Best fit:** Their **"SQL Tutorial – Full Database Course for Beginners"** (taught by Mike Dane), ~4h21m, confirmed at youtube.com/watch?v=HXV3zeQKqGY, 20M+ views — covers databases, tables/keys, SELECT/WHERE basics, constraints, UPDATE/DELETE, building a company database, functions, wildcards, UNIONs, JOINs, nested queries (subqueries), triggers, and ER diagrams. This is a very strong, free, complete W6 spine — arguably the single best beginner SQL video on YouTube by view count and curriculum completeness.
- **Caveat:** Uses MySQL via command line / a generic SQL client rather than a BA-flavored tool, and the install/setup segment at the start is skippable for her if she already has a SQL sandbox (e.g. the one her roadmap's course provides). Triggers/ER-diagram-design content at the end is useful context but not core to a BA's day-to-day query-writing.
- Their Power BI coverage is thinner and mostly folded into the broader "Data Analyst Bootcamp for Beginners" (19h24m) rather than a standalone Power BI course — not recommended as her primary Power BI resource; Luke Barousse's and Alex The Analyst's Power BI full courses are better standalone fits.

### Kevin Stratvert
- **URL:** youtube.com/@KevinStratvert
- **Best at:** Very clean, short, step-by-step Microsoft-product tutorials (ex-Microsoft PM). His pivot table tutorials ("How to Create Pivot Table in Excel", "Top 14 Excel Pivot Table Tips & Tricks") are excellent **single-topic** refreshers — clear chaptered timestamps (data prep → table conversion → inserting a pivot → rows/values → formatting → sorting/filtering → pivot charts → slicers/timelines).
- **Fit:** Good supplementary/single-topic videos for W5's PivotTable section, not a full-course spine.

### Leila Gharani (XelPlus)
- **URL:** youtube.com/@LeilaGharani
- **Who:** 9x Microsoft MVP, ~3M subscribers, specializes in Excel, Power Query, Power BI, and now Python-in-Excel.
- **Fit:** Strong — her explanatory style ("why does everything get taught more complicated than it needs to be") is well-suited to a non-coding learner. Good candidate for Power Query and Power BI fundamentals videos (e.g. "Power BI Explained: What It Is and Why Companies Use It", "How Power Query Will Change the Way You Use Excel") as W7 supplements. Most of her content is free; XelPlus.com hosts paid deeper courses.

### Amit Chandak
- **URL:** youtube.com/@AmitChandak
- **Who:** Power BI/Fabric/SQL specialist, 600+ videos, strong in the Power BI community (frequent top answerer on Microsoft Fabric Community forums).
- **Fit:** Has a full ~11-hour beginner Power BI course covering Power Query, DAX, and the wider Power Platform. Useful as an alternate/backup full-course option for W7 if Luke Barousse's or Alex's course doesn't click with her, but less polished/produced than Guy in a Cube or Leila Gharani — treat as a second opinion, not first choice.

---

## Part 2 — By Roadmap Week

| Week | Topic | Best video/playlist | URL | Duration | Why | Verification |
|---|---|---|---|---|---|---|
| W5 | **Start here — Excel full course** | Alex The Analyst – "Learn Excel in Under 3 Hours \| Pivot Tables, Lookups, Data Cleaning + Full Project" | https://www.youtube.com/watch?v=zXnQNytHCPM | ~2h38m | **Survives, with caveats.** Real content: conditional formatting → text/date functions (LEN, LEFT/RIGHT, TEXT, TRIM, CONCATENATE, UPPER/PROPER) → IF/nested IF → SUMIF/SUMIFS/COUNTIF/COUNTIFS → VLOOKUP → XLOOKUP (deep dive) → data cleaning (remove duplicates, filters) → full pivot-table dashboard with slicers. Does **not** cover basic navigation/shortcuts, sort/filter as a standalone topic, INDEX/MATCH, data validation, or what-if analysis — see Part 4 gap list. Still the right single-sitting spine; pair with the gap-fillers below. | **[TRANSCRIPT-VERIFIED]** |
| W5 | Excel full course (alternate, deeper — now the recommended gap-filler) | Luke Barousse – "Excel for Data Analytics - Full Course for Beginners" | https://www.youtube.com/watch?v=pCJ15nGFgVg | ~11h (659 min) | Confirmed to cover literally everything Alex's video misses: shortcuts (has a companion shortcuts cheat-sheet file), INDEX/MATCH, VLOOKUP, XLOOKUP, data validation (~1:00:00 mark, dropdown-list demo), and full What-If Analysis (Goal Seek, Scenario Manager, Data Table, Solver, ~1:13:00 mark) on top of pivot tables, Power Query, Power Pivot/DAX, and two capstone projects. Longer than a sprint allows end-to-end, but the single best source to pull the missing W5 topics from rather than hunting multiple channels. | **[TRANSCRIPT-VERIFIED]** |
| W5 | PivotTables (focused refresher) | Kevin Stratvert – "How to Create Pivot Table in Excel" | https://www.youtube.com/watch?v=PdJzy956wo4 | ~9 min, chaptered | Confirmed real teaching order: data prep → convert to table → insert pivot → rows/values → number formatting → sort → filter (incl. report filter) → pivot chart (Alt+F1) → slicer → timeline. Matches the billing exactly, nothing missing from this specific claim. | **[TRANSCRIPT-VERIFIED]** |
| W5 | VLOOKUP/XLOOKUP/INDEX-MATCH (lookup-function deep dive) | ExcelIsFun – Excel Lookup series (e.g. "Excel Lookup Series #11: INDEX & MATCH — Two Way Lookup") | https://www.youtube.com/watch?v=Ue1FzZ0s9TI | varies (15–30 min typical) | Not in this verification batch (out of scope given time budget). Use **only if** the lookup-function section of the main course isn't enough. Not a full-course recommendation (see channel profile). | [unverified — description only] |
| W5 | Dashboard build (capstone) | Chandoo – "Excel Dashboard like you have never seen before (full tutorial + sample files)" | https://www.youtube.com/watch?v=bG1Qha-Ii7A | ~42 min | Confirmed real and matches "interactive dashboard" billing, but it is **more advanced than a beginner dashboard**: it builds on Power Pivot, DAX measures, and a pre-built data model (not plain PivotTables), plus conditional formatting, sparklines, data validation, and slicers for interactivity. Good gap-filler for data validation + slicers, but assumes Power Pivot/DAX exposure first — sequence it after the Power Query/Power Pivot chapters of Luke Barousse's course, not as a direct follow-on to Alex's basic pivot tables. | **[TRANSCRIPT-VERIFIED]** |
| W5 | VBA/macros (light intro, per her Udemy course) | Chandoo – "Our First VBA Application in Excel - VBA Crash Course" | https://www.youtube.com/watch?v=GzUzEDW6sY0 | ~6–7 min | **Correction to original billing:** this is NOT a standalone intro. The creator opens with "during the last 3 days we have been learning about variables... loops... conditions... objects... simple macros" — this video is the capstone/application-build of a multi-part Chandoo VBA series, assuming those earlier lessons already happened. If assigning it, assign (or at least link) the earlier lessons in the same playlist first, or reset expectations that this alone will not teach VBA from zero. | **[TRANSCRIPT-VERIFIED]** |
| W6 | **Start here — SQL full course** | freeCodeCamp (Mike Dane) – "SQL Tutorial - Full Database Course for Beginners" | https://www.youtube.com/watch?v=HXV3zeQKqGY | ~4h21m | **Survives, with one real gap.** Confirmed real content and order: database/key basics (primary/foreign/surrogate/composite keys) → CREATE TABLE → SELECT/WHERE → wildcards/LIKE (~location ~2:00:00 mark region) → UNION → aggregate functions COUNT/AVG/SUM (~2:37:00) → GROUP BY/aggregation (~2:39:00) → INNER/LEFT/RIGHT/FULL JOIN (~2:51:00+ region) → nested queries/subqueries → triggers → ends with full ER-diagram-to-schema design walkthrough (~4:18–4:19). **Does NOT cover HAVING or CASE statements at all** — confirmed absent by direct grep of the full transcript. | **[TRANSCRIPT-VERIFIED]** |
| W6 | SQL full course (alternate, BA-flavored — now the recommended gap-filler for HAVING/CASE) | Alex The Analyst – "Learn SQL Beginner to Advanced in Under 4 Hours" | https://www.youtube.com/watch?v=OT1RErkfLNQ | ~4h5m | Confirmed to explicitly teach **HAVING** (with a direct HAVING-vs-WHERE explanation) and **CASE statements** — both of the gaps freeCodeCamp's video leaves open — plus SELECT/WHERE, LIKE wildcards, ORDER BY, INNER/LEFT/RIGHT JOIN, UNION, then window functions/CTEs/stored procedures/subqueries and two closing projects (data-cleaning + EDA). Treat the window-functions/CTE/stored-procedure tail as the "go further" stretch; the HAVING and CASE sections specifically should be assigned to close the W6 gap. | **[TRANSCRIPT-VERIFIED]** |
| W6 | SQL full course (alternate, beginner, by Luke Barousse) | Luke Barousse – "SQL for Data Analytics - Learn SQL in 4 Hours" | https://www.youtube.com/watch?v=7mz73uXD9DA | ~4h | Not in this verification batch. Description-based claim only: analyst-framed SQL with CTEs/subqueries/dates, free GitHub practice repo. | [unverified — description only] |
| W6 | **Skip for her track** | Luke Barousse – "SQL for Data Engineering - Full Course for Beginners" | https://www.youtube.com/watch?v=UjhFbq4uU2Y | ~14h | ETL-pipeline/data-engineering framed SQL — wrong track for a Business Analyst; listed here only to flag it should NOT be assigned. Not fetched (out of scope — being actively excluded, not recommended). | [unverified — description only] |
| W7 | **Start here — Power BI full course** | Alex The Analyst – "Learn Power BI in Under 3 Hours \| Formatting, Visualizations, Dashboards + Full Project" | https://www.youtube.com/watch?v=I0vQ_VLZTWg | ~2h5m | **Survives, but with a real and important gap.** Confirmed content: desktop download/UI tour → Power Query editor intro → auto-detected table relationships (edit relationship page, cardinality, active vs. inactive relationships) → DAX measures (count, sum, calculated columns) → conditional formatting (data bars, background color, icons) → drill-down → a styled survey-data dashboard project. **Zero mentions of slicers anywhere in the transcript** (confirmed by direct grep — not one hit), and no dedicated KPI-visual or filter-pane section either; interactivity in this video is delivered via drill-down and conditional formatting only, not slicers/filters. The video's narrator also says explicitly at the end "we didn't do much data cleaning at all." This directly contradicts the roadmap's explicit "slicers" and "filters" line items — see Part 4. | **[TRANSCRIPT-VERIFIED]** |
| W7 | Power BI full course (alternate, deeper/PL-300-aligned — now the recommended gap-filler for slicers) | Luke Barousse – "Power BI for Data Analytics - Full Course for Beginners" | https://www.youtube.com/watch?v=FwjaHCVNBWA | ~8h25m | Confirmed to explicitly teach **slicers and buttons** as interactive-dashboard tools (stated directly in the intro), plus Power Query/ETL, DAX/data modeling, and two portfolio projects. This is the one to point her to specifically for the slicer gap left by the "start here" video. | **[TRANSCRIPT-VERIFIED]** |
| W7 | Power BI fundamentals (why/what, motivation) | Leila Gharani (XelPlus) – "Why Is Everyone Switching to Power BI?" | https://www.youtube.com/watch?v=7ZMQZ0UUuTs | ~8 min | Confirmed real but **is a sales-funnel video, not a tutorial**: it's a "why Power BI" pitch (Gartner Magic Quadrant, business problems solved) that ends with a multi-paragraph pitch for XelPlus's paid "Fast Track to Power BI" course. Fine as 8-minute motivational framing before the real tutorials, but it teaches no actual skill — don't bill it as instructional content. | **[TRANSCRIPT-VERIFIED]** |
| W7 | Power Query specifically | Leila Gharani (XelPlus) – "Power Query Will Change the Way You Use Excel" | https://www.youtube.com/watch?v=6lBqYInBldk | ~9 min | Confirmed real; same pattern as above — a well-made **before/after demo** (a messy VLOOKUP+MID+TRIM approach vs. the Power Query approach to the same report) that effectively sells the *value* of Power Query, but it is narrated over fast B-roll with no pause-and-follow-along steps, and it closes with a pitch for her paid Power Query course. Good motivation, not a how-to. | **[TRANSCRIPT-VERIFIED]** |
| W7 | Dashboard design best practices | Guy in a Cube – "5 DESIGN TRICKS that Make EVERY Power BI Report Look GREAT!" | https://www.youtube.com/watch?v=v6fP8gyCLLc | short | **Resolved, with a correction.** The exact title "5 Tips for AWESOME Power BI Report Design" could not be confirmed to exist via web search. What *is* confirmed via independent web search to exist on the Guy in a Cube channel, matching the same intent (5 quick report-design tips from the product team: rounded corners, borders/shadows, canvas background, spacing, themes), is this video, titled "5 DESIGN TRICKS that Make EVERY Power BI Report Look GREAT!" Its transcript could not be fetched in this pass (`IpBlocked` error from the transcript API — a rate-limit/IP issue, not disabled captions) so its content is **not** transcript-verified; the summary above is from secondary sources (a transcript-highlight site + search snippets), not a direct read. Treat this as the best currently-identified real substitute for the old unverified placeholder, not a word-for-word match. | [unverified — description only; transcript fetch failed: IpBlocked] |
| W7 | Getting Started (official product-team playlist) | Guy in a Cube – "Get Started with Power BI" playlist | https://www.youtube.com/playlist?list=PLv2BtOtLblH13vCbf99BptWWk-EWx7QQG | multi-video playlist | **Resolved.** Confirmed via web search to be a real, named "Get Started with Power BI" playlist returned directly in search results (title matches exactly). Not independently re-verified by opening every video in it, but the playlist URL itself is a direct hit, not a guess. | [unverified — description only, but URL directly confirmed via search, not guessed] |

---

## Skip these (honest list)

1. **Tech With Tim — skip entirely.** Pure Python/software-engineering/AI-agent channel. Zero Excel/SQL-for-business/Power BI content fit for this roadmap. Including it would cost her real sprint time on skills (general-purpose programming) that don't serve a non-coding BA path. This was likely included in the assignment list by channel-fame, not content fit.
2. **Luke Barousse's "SQL for Data Engineering" and "Intermediate SQL for Data Analytics" (the window-functions/CTE-heavy, pipeline-flavored material) — skip for the 12-week core,** optionally revisit only if she later decides to push toward a more technical/senior analytics role. His beginner Excel, beginner SQL, and Power BI full courses remain strongly recommended.
3. **ExcelIsFun as a top-to-bottom course — skip as primary W5 spine.** Too long-form/encyclopaedic for a sprint (individual lookup-function videos alone run 15–45 min with multiple alternate formula approaches she doesn't need). Keep it bookmarked as a reference channel for one-off "explain this function again, in more depth" lookups only.
4. **freeCodeCamp's Power BI coverage** — thin and buried inside a generic 19-hour "Data Analyst Bootcamp," not a standalone structured Power BI course. Don't use it as the Power BI spine; Alex The Analyst's or Luke Barousse's dedicated Power BI courses are better.
5. **Any "Data Analyst Bootcamp" mega-playlist (83+ videos, 20+ hours) as a literal must-watch-all-of-it assignment** — these are good *source libraries* to pull individual relevant videos from, but assigning the entire bootcamp as W5–W7 homework would blow the 12-week budget. Treat them as a reference catalog, not a single checklist item.

---

## Part 3 — Transcript-Verified Content Breakdowns

Real timestamps below are taken directly from fetched transcripts (timestamps auto-generated at ~60s intervals during fetch, so they mark the block a topic starts in, not a frame-exact cue). All three "start here" picks are confirmed as genuinely matching their billed shape, with the specific gaps noted inline and rolled up in Part 4.

### W5 start-here — Alex The Analyst, "Learn Excel in Under 3 Hours" (zXnQNytHCPM) [TRANSCRIPT-VERIFIED]
Real teaching order (not what the title implies — it opens with conditional formatting, not basics):
- **[0:00]–[~23:00] Conditional formatting** — icon sets, color scales, data bars, top/bottom rules, highlight-cells rules (duplicate values is called out as the most-used rule), custom rules.
- **[~24:00]–[~55:00] PivotTables** — insert, fields/rows/columns/values/filters, sort largest→smallest, multiple pivots from one dataset, report filter usage.
- **[~56:00]–[1:17:36] Formulas** — LEN, LEFT/RIGHT substrings, TEXT (date-to-text conversion), TRIM, CONCATENATE, UPPER/PROPER for standardization, IF and nested IF, IFS, then **SUMIF/SUMIFS** [1:13:18], **COUNTIF/COUNTIFS** [1:16:32–1:17:36].
- **[1:18:39]–[1:33:00] VLOOKUP then XLOOKUP in depth** — multi-column return, IFNOT/match-mode options (exact, next-smaller, next-larger, wildcard), search order (first-to-last/last-to-first/binary), horizontal lookup, VLOOKUP shown last as a "now you know how good you have it" comparison to XLOOKUP.
- **[~1:40:00]–[2:30:00] Data cleaning + full project build** — remove duplicates, filter-based issue-spotting, raw data → working sheet → pivot tables → dashboard sheet.
- **[2:30:00]–[2:38:04] Dashboard finish** — grid lines off, chart titles, slicers wired to multiple pivot charts via "Report Connections," color coordination, final walkthrough.
- **Confirmed absent (grep-checked, zero hits):** INDEX/MATCH, data validation, what-if analysis/Goal Seek, and no dedicated keyboard-shortcuts segment.

### W6 start-here — freeCodeCamp (Mike Dane), "SQL Tutorial – Full Database Course for Beginners" (HXV3zeQKqGY) [TRANSCRIPT-VERIFIED]
- **[0:00]–[~50:00] Database/key fundamentals** — what is a DBMS, primary keys, surrogate vs. natural keys, foreign keys, composite keys (including the Works_With example table with two foreign keys forming a composite key).
- **CREATE TABLE / INSERT / basic SELECT/WHERE** sections follow (MySQL via command line).
- **[~2:00:00] Wildcards and LIKE** — %, _ wildcard characters, multiple worked examples (name search, birthdate pattern, company-type search).
- **[~2:05:00]+ UNION** — combining multiple SELECTs, datatype-matching rule, several worked business questions ("find clients and branch suppliers," "find all people related to the branch").
- **[2:36:56]–[2:39:00] Aggregate functions and aggregation** — COUNT, AVG, SUM, then GROUP BY introduced as "aggregation."
- **[~2:50:00]+ JOINs** — INNER JOIN confirmed first, then LEFT JOIN, RIGHT JOIN, and FULL OUTER JOIN explained conceptually (MySQL doesn't support FULL JOIN natively — the instructor says so directly).
- **[2:36:... region] Nested queries/subqueries** — explicit "Nested Queries" chapter, WHERE-clause subqueries, IN usage.
- **Triggers** — a full chapter building a trigger_test table and command-line trigger syntax.
- **[4:18:38]–[4:19:43] ER diagram → schema design** — converts a set of business requirements into an ER diagram and then into the actual relational schema used throughout the course; explicitly framed as "not strictly necessary but hugely useful."
- **Confirmed absent (grep-checked, zero hits): HAVING clause and CASE statements are never taught in this video.** This is a real, material gap against the roadmap's explicit "CASE" line item and against best practice (HAVING is the standard partner to GROUP BY).

### W7 start-here — Alex The Analyst, "Learn Power BI in Under 3 Hours" (I0vQ_VLZTWg) [TRANSCRIPT-VERIFIED]
- **[0:00]–[~2:00] Install + UI tour** — Power BI Desktop download, Get Data window, ribbon tour (Power Query editor, Insert, Calculations/measures, Share/publish mentioned but not actually demoed).
- **[~2:30]+ Power Query editor** — brief transform-data intro, promised a dedicated future video rather than deep-diving here.
- **[~5:00]–[~10:00] Relationships/data model** — auto-detected relationships between tables, "Edit relationship" page, one-to-many cardinality, active vs. inactive relationship toggling (demonstrated by deleting and manually recreating a relationship).
- **DAX measures** — count of rows, sum measure, a profit measure (total amount − total cost), and one calculated column, explicitly billed as "just an introduction" with a promise of "more complex DAX" in a future project video.
- **Conditional formatting** — background color, font color, icons, and data bars on visual tables (same feature as in the Excel video, now inside Power BI).
- **Drill-down** — turning on drill-down mode, drilling from a top-level category into a hierarchy level, explicitly recommended as the tool for "the company wants to drill down into this IP/database/something" asks.
- **[~2:00:00]+ Final project** — a styled dashboard over a developer-survey-style dataset, with theme customization, chart titles, and layout cleanup. The instructor says directly near the end: *"we didn't do much data cleaning at all"* and frames this as a lighter v1, promising a longer, more rigorous project video separately.
- **Confirmed absent (grep-checked, zero hits): slicers.** Not one mention anywhere in the transcript. No dedicated KPI-visual section or filter-pane walkthrough either — interactivity here is drill-down + conditional formatting only.

### Gap-filler verification notes (secondary videos, verified by transcript)
- **Luke Barousse Excel course (pCJ15nGFgVg):** confirmed to cover shortcuts (with a companion shortcuts file in resources), INDEX/MATCH and VLOOKUP/XLOOKUP side-by-side (~line 1680–1770 region), **data validation** with a dropdown-list demo (~line 3100–3137), and a full **What-If Analysis** section — Scenario Manager, Goal Seek, Data Table, and Solver (~line 4436–4652) — closing every gap left by Alex's Excel video. Two capstone projects confirmed (interactive salary-prediction dashboard; a second real-world analysis project).
- **Luke Barousse Power BI course (FwjaHCVNBWA):** the intro explicitly states it covers "slicers, buttons" as interactivity tools, plus Power Query/ETL (ch. 3) and DAX/data modeling (ch. 4), closing the slicer gap from Alex's Power BI video.
- **Alex The Analyst advanced SQL (OT1RErkfLNQ):** confirmed HAVING is taught with a direct HAVING-vs-WHERE contrast, and CASE statements get their own lesson — both close the freeCodeCamp gap. INNER/LEFT/RIGHT JOIN, UNION, and wildcard/LIKE are also confirmed present.
- **Kevin Stratvert pivot table video (PdJzy956wo4):** confirmed to match its billing exactly — data prep, pivot build, sort, filter (including report filter), chart (Alt+F1 shortcut), slicer, and timeline, in that order.
- **Chandoo dashboard (bG1Qha-Ii7A):** confirmed real and matches "interactive" billing, but revealed to depend on Power Pivot/DAX and a pre-modeled dataset — it is a Power Pivot dashboard, not a plain-PivotTable dashboard. Re-sequence it after Power Pivot/DAX exposure, not immediately after Alex's basic pivot tables.
- **Chandoo VBA video (GzUzEDW6sY0):** revealed to be the capstone of a multi-day VBA mini-series (the narrator says "during the last 3 days we have been learning..."), not a standalone crash course — correction to the original billing.
- **Leila Gharani / XelPlus, both short videos (7ZMQZ0UUuTs, 6lBqYInBldk):** both confirmed real, both are well-made but are **sales-funnel videos for her paid XelPlus courses**, not tutorials — fine as short motivational framing, but don't bill them as teaching Power BI or Power Query skills, because they don't walk through steps to follow along with.

---

## Part 4 — Roadmap Topics NOT Covered by the "Start Here" Picks

This is the gap list the start-here videos leave open, confirmed by direct transcript grep (not inferred):

**W5 Excel — gaps in zXnQNytHCPM:**
- Excel basics & keyboard shortcuts (the video opens straight into conditional formatting, no orientation/navigation section)
- Sort/filter as a standalone topic (filter is used incidentally, never taught as its own skill)
- INDEX/MATCH (zero mentions — VLOOKUP and XLOOKUP are covered in depth, but not INDEX/MATCH)
- Data validation (zero mentions)
- What-if analysis / Goal Seek (zero mentions)
- **Fill with:** Luke Barousse's Excel course (pCJ15nGFgVg) — confirmed to cover all five of these.

**W6 SQL — gaps in HXV3zeQKqGY:**
- HAVING clause (zero mentions — GROUP BY is taught without its standard filtering partner)
- CASE statements (zero mentions)
- **Fill with:** Alex The Analyst's advanced SQL course (OT1RErkfLNQ) — confirmed to teach both directly, with a HAVING-vs-WHERE comparison.

**W7 Power BI — gaps in I0vQ_VLZTWg:**
- Slicers (zero mentions anywhere in the transcript — a direct contradiction of the roadmap's explicit "slicers" line item)
- Dedicated KPI-visual walkthrough (not present; only conditional formatting + drill-down are shown as interactivity/insight tools)
- Real data cleaning in Power Query (the instructor states outright that the project "didn't do much data cleaning at all")
- **Fill with:** Luke Barousse's Power BI course (FwjaHCVNBWA) for slicers/buttons, and treat its Power Query chapter as the real data-cleaning walkthrough the start-here video skips.

---

## Open flags for whoever finalizes the roadmap site
- **Resolved this pass:** the Guy in a Cube "Get Started with Power BI" playlist now has a directly-confirmed URL (https://www.youtube.com/playlist?list=PLv2BtOtLblH13vCbf99BptWWk-EWx7QQG). The report-design video could not be pinned to its originally-claimed exact title ("5 Tips for AWESOME Power BI Report Design") — that title did not turn up in search — so it has been swapped for a different, independently-confirmed Guy in a Cube video on the same subject ("5 DESIGN TRICKS that Make EVERY Power BI Report Look GREAT!", v6fP8gyCLLc). Its transcript could not be fetched (`IpBlocked`, a rate-limit issue on the fetch tool, not disabled captions) so its content is description-only, not transcript-verified — flag it for a re-check once the fetch tool is usable again.
- **New from this pass:** ExcelIsFun's INDEX & MATCH video (Ue1FzZ0s9TI), Luke Barousse's beginner SQL course (7mz73uXD9DA), and the "SQL for Data Engineering" course (UjhFbq4uU2Y, intentionally excluded) were not in the transcript-verification batch — they remain description-only claims from the original research pass and should be verified before being leaned on heavily.
- All other URLs in this document were confirmed via at least one direct source (the video's own watch URL appearing in search results, a creator's GitHub README linking it, or — for the 11 videos listed in Part 3 — a directly fetched transcript); none were invented.
