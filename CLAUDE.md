# Quiz App — Project Guide for Claude Code

This file is auto-loaded by Claude Code whenever work happens in this directory. Read `docs/PROJECT_HISTORY.md` too for the full narrative of how this project came to be and every decision made along the way.

## What this is

A quiz/practice-test system for **Lab Assistant (Science)** exam syllabus (Chemistry / Physics / Mathematics; see `docs/syllabus.txt`). Fully client-side (no backend, no login) — built to deploy as a static site on Render.

## Tech stack

- **React 19 + Vite** — UI and build tooling
- **react-router-dom** — client-side routing between screens
- **sql.js** (SQLite compiled to WebAssembly) — stores quiz history/attempts. The `.wasm` file lives at `public/sql-wasm.wasm`.
- **idb-keyval** — persists the serialized SQLite database into the browser's IndexedDB so history survives page reloads. Also used directly (separate from sql.js) for the seen-question tracker (see below).
- **Tailwind CSS v4** (`@tailwindcss/vite` plugin) — styling.
- **jspdf** — client-side PDF export for Practice Sets (worksheet, answer key) and attempt review. See "PDF export" section below.

No server, no database service, no user accounts. Everything (question bank + history) lives in the browser/static files.

## Data: the question bank

- `public/questions/manifest.json` — master index: 3 subjects (Chemistry / Physics / Mathematics) × 27 units (12 Chem + 7 Phys + 8 Math) × ~100 topics total, each with a list of topics (`{id, name, file}`).
- `public/questions/<SubjectFolder>/<unit>.json` — one file per topic, each containing **exactly 80 questions**. Schema per question:
  ```json
  { "id": "...", "question": "...", "options": ["...", "...", "...", "..."], "correctIndex": 0, "explanation": "... (step-by-step for numericals)" }
  ```
- Each question tagged with: `subject` (Chemistry/Physics/Mathematics), `unitId`, `unitName`, `topicId`, `topicName`.
- `public/questions/all-questions.json` — a generated, flattened merge of every topic file (all questions tagged with unit/topic/subject metadata), used for whole-syllabus / Practice Set sampling. **Regenerate this whenever a topic file changes** by running:
  ```
  node scripts/merge-questions.mjs
  ```
- Total: **100 topics × 80 questions = 8,000 questions** (60% Chemistry 4800, 20% Physics 1600, 20% Maths 1600).
- `docs/GENERATION_SPEC.md` — the exact rules used to generate every question (format, difficulty, language, numerical solution style, PYQ research approach). If more questions are ever added by hand or by an agent, follow this spec.

### CRITICAL language rule

Every question, option, and explanation is written in **Devanagari Hindi**, with **technical terms kept in English** embedded inside the Hindi sentence (e.g. hybridization, Nernst equation, Reynolds number, eigenvalue). Do NOT translate technical terms into Hindi — the target user learned them only in English. Chemistry element/compound names stay in English with standard symbols/formulas (Sodium (Na), H2SO4). This is a hard requirement — see `docs/PROJECT_HISTORY.md` for why.

### Difficulty and numerical explanations (NEW)

Every topic file contains a **mixed difficulty spread** across the 80 questions:
- ~40% at **11th/12th board level (NCERT+)** — standard board exam difficulty.
- ~40% at **GATE exam level** — multi-concept, applied, numerical-heavy.
- ~20% at **JEE Mains style** — sharper single-concept numericals (NOT JEE Advanced).

All **numerical questions (physics numericals, math problems, chemistry pH/colligative-property calculations, rate-law derivations, etc.) must include full step-by-step worked solutions in the explanation** — formula, substitution, intermediate steps, final answer. This is essential for learning from mistakes.

All questions were calibrated by web-searching authentic **GATE / JEE Mains previous-year questions** on each topic to match authentic style and difficulty. No questions were copied verbatim; all are original.

## Finalized product spec (build against this)

**Modes:** Topic-wise, Unit-wise, Multi-Unit, Custom (topic-level tree picker), Practice Sets (1–50), History.

**Two behavior modes:**
- **Learning Mode** (Topic / Unit / Multi-Unit / Custom): pick an option → immediate correct/wrong feedback + explanation shown → answer locks. Previous/Next both navigate freely.
- **Exam Mode** (Practice Sets 1–50): no feedback until final Submit. Previous/Next can freely change answers before submitting. Full result + review only appears after Submit.

**Timer:** user sets it (or "No Timer") in every mode, including Practice Sets. When it hits zero: **show a warning only** — do NOT auto-submit. User must submit manually.

**Practice Sets (1–50) — FIXED content (changed from the original "always random" design):** each of the 50 sets has a **permanent, pre-generated list of exactly 100 question IDs** (60 Chemistry + 20 Physics + 20 Mathematics), stored in `public/questions/practice-sets.json`, generated **once** by `scripts/generate-practice-sets.mjs` (seeded/deterministic, so re-running it reproduces the same 50 sets). No two sets share any question — 50×100=5,000 unique IDs drawn without replacement from the 8,000-question pool. Every time "Set N" is opened (first play or retry), the same 100 questions are loaded, but **question order and each question's option order are freshly shuffled per play** (`src/data/practiceSets.js: buildPracticeSetQuestions`) so it doesn't feel stale. A separate stable (unshuffled) loader (`loadPracticeSetForExport`) is used for PDF export, so every download of "Set N" produces an identical worksheet regardless of shuffle.

- **"Completed" tracking:** the `attempts` table has a `set_number` column (nullable — null for non-practiceset modes). `PracticeSets.jsx` shows a green ✓ badge on any set with at least one submitted attempt (`getCompletedPracticeSetNumbers()` in `historyService.js`). Submitting counts as complete regardless of score; retrying doesn't un-complete it — each retry just adds another history row.

**Question count logic:** every topic has exactly 80 questions, so max-available for any selection = `80 × number of selected topics`. No need to fetch files just to compute a max.

**No-repeat tracking for Topic/Unit/Multi-Unit/Custom modes:** unlike Practice Sets, these 4 modes still draw randomly from their scope's pool — but each mode+exact-selection now avoids repeating a question the user has already seen in that same scope, until every question in the scope has appeared once, then the cycle resets. Implemented in `src/db/seenTracker.js`:
- Tracking is **siloed per mode** (Topic-wise tracking for a topic is independent of Custom-mode tracking for the same topic, even though the pool overlaps) and **per exact selection**, keyed by a deterministic, order-independent `scopeKey` (`buildScopeKey(mode, topicRefs)` — e.g. `topic::ionic_bonding`, `multiunit::chem_u1,chem_u2`).
- Seen question IDs are stored in a single idb-keyval key (`quizAppSeenTracker`), NOT in the sql.js `attempts` table — this is a disposable/resettable cursor, not permanent history.
- `sampleSeenAware(pool, mode, topicRefs, count)` excludes already-seen IDs from the draw; if that would leave fewer than `count` available (or the scope is fully exhausted), it resets that scope's tracking and draws from the full pool again.
- Practice Sets are completely unaffected by this (different, separate fixed-set system).

**History:** every attempt (any mode) is saved to the sql.js database with a full snapshot (each question + user's answer + correct answer + explanation) plus a `retry_config_json` describing how to regenerate the same scope. History is **read-only for review**; the **Retry** button behavior differs by mode:

- **For Topic/Unit/Multi-Unit/Custom:** re-runs the same mode/scope/question-count/timer but with a **brand-new random draw** (seen-aware per the tracking above — never replays literal-same questions from that scope until it cycles) and creates a new history entry.
- **For Practice Sets:** loads the **same 100 questions from the fixed set** (via `previousAttemptId` → reshuffles the previous attempt's saved snapshot), with order and options reshuffled. Creates a new history entry; old attempt is preserved. Both `History.jsx`'s and `Review.jsx`'s Retry buttons correctly set `previousAttemptId` for practiceset attempts (there was a bug where History's retry skipped this and wrongly did a fresh random draw — fixed).

Old history entries are never deleted by Retry.

**Question randomization at render time:** each question's **option order is shuffled per-play** (with `correctIndex` remapped accordingly) so the same question doesn't always show its answer in the same position. For Practice Set retries specifically, this reshuffling happens **in addition to** the sequence reordering, so even familiar questions feel fresh.

**Back navigation:** every page except Home has a `BackButton` (`src/components/BackButton.jsx`, uses `navigate(-1)` with a Home fallback) — keep this on any new page added later.

**PDF export (Practice Sets + Review):** `src/pdf/practiceSetPdf.js` exports three async functions, all of which trigger a browser download directly (`.save(filename)`):
- `downloadPracticeSetWorksheetPdf(setNumber, questions)` — questions + options only, no answers.
- `downloadPracticeSetAnswersPdf(setNumber, questions)` — questions + options + correct answer (✓) + explanation.
- `downloadAttemptReviewPdf(scopeLabel, questions)` — a completed attempt's review (question, user's answer ✗, correct answer ✓, Correct/Wrong/Not-attempted status, explanation) — works for any mode's history, not just Practice Sets. Called from `Review.jsx`.

**Why canvas-rendered, not native PDF text:** jsPDF's built-in text rendering can't correctly shape Devanagari (conjunct consonants, matra reordering). Each PDF page is instead drawn to an offscreen `<canvas>` (using the browser's own text-shaping engine, via the self-hosted `Noto Sans Devanagari` font registered in `index.css`/`public/fonts/NotoSansDevanagari.ttf`), then embedded into the PDF as a JPEG image. **Trade-off: the resulting PDF text is a raster image — not selectable, searchable, or copyable.** This is a deliberate, accepted trade-off for correct Devanagari rendering while staying fully client-side (no server-side font-shaping service). Don't try to "fix" this by switching to native jsPDF text without re-confirming Devanagari renders correctly — it likely won't.

## Folder structure

```
quiz-app/
  docs/
    syllabus.txt              # Lab Assistant (Science) syllabus (source of truth for topics)
    GENERATION_SPEC.md         # exact spec used to generate the question bank
    PROJECT_HISTORY.md         # full narrative of the project's design conversation — keep updated
  public/
    sql-wasm.wasm
    fonts/
      NotoSansDevanagari.ttf  # self-hosted, used on-screen (.quiz-text) and by the PDF canvas renderer
    questions/
      manifest.json
      all-questions.json       # generated — see scripts/merge-questions.mjs
      practice-sets.json       # generated — see scripts/generate-practice-sets.mjs; 50 fixed sets, 100 question IDs each
      Chemistry_Unit1_*/*.json ... Chemistry_Unit12_*/*.json
      Physics_Unit1_*/*.json ... Physics_Unit7_*/*.json
      Maths_Unit1_*/*.json ... Maths_Unit8_*/*.json
  scripts/
    merge-questions.mjs        # rebuilds all-questions.json from manifest + topic files
    generate-practice-sets.mjs # one-time (re-)generation of the 50 fixed practice sets; re-run only if you deliberately want a different draw
    copy-sqljs-wasm.mjs        # copies sql.js wasm variants for cross-platform builds
  src/
    db/          # sql.js init + persistence, history CRUD, seenTracker.js (no-repeat tracking, separate idb-keyval key)
    data/        # question bank + practice-set loading/sampling helpers
    pdf/         # practiceSetPdf.js — client-side PDF generation (canvas-rendered for Devanagari)
    pages/       # Home, Setup, Quiz, Review, History, PracticeSets
    components/  # Timer, BackButton, shared UI bits
```

## Current Known Issues

**Resolved 2026-07-28:** All 100/100 topic files now contain real, authentic questions (previously 73/100 were placeholder/template content). Every topic verified for: valid JSON, exactly 80 questions, no placeholder/template patterns, and exact 20/20/20/20 `correctIndex` distribution. `all-questions.json` regenerated via `node scripts/merge-questions.mjs` (8,000 questions across 100 topics) and `npm run build` confirmed successful.

**Resolved 2026-08-02:** A subtler content bug was found in 5 topic files: they had 80 *slots* but only 10 genuinely distinct questions each — the other 70 were exact duplicates (same question/options/explanation, just re-ordered options and different IDs) from an early generation batch. Fixed: `atomic_structure_models`, `wave_mechanical_model`, `quantum_numbers_orbitals`, `solutions_concentration`, `vapour_pressure_raoults_law` — all 100 topics now re-verified to have 80 **genuinely unique** question texts each, in addition to the existing checks above. If auditing content again in the future, check for **exact-duplicate question text**, not just question count and JSON validity — count and validity checks alone missed this bug for a while.

No known content issues remain. If new topics are added or existing ones edited by hand or by an agent, re-run `node scripts/merge-questions.mjs`, re-verify the 20/20/20/20 `correctIndex` distribution, AND check for duplicate question text before deploying.

## Maintenance expectation

This project is meant to be **reused and extended later** (possibly in other contexts/sessions). Whenever a meaningful decision is made or the design changes, **update `docs/PROJECT_HISTORY.md`** so a fresh Claude Code session (with no memory of this conversation) can pick up full context just by reading the docs folder.

## Commands

```
npm run dev       # local dev server
npm run build     # production build -> dist/ (packaged into the Docker image at deploy time)
npm run preview   # preview the production build locally
```

## Deployment (Render, via Docker)

The project deploys as a **Docker web service** on Render (chosen over Render's native Static Site so the whole runtime — including serving the wasm/JSON assets with correct headers — is pinned in one Dockerfile, not dependent on Render's static-site defaults):

- `Dockerfile` — multi-stage: `node:20-alpine` builds (`npm ci && npm run build`), then `nginx:alpine` serves the resulting `dist/`.
- `nginx.conf.template` — templated nginx config (uses `${PORT}`, substituted at container start via nginx's built-in `envsubst`-on-templates mechanism — Render injects its own `PORT`, don't hardcode it). Handles SPA fallback (`try_files ... /index.html`) and sets `application/wasm` for the sql.js wasm file.
- `.dockerignore` — keeps `node_modules`/`dist`/`.git` out of the build context.

No `render.yaml` — Render's free tier only supports web services configured manually via the dashboard (Blueprints/`render.yaml` require a paid plan), so the service is set up by hand: New → Web Service → connect this repo → Runtime: **Docker** → Render auto-detects the `Dockerfile`.

There is still **no database service, no backend, no env vars required** — sql.js + IndexedDB run entirely in the visitor's browser, same as before. Docker only changes *how the static files are served*, not the app's architecture.

Local test: `docker build -t quiz-app . && docker run -p 8080:80 quiz-app` (defaults to port 80 inside the container; override via `-e PORT=xxxx` if needed).

