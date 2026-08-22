# Question bank status

As of the last regeneration, `manifest.json` covers **all 12 units** (Physics units 1–10, plus
Art of Teaching unit 1 and Other Skills unit 1) with **47 topics / 1,115 questions** total —
every topic listed in `docs/syllabus.txt` now has a corresponding question file. Each topic file
has 20 questions (Art of Teaching sub-topics) or 25 questions (Physics and Other Skills
sub-topics) — a smaller, PYQ-calibration-focused bank, not the 80/topic scale of the sibling
`kundan_quiz` reference app.

`practice-sets.json` was regenerated against this full pool: **22 fixed practice sets, 50
questions each, zero overlap** (see `scripts/generate-practice-sets.mjs` — set count is computed
dynamically from the pool size, unlike `kundan_quiz`'s hardcoded 50 sets of 100, since this bank's
size isn't fixed at 8,000 the way that one's was).

**To add more topics later (e.g. deeper coverage per topic, or splitting a topic further):** add
the new question JSON (same shape: `{unit, unitName, topic, topicName, questions: [...]}`) to
`public/questions/<UnitFolder>/<topic>.json`, add its `{id, name, file}` entry to the matching
unit's `topics` array in `manifest.json`, then re-run:
```
node scripts/merge-questions.mjs
node scripts/generate-practice-sets.mjs
```
