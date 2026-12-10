# Content architecture for the BA guide

What replaces the inference-engineering content. The friend's site is 25 modules in 7 phases; this is the Business Analysis equivalent, built from the research in this folder and from Vinutha's own constraints.

## Fixed constraints

- **Exam date:** 1 March 2027. Everything before it is scheduled around it.
- **Capacity:** 6–8 hrs/day, roughly 45 hrs/week.
- **Money:** every resource must be free. The only permitted spend is the ECBA exam fee. Paid options live in one quarantined section with prices.
- **Four parallel tracks each week:** ECBA (~8h), BA craft (~8h), Tools (~15h), Project & job (~13h).

## Phases and modules

Seven phases, 25 modules — matching the original's shape so the rail, counters and track sheet keep working unchanged.

### Phase 1 — Foundations (Weeks 1–2)
| id | Module | Track |
|---|---|---|
| M01 | What a Business Analyst actually does | craft |
| M02 | The BACCM six core concepts | ecba |
| M03 | The Business Analysis Standard — Domains 1–3 | ecba |
| M04 | SDLC, Waterfall and Agile | craft |

### Phase 2 — Requirements (Weeks 3–4)
| id | Module | Track |
|---|---|---|
| M05 | Elicitation techniques | craft |
| M06 | Requirement types and the Need domain | ecba |
| M07 | Prioritisation — MoSCoW, Kano, SMART | craft |
| M08 | Requirements validation and change | craft |

### Phase 3 — Documentation (Weeks 4–5)
| id | Module | Track |
|---|---|---|
| M09 | BRD, FRD and SRS | craft |
| M10 | User stories and acceptance criteria | craft |
| M11 | Use cases and the traceability matrix | craft |
| M12 | Solution and Value domains | ecba |

### Phase 4 — Process modelling (Week 5)
| id | Module | Track |
|---|---|---|
| M13 | As-Is and To-Be mapping | craft |
| M14 | Swimlanes, flows and BPMN basics | craft |
| M15 | Stakeholder and Context domains | ecba |

### Phase 5 — The data tools (Weeks 3–9, running alongside)
| id | Module | Track |
|---|---|---|
| M16 | Excel for business analysts | tools |
| M17 | SQL that answers business questions | tools |
| M18 | Power BI, Power Query and basic DAX | tools |
| M19 | Dashboards and data storytelling | tools |

### Phase 6 — Delivery (Weeks 6–8)
| id | Module | Track |
|---|---|---|
| M20 | Agile in practice — Scrum, Jira, Confluence | craft |
| M21 | Testing and UAT for BAs | craft |
| M22 | The 20 examinable BABOK techniques | ecba |
| M23 | The 29 underlying competencies | ecba |

### Phase 7 — Proof (Weeks 8–11, then beyond)
| id | Module | Track |
|---|---|---|
| M24 | The end-to-end portfolio project | project |
| M25 | Interviews, resume and applications | project |

## Section mapping — his site → hers

| His section | Becomes |
|---|---|
| Hero: animated GPU | Hero: the As-Is → To-Be process machine (landing screen only) |
| What an inference engineer does | What a Business Analyst actually does |
| Learn these five properly first | Five things to learn first (BACCM, requirements vs designs, elicitation, As-Is/To-Be, SQL) |
| The roadmap — 7 phases | The roadmap — same 7 phases, BA content |
| Two numbers to get a feel for (KV cache, decode speed) | **Two numbers a BA lives by** — see below |
| Notes from Faradawn Yang + video library | Mentors and the channel library — Bridging the Gap, Karaleise, Techcanvass, Alex The Analyst |
| Papers, in reading order | Reading list — BABOK, the Standard, and the book list |
| Projects that get you hired | Portfolio projects |
| Listen and watch / interviews / communities | Interviews, communities and certifications |
| How to fit it around the internship | How to fit it around final year and the exam |
| Track sheet | Track sheet — unchanged in function |
| Study timer | **Study timer — reproduced exactly, no changes** |

## The two interactive tools

His site has a KV-cache estimator and a decode-speed estimator. The BA equivalents, which must be genuinely useful rather than decorative:

1. **Process cost calculator.** Inputs: steps, handoffs, rework rate, queue wait, volume per month, loaded hourly cost. Outputs: cycle time, annual cost of the As-Is, and the saving from removing N handoffs and the rework loop. This is the number that goes in a business case — and it is exactly what the hero animation is showing.
2. **Exam readiness estimator.** Inputs: hours studied per domain against the nine blueprint weights. Outputs: weighted coverage, the weakest domain, and projected readiness on 1 March. Uses the real blueprint percentages from `ecba-exam.md`.

## Content sources

Every module's resources come from the research already gathered, free only:

- `ecba-exam.md` — blueprint, the 20 techniques, the 29 competencies, fees
- `ecba-video-resources.md` — current vs retired blueprint videos, with the do-not-use list
- `ecba-practice-questions.md` — free practice material and the self-generated question method
- `youtube-ba-process.md` — Bridging the Gap, Karaleise, Techcanvass and the rest
- `youtube-data-tools.md` — the transcript-verified Excel/SQL/Power BI picks, with their topic gaps
- `blogs-jobs-interview.md` — templates, the 68-question interview bank, portfolio projects, books
- `courses-udemy.md` — her two owned Udemy courses, mapped lecture by lecture

## Rules for the content

1. **Free only.** Any paid resource is excluded from modules and listed once, with its price, in the certifications section.
2. **Flag the stale ECBA material.** Adaptive US's blueprint claims are wrong, not merely dated. The do-not-use list must survive into the site.
3. **Never invent a URL.** Every resource link must come from the research files, which recorded real verified URLs.
4. **Mark transcript-verified resources** as such, since that is the difference between a recommendation we checked and one we did not.
