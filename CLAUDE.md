# Lab Assistant (Science) Quiz — Project Guide for Claude Code

Auto-loaded by Claude Code in this directory. For the full narrative and every decision made so far, read `docs/PROJECT_HISTORY.md`. Generation rules for questions are in `docs/GENERATION_SPEC.md`. Syllabus source of truth: `docs/syllabus.txt`.

## What this is

Quiz / practice-test app for the **Lab Assistant (Science)** exam syllabus: Chemistry `chem_u1`..`chem_u12`, Physics `phy_u1`..`phy_u7`, Mathematics `math_u1`..`math_u8`. Fully client-side (no backend, no login), deployed as a static site via Docker + nginx on Render.

Tech: React 19 + Vite, react-router-dom, sql.js (history, in IndexedDB via idb-keyval), Tailwind CSS v4, jspdf (client-side PDF export).

Working branch: `feature/syllabus-coverage-quality`. Do not claim anything is merged to `main`.

## Commands

```
npm run dev       # local dev server
npm run build     # production build -> dist/
npm run preview   # preview the production build
node scripts/merge-questions.mjs   # rebuild public/questions/all-questions.json (run after ANY topic file change)
```

## Data layout

- `public/questions/manifest.json` — 3 subjects, 27 units, **101 topics**. Each unit has `{id, subject, name, folder, topics: [{id, name, file}]}`.
- `public/questions/<UnitFolder>/<topic>.json` — `{ "questions": [ ... ] }`. Each question:
  ```json
  { "id": "...", "question": "...", "options": ["...", "...", "...", "..."], "correctIndex": 0, "explanation": "..." }
  ```
- Question id convention:
  - `..._qN` — original questions (the older bank). Never renumber or delete these ids; patches and Practice Sets reference them.
  - `..._nN` — new questions added in the syllabus-coverage pass.
- `public/questions/all-questions.json` — generated flat merge; never edit by hand.
- `public/questions/practice-sets.json` + `scripts/generate-practice-sets.mjs` — fixed Practice Sets (1–50, 100 ids each). Built against the earlier 8,000-question pool and not regenerated in the current pass.
- Current totals (verified 2026-12-24 against manifest and topic files): **101 topics, 11,584 questions** (Chemistry 6,968 across 61 topics; Physics 2,319 across 20; Mathematics 2,297 across 20). Of these, 7,979 are `_q` and 3,566 are `_n`. Topic counts vary; many are below target (see Status).

## Generation and merge workflow

1. Draft new questions as JSON arrays with `_nN` ids in a scratch directory outside the repo. Keep keys: `id, question, options, correctIndex, explanation`.
2. Fix pass per topic: check against the quality rules below.
3. Fixes to existing questions are **patches** `{id, field: options|correctIndex|explanation|question, value}` applied to the `_q` id.
4. Merge into the topic file: re-merging **replaces existing `_nN` questions and keeps `_q` questions**. The merge step is a scratch script, not in the repo; the repo only has the flattening script.
5. Run `node scripts/merge-questions.mjs`, then `npm run build`.
6. Verify before committing: 4 options per question, valid `correctIndex` (0–3), unique ids, no duplicate question text within a topic, and the quality metrics below.

## Question quality rules

These apply to every new question and to any question touched by a fix:

- **Exactly 4 options.**
- **The correct option must not be the strictly longest option.** Target ≤25% of a topic's questions; most topics should be ≤10%. Fix by lengthening distractors with a plausible wrong qualifier, or shortening the correct option.
- **Answer position spread:** each of index 0, 1, 2, 3 should hold 22–28% of a topic's questions. This is impossible for small counts; aim for it at subject/whole-bank level.
- **No option-letter or ordinal references** in explanations (A/B/C/D, "Option 1", "पहला विकल्प"). Name the option by its content.
- **Language:** Devanagari Hindi, with English technical terms kept in English inside the sentence (e.g. forward bias, Nernst equation, Reynolds number). Chemical names and formulas stay in English (Sodium (Na), H2SO4). Do not translate technical terms.
- **Numericals:** recompute the answer; the explanation must show the formula, substitution, intermediate steps and final answer.
- **Facts:** wrong answer keys and factual errors are fixed by patch on the `_q` id.

## Status (2026-12-24)

- Length-fix pass applied to all 101 topics. The correct option is strictly longest in **5.2%** of questions overall (target ≤25% per topic, met on average; not re-verified per topic).
- Option-letter and garbled-text checks pass; 0 questions with bad option sets; 0 duplicate ids; 1 generic stem text ("निम्न में से कौन सा कथन गलत है?") appears in two topics as different questions, left as is.
- Answer positions are roughly balanced overall; not re-checked per topic after the length pass.
- Mathematics: 20 topics received new questions (26–45 each), below the 80–140 target.
- Unit Practice Sets: 101 fixed sets built by `scripts/generate-unit-practice-sets.mjs`; 68 sets exceed 100 questions because whole topics are never split.

## Known open items

- Chemistry Unit 1 mixes Devanagari and Latin Hinglish explanations; style decision pending.
- Some replaced questions have tags that no longer match their content; rename pending.
- Human review needed (keyed answer or stem problems that were not auto-fixed): `edta_hardness_method` q47 explanation is Hinglish while the rest of that file is Devanagari (answer fixed); `lpg_cng_biogas` q63 length rule already passes.
- Existing `_q` questions may still have garbled text in options that were not cleaned in every topic.
- Physics and Maths topics are below their count targets.

## Maintenance

Whenever a decision is made or the design changes, add a dated entry to `docs/PROJECT_HISTORY.md` (append, do not delete earlier entries). Keep this file's Status and Known open items current so a fresh session can pick up the work from the docs alone.

## Deployment

- `Dockerfile` — multi-stage: `node:20-alpine` builds, `nginx:alpine` serves `dist/`.
- `nginx.conf.template` — uses `${PORT}` (Render injects it; do not hardcode). SPA fallback; `application/wasm` for sql.js.
- Local test: `docker build -t quiz-app . && docker run -p 8080:80 quiz-app`.
- No database service, no backend, no env vars required.
