# Bihar STET 2023 — Physics (Paper II) Quiz

A quiz/practice-test system for the **Bihar STET 2023 Paper II (Uchcha Madhyamik) — Physics**
exam syllabus (Physics + Art of Teaching and Other Skills; see `docs/syllabus.txt`). Fully
client-side (no backend, no login) — built to deploy as a static site on Render.

This app is a close copy of the system/UX from the sibling `kundan_quiz` project (Lab Assistant
Science quiz), repointed at Bihar STET Physics subject matter. See that project's `CLAUDE.md` for
the full design rationale (practice modes, timer rules, PDF export approach, no-repeat tracking).

## Question bank status

See `public/questions/NOTE.md` — the bank is still being generated topic-by-topic; not all
syllabus topics have questions yet. Practice Sets and per-mode "max available" counts adapt
automatically as more topic files are added and `scripts/merge-questions.mjs` /
`scripts/generate-practice-sets.mjs` are re-run.

## Commands

```
npm install
npm run dev       # local dev server
npm run build     # production build -> dist/
npm run preview   # preview the production build locally

node scripts/merge-questions.mjs        # rebuild all-questions.json from manifest + topic files
node scripts/generate-practice-sets.mjs # rebuild practice-sets.json (dynamic count/size - see script comment)
```
