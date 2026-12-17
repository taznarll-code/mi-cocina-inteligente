# Project progress — baseline 2026-12-17
Source: docs/PLAN-MAESTRO.md, roadmap of 18 objectives (5+4+3+3+3).
Metric: fully closed objectives / total, equally weighted by objective; not code maturity or time estimate.
Baseline 1/18 = 5.6%; remaining 17/18 = 94.4%.
F1.1 closed for original inventory scope: old PRs reviewed/resolved, #76 deferred to phase 5, deployed files verified 10/10 by #115. New work tracked separately.
F1.2–F1.5 open: production security acceptance, hosted Auth/households, real encrypted recovery, release/mobile acceptance.
F2.1–F2.4 open: extraction/review, commercial evidence, local coverage, real basket savings.
F3.1–F3.3 open: adaptive consumption, nutrition/use, measured waste/savings.
F4.1–F4.3 open: UX/accessibility, performance/modularity, conversational assistant.
F5.1–F5.3 open: Premium/legal, external users/cost, launch model.
Current work: invitation lifecycle, 5/5 operations validated in isolated PostgreSQL 17 (create, owner permissions, read, accept, remove). Runs 50118558238 and 50118795396 passed; original permission, name and activity triggers included in second run. Full joint HTTP and hosted production acceptance remain separate gates.
#132 merged after three successful PR checks. No production SQL deployment.
Update counts only on documented closure; changes to roadmap denominator must be recorded explicitly.
