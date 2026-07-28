# Quiz App — Project Guide for Claude Code

This file is auto-loaded by Claude Code whenever work happens in this directory. Read `docs/PROJECT_HISTORY.md` too for the full narrative of how this project came to be and every decision made along the way.

## What this is

A quiz/practice-test system for **Lab Assistant (Science)** exam syllabus (Chemistry / Physics / Mathematics; see `docs/syllabus.txt`). Fully client-side (no backend, no login) — built to deploy as a static site on Render.

## Tech stack

- **React 19 + Vite** — UI and build tooling
- **react-router-dom** — client-side routing between screens
- **sql.js** (SQLite compiled to WebAssembly) — stores quiz history/attempts. The `.wasm` file lives at `public/sql-wasm.wasm`.
- **idb-keyval** — persists the serialized SQLite database into the browser's IndexedDB so history survives page reloads.
- **Tailwind CSS v4** (`@tailwindcss/vite` plugin) — styling.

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

**Practice Sets (1–50):** these are **not** pre-baked fixed content — each is just a labeled entry point. Every time one is played (first time or retry), it draws **100 fresh random questions from the full 8,000-question pool with fixed subject composition: 60 Chemistry + 20 Physics + 20 Mathematics**. All 50 sets are functionally identical; only the label differs (for history/tracking purposes).

**Question count logic:** every topic has exactly 80 questions, so max-available for any selection = `80 × number of selected topics`. No need to fetch files just to compute a max.

**History:** every attempt (any mode) is saved to the sql.js database with a full snapshot (each question + user's answer + correct answer + explanation) plus a `retry_config_json` describing how to regenerate the same scope with fresh random questions. History is **read-only for review**; the **Retry** button behavior differs by mode:

- **For Topic/Unit/Multi-Unit/Custom:** re-runs the same mode/scope/question-count/timer but with a **brand-new random draw** (never replays the literal same questions) and creates a new history entry.
- **For Practice Sets:** loads the **same 100 questions from the previous attempt** (preserving the exact set), but **reshuffles their order** (questions appear in different sequence) and **re-shuffles each question's options** (with correctIndex remapped). Creates a new history entry; old attempt is preserved.

Old history entries are never deleted by Retry.

**Question randomization at render time:** each question's **option order is shuffled per-play** (with `correctIndex` remapped accordingly) so the same question doesn't always show its answer in the same position. For Practice Set retries specifically, this reshuffling happens **in addition to** the sequence reordering, so even familiar questions feel fresh.

## Folder structure

```
quiz-app/
  docs/
    syllabus.txt              # Lab Assistant (Science) syllabus (source of truth for topics)
    GENERATION_SPEC.md         # exact spec used to generate the question bank
    PROJECT_HISTORY.md         # full narrative of the project's design conversation — keep updated
  public/
    sql-wasm.wasm
    questions/
      manifest.json
      all-questions.json       # generated — see scripts/merge-questions.mjs
      Chemistry_Unit1_*/*.json ... Chemistry_Unit12_*/*.json
      Physics_Unit1_*/*.json ... Physics_Unit7_*/*.json
      Maths_Unit1_*/*.json ... Maths_Unit8_*/*.json
  scripts/
    merge-questions.mjs        # rebuilds all-questions.json from manifest + topic files
    copy-sqljs-wasm.mjs        # copies sql.js wasm variants for cross-platform builds
  src/
    db/          # sql.js init + persistence, history CRUD
    data/        # question bank loading/sampling helpers
    pages/       # Home, Setup, Quiz, Review, History, PracticeSets
    components/  # Timer, shared UI bits
```

## Current Known Issues

**Resolved 2026-07-28:** All 100/100 topic files now contain real, authentic questions (previously 73/100 were placeholder/template content). Every topic verified for: valid JSON, exactly 80 questions, no placeholder/template patterns, and exact 20/20/20/20 `correctIndex` distribution. `all-questions.json` regenerated via `node scripts/merge-questions.mjs` (8,000 questions across 100 topics) and `npm run build` confirmed successful.

No known content issues remain. If new topics are added or existing ones edited by hand or by an agent, re-run `node scripts/merge-questions.mjs` and re-verify the 20/20/20/20 `correctIndex` distribution before deploying.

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

