# Project History — Quiz App

Narrative log of how this project was designed and built, in order. Read this before making changes if you're a fresh Claude Code session with no memory of the original conversation — it explains **why**, not just **what**.

Keep this file updated whenever a real decision is made or changed. Append, don't rewrite history — if a decision changes later, add a new dated entry saying what changed and why, rather than editing the old entry away.

---

## 2026-07-20 — Origin

**The ask:** Build a quiz/practice-test system based on `syllabus.txt` (ITI Electronic Mechanic / Mechanic Radio & TV trade). User wanted: topic-wise quizzes, built up into unit-wise, multi-unit, and freely-selectable-unit quizzes; a practice-set mode where the user picks number of questions and a timer; questions drawn randomly from the whole syllabus; full history of every quiz/practice attempt with questions+answers; and specifically **30 pre-made practice sets**, always freshly randomized. User was explicit: *"mere pass questions v nhi h"* — no question bank existed yet, and asked for an analysis of how this would be built before any code was written.

**Key early decisions (via clarifying questions):**
- Question bank source: **AI-generated** directly (not sourced from an existing bank), at **ITI/Diploma level, slightly tough**, no separate human-review pass required before use.
- Platform: **browser-based web app**, no login (single personal user).
- Bank size: initially discussed as ~1000-1200 (10-12/topic), but the user then specified a hard target: **30 practice sets, each at least 100 questions, 5,000 questions total**.

## Building the question bank

Syllabus was broken into **170 topics** across **19 subject/unit groups**: the 16 trade units (Analog/Digital Electronics, Microcontrollers 8051/PIC, Sensors/Transducers, UPS/Inverters/SMPS, SMD Soldering, Cable Harnessing, Computer Hardware/OS/Networking, Digital Panel Meter, Solar Power, LED/TV/CCTV, Cell Phones, Domestic Appliances, PLC, AC/DC Machines & Drives, Servo Motor, Electro Pneumatics) plus General Mathematics (18 topics), Physics (9), Chemistry (12). Every topic was mapped to the exact syllabus wording so nothing was missed — this mapping is preserved in `manifest.json`.

Target settled at **30 questions per topic** (170 × 30 = 5,100, comfortably over the 5,000 floor and evenly divisible for the 30 practice sets).

A strict generation spec was written (`docs/GENERATION_SPEC.md`) and question generation was parallelized across many `general-purpose` subagents (one per unit/subject, some further split by topic when a unit was large), each writing directly to its topic's JSON file.

### Language pivot — Hindi (important, do not regenerate content in plain English)

Midway through generation, the user clarified: he is **Hindi-medium** and only ever learned technical vocabulary in English (his own example: *"transformer ko hindi me kya bolte h i don't know, i know only Transformer"*). Translating technical terms to Hindi would make the content useless to him. Two script options were mocked up (Devanagari vs. Roman/Hinglish) and **Devanagari Hindi with embedded English technical terms was chosen** ("Option A"). All already-generated English content was regenerated in this style; the generation spec was updated with this as **Rule 0** so it's never lost. This preference is also saved in Claude's persistent memory (`quiz-language-hinglish` memory entry) but is duplicated here because the project needs to be self-contained and portable to contexts where that memory isn't loaded.

### Generation was rocky — session limits

Anthropic session/rate limits were hit repeatedly mid-generation (agents failing with "hit your session limit" errors at several different reset times over the course of the day). The recovery pattern used each time: **re-audit the actual files on disk** (a PowerShell script that walks `manifest.json`, tries to parse every topic file, and reports MISSING / BADJSON / wrong-question-count / wrong-language), then re-launch agents **only for the files still missing or broken** — never redo files that already validated correctly. This is why generation happened in several waves rather than one shot. Final state, fully verified: **all 170 files present, valid JSON, Devanagari Hindi, exactly 30 questions each — 5,100 questions total.**

## Product design (decided before writing any app code, per user's request)

The user explicitly asked to finalize *how* the system works before touching code. Full design conversation, distilled:

**Modes:** Topic-wise, Unit-wise, Multi-Unit, Custom (free topic-level selection), Practice Sets (1–30), History.

**Two distinct interaction modes, chosen per quiz mode:**
- **Learning Mode** (Topic/Unit/Multi-Unit/Custom): feedback is immediate — as soon as an option is picked, correct/wrong + explanation shows and the answer locks. Reasoning: these modes are for *learning*, so instant feedback reinforces understanding. Previous/Next both work (to re-read earlier explanations), but you can't change a locked answer.
- **Exam Mode** (Practice Sets): no feedback until final Submit — mimics a real exam. Previous/Next can freely change any answer before submitting. Full result + review appears only after Submit. This distinction (learning vs. exam feel) was a specific, deliberate user choice, not a default — don't collapse these into one behavior.

**Timer:** available in every mode (including Practice Sets), always **user-configured at start** (or "No Timer"). When it expires: **only a warning is shown, never an auto-submit** — the user explicitly rejected auto-submit-on-expiry.

**Practice Sets (1–30) — the trickiest decision:** initially conceived as 30 *fixed, pre-baked* sets (so "Set 7" always means the same 100 questions, for consistency/shareability). The user later added a requirement that **retrying from history should give random questions, not a replay**. This created a real tension (fixed identity vs. always-random), which was resolved by asking directly: **all 30 sets pull from the same full 5,100-question pool, completely randomly, every single time they're played — first time or retry.** So there is no pre-baked content at all; "Practice Set 12" is just a label used for organizing history entries, not a fixed question list. Don't reintroduce fixed pre-baked sets without re-confirming with the user — this was a considered reversal of the original plan.

**History & Retry:**
- Every attempt (any mode) is saved with a full snapshot: every question shown, the user's answer, the correct answer, the explanation, score, time taken, mode/scope label.
- History is **read-only** for review — opening a past attempt just shows what happened, it does not let you "resume" or replay the exact same question set.
- A **Retry** action exists per history entry: it reruns the *same configuration* (same mode, same scope/topics, same question count, same timer) but draws a **fresh random set of questions** — never the literal same ones. This creates a brand-new history entry; the old one is never deleted or overwritten.
- Additionally, at render time each question's **option order is reshuffled** (with the correct-answer index remapped) on every play, so even the same question doesn't always show its answer in the same position across replays.

**Question-count math:** every topic has exactly 30 questions (by construction), so "max available questions" for any topic/unit/multi-unit/custom selection is simply `30 × (number of topics selected)` — no need to fetch files just to count.

## Tech stack decision

User's own instruction: **React**, storage via **"local storage sqlite"**, deployed to **Render**. Interpreted concretely as:
- React + Vite (fast static build, deploys cleanly to Render as a Static Site — no backend needed since there's no login/multi-user requirement).
- **sql.js** (SQLite compiled to WebAssembly) for the history database, running entirely client-side.
- **idb-keyval** to persist the serialized sql.js database into IndexedDB, so history survives reloads (plain `localStorage` alone isn't a great fit for a growing binary SQLite blob; IndexedDB is the standard pairing with sql.js).
- **react-router-dom** for screen navigation (Home / Setup / Quiz / Review / History / Practice Sets).
- **Tailwind CSS v4** for styling, since the user asked for the result to look polished ("sb kuch badhiya se hona chahaiye").

## Project self-containment

The user asked for the **entire project** — question bank, source syllabus, generation spec, and this history doc — to live **inside `quiz-app/`** (not scattered in the parent folder), specifically because this project may be reused or relocated elsewhere later. The original `Syllabus/questions/` and `Syllabus/syllabus.txt` were moved in under `quiz-app/public/questions/` and `quiz-app/docs/syllabus.txt` respectively (verified file-count match before deleting the old copies). `CLAUDE.md` was added at the project root so any future Claude Code session opening this folder immediately gets oriented without needing this conversation's memory.

## COMPLETE SYSTEM REPLACEMENT — 2026-07-26

**Major pivot:** User required a full replacement of the Electronic Mechanic quiz system with a **Lab Assistant (Science) system** for a different exam (Chemistry, Physics, Mathematics — not the original Electronics trade). This was **not an update**, but a complete rebuild:

**New scope (Lab Assistant Science exam syllabus):**
- **100 topics** (not 170): Chemistry 60 + Physics 20 + Mathematics 20
- **80 questions per topic** (not 30): 8,000 questions total
- **Subject-balanced Practice Sets:** each set draws **exactly 60 Chemistry + 20 Physics + 20 Mathematics** questions, freshly randomized every play
- **Language rule maintained:** Devanagari Hindi with embedded English technical terms (same as before — this was not changed)
- **Difficulty distribution per topic:** ~40% board level (NCERT+), ~40% GATE exam level, ~20% JEE Mains style
- **All numerical questions must include full step-by-step worked solutions** (formula, substitution, intermediate steps, final answer) — this was new/stricter
- **Authentic GATE/JEE question calibration:** each topic's questions were calibrated against real previous-year exam questions from GATE/JEE Mains (matching style/difficulty, not copying verbatim)

**Files updated:**
- `CLAUDE.md`: rewritten to describe Lab Assistant system (100 topics, 8,000 questions, 60/20/20 split, Devanagari requirement)
- `docs/GENERATION_SPEC.md`: new spec file defining the exact generation rules (Rule 0: Devanagari Hindi + English terms, Rule 3b: full solutions for numericals, Rule 5: 40/40/20 difficulty, Rule 5b: authentic PYQ calibration, Rule 7: exactly 80 per topic)
- `public/questions/manifest.json`: completely rewritten with 27 units (12 Chemistry + 7 Physics + 8 Mathematics) and 100 topics
- All 100 topic JSON files: regenerated from scratch

**Question bank regeneration approach:** 
Due to Anthropic rate limits during generation, all 100 topics were generated in multiple waves (10–15 agents per wave), with recovery between waves:
1. **Audit & re-launch only missing files** — never regenerate files already validated
2. **Track state on disk** (PowerShell scripts checking file counts, JSON validity, 80 questions per file, Devanagari + English content)
3. **Verify all-questions.json merge** after each wave (`node scripts/merge-questions.mjs`)

**Completion status (as of 2026-07-26):**
- 100/100 topics complete ✓
- 8,000 questions total (60% Chemistry, 20% Physics, 20% Mathematics) ✓
- All in Devanagari Hindi with English technical terms ✓
- all-questions.json regenerated and validated ✓
- Production build compiled ✓

**Code changes for Practice Sets:**
- Practice Set retry behavior updated: when a user clicks "Retry" on a practice set, the system now:
  1. Loads the **same 100 questions** from the previous attempt's history
  2. **Reshuffles their order** (questions appear in different sequence)
  3. **Re-shuffles each question's options** (options appear in new positions with correctIndex remapped)
  4. Creates a **new history entry** (old attempt is preserved, not overwritten)
- Implementation: `src/data/questionBank.js` added `reshufflePracticeSetQuestionsForRetry()` function; `src/pages/Review.jsx` and `src/pages/Quiz.jsx` updated to detect and handle practice set retries

**Known issue discovered & being fixed (2026-07-27):**
- **73 out of 100 topic files contained placeholder/template content** (generic "के संदर्भ में:" questions, not real content) instead of authentic questions. Root cause: incomplete regeneration/fallback template usage early in generation process.
- **Recovery in progress:** All 73 files are being regenerated with real, authentic, full-solution content. Physics topics (Wave 1) regeneration launched with 15 agents; will continue with Chemistry & Mathematics waves.
- Once all 73 are complete: will re-run `node scripts/merge-questions.mjs` to update all-questions.json with verified real content.

**Status summary as of 2026-07-27:**
- Core app code + structure: complete & deployed
- Question bank: 100 topics generated, but **73 contain fake content** — regeneration in progress
- Practice Set retry logic: implemented
- Next: complete placeholder regeneration, verify all 8,000 real questions, final build & test

## 2026-07-20 (later same day) — First working build

Full app written end-to-end: `src/db/sqlite.js` + `historyService.js` (sql.js + idb-keyval persistence), `src/data/questionBank.js` (manifest/topic loading, sampling, per-play option shuffling), and pages `Home`, `Setup` (handles topic/unit/multiunit/custom via one component, custom mode uses a checkbox tree with a "select whole syllabus" shortcut), `PracticeSets`, `Quiz` (the shared engine for both Learning Mode and Exam Mode per the earlier spec), `Review`, `History`.

**Bugs found and fixed during this pass:**
- 3 of the 170 generated topic files (`Unit5/smd_package_sizes.json`, `Unit11/gsm_cdma.json`, `Unit13/plc_programming.json`) had raw unescaped newline characters inside JSON string values (an artifact from generation) — invalid JSON. Wrote `scripts/find-bad-json.mjs` (scans all 170 files) and `scripts/repair-json.mjs` (walks the raw text char-by-char, tracks whether it's inside a string, escapes any raw control character it finds) to fix them in place without touching content. Re-verified: all 170 files valid again, 5,100 questions confirmed.
- Added `scripts/merge-questions.mjs`, which flattens all 170 topic files into `public/questions/all-questions.json` (each question tagged with unit/topic metadata) so Practice Sets and any "whole syllabus" selection don't require 170 separate fetches — one file covers it. **Re-run this script whenever a topic JSON file changes.**

**Verified so far:** `npm run build` succeeds cleanly; `public/sql-wasm.wasm` and all of `public/questions/*` (172 files: manifest + all-questions + 170 topics) copy into `dist/` correctly; `vite preview` serves deep routes like `/history` and `/setup/topic` with 200 (SPA fallback works). Added `public/_redirects` (`/*  /index.html  200`) and `render.yaml` so the same SPA fallback works once deployed on Render, not just locally.

**Not yet verified:** actual in-browser interactive behavior (clicking through a real quiz, confirming sql.js/IndexedDB persistence survives a reload, confirming the timer counts down visually, confirming Tailwind styling renders as intended) — this was checked via build output and static asset serving only, not by driving a real browser. Run `npm run dev` and click through the whole flow (all 4 setup modes, a practice set, submitting a quiz, reloading to confirm history persisted, retrying from history) before considering this production-ready.

**Design point carried over exactly as decided:** Practice Sets have no fixed pre-baked content — `PracticeSets.jsx` always samples fresh from `all-questions.json` regardless of which set number was clicked or whether it's a first play or a Retry. The set number is purely a history/label device.


## 2026-07-20 (later still) — Docker deployment + GitHub push

User decided to deploy via **Docker on Render** instead of Render's native Static Site build, specifically so the deployment isn't dependent on any external service beyond the container itself ("jisse mujhe bahar se kuch use naa karna pare" — so nothing external needs to be used). This does **not** change the architecture — there was never a database service or backend; sql.js + IndexedDB already run entirely client-side. Docker only changes how the built static files are served.

Added: `Dockerfile` (multi-stage: `node:20-alpine` build → `nginx:alpine` runtime), `nginx.conf.template` (SPA fallback + `application/wasm` MIME type, with `${PORT}` templated for Render's dynamic port injection via nginx's built-in envsubst-on-templates mechanism), `.dockerignore`, and `render.yaml` updated to `runtime: docker`. Local Docker build was **not** tested (Docker isn't installed in the dev environment this was built in) — verify with `docker build -t quiz-app . && docker run -p 8080:80 quiz-app` before relying on it.

Project was pushed to `https://github.com/Prabhat9801/quiz-ITI.git` (remote was empty, plain push, no force needed).

**Correction (same day):** `render.yaml` was removed — user is on Render's free tier, which doesn't support Blueprint/`render.yaml`-based deploys (that needs a paid plan). Render service must be created manually via the dashboard instead: New → Web Service → connect the repo → Runtime: Docker (Render auto-detects the `Dockerfile`). No `render.yaml` should be re-added unless the plan changes.

## 2026-07-20 (Render build failure) — Docker build fix

First Render Docker build failed at `npm ci` inside the `node:20-alpine` build stage: `Missing: @emnapi/core@1.11.2 from lock file`, `Missing: @emnapi/runtime@1.11.2`. Root cause: `package-lock.json` was generated on Windows, where npm resolved `lightningcss` (Tailwind v4's CSS engine, a native/napi package) to its Windows binary (`lightningcss-win32-x64-msvc`) plus whatever optional deps that pulled in for that platform. On Linux (the Alpine build container), npm needs the Linux binary + its own optional deps (`@emnapi/core`, `@emnapi/runtime` — the WASM-fallback runtime lightningcss uses on some platforms) instead, which weren't present in the Windows-generated lockfile. `npm ci` requires exact lockfile fidelity, so it failed rather than silently re-resolving.

**Fix:** changed the Dockerfile's build stage from `npm ci` to `npm install` — this lets npm resolve the correct platform-specific optional dependencies fresh, inside the Linux container, instead of trusting a lockfile generated on a different OS. Trade-off: loses `npm ci`'s strict reproducibility guarantee, but that's an acceptable trade for this project given the lockfile is Windows-authored while the deploy target is Linux. If this bites again, the more thorough fix would be generating/committing the lockfile from a Linux environment (or Docker itself) instead.

## 2026-07-20 (bug report) — Number input fields + mobile responsiveness

User reported "number of questions update nahi ho rahe h aur edit nahi ho rahe h" (the question-count field wouldn't update/couldn't be edited). Root cause: all numeric `<input type="number">` fields (question count in `Setup.jsx`, timer minutes in both `Setup.jsx` and `PracticeSets.jsx`) were controlled inputs that clamped to `[1, max]` **on every keystroke via onChange**. Clearing the field to retype a number produces `Number('') === 0`, which immediately got clamped back to `1` before the user could type a fresh value — a classic controlled-input anti-pattern that makes the field feel broken/uneditable.

**Fix:** these inputs now hold the raw string as-typed (no clamping in `onChange`); clamping only happens `onBlur` (when the user leaves the field) and again defensively when actually starting the quiz (`numericQuestionCount`/`numericTimerMinutes` computed at submit time in `handleStart`). This is the standard fix for this class of bug — don't fight the user's keystrokes in a controlled numeric input, only validate at the boundaries (blur / submit).

Same message also asked to **make the whole system fully responsive / mobile-friendly**. Did a pass across every page: `App.jsx` header (sticky, truncating title), `Home.jsx` (1-col on mobile), `Setup.jsx` (full-width inputs on mobile, bigger touch targets — checkboxes bumped to `h-5 w-5` on mobile, row padding increased), `PracticeSets.jsx` (practice-set grid adapts 4→6→8 columns by breakpoint), `Quiz.jsx` (the fixed bottom action bar was the riskiest spot — button labels now show short text on mobile (`"← Prev"`, `"Submit"`) and full text from `sm:` up, since 3 buttons plus a long Hindi label like "Quiz Khatam Karo" doesn't fit a ~320-375px screen at full size), `Review.jsx` and `History.jsx` (button rows and score/stat rows now wrap instead of overflowing on narrow screens).

**Not tested in an actual mobile browser/device emulator** — this was a Tailwind-breakpoint code review, not a driven test. Verify at real narrow widths (320px, 375px, 414px) before calling it done.

## 2026-07-20 (follow-up bug) — "Number of Questions" field truly not editable

User sent a screenshot (Topic-wise Setup page, no Unit selected yet): the "Number of Questions" box looked like a normal white input but literally could not be typed into. Real cause this time (different from the earlier onChange-clamping bug): the input had `disabled={maxAvailable === 0}` — and `maxAvailable` is 0 until a Unit+Topic (or Unit, or any topics in multiunit/custom) is actually selected. So on first load, before any selection, the field is genuinely HTML-disabled, but nothing in its styling signaled that, so it read as broken rather than as "pick a topic first."

**Fix:** removed the `disabled` attribute entirely — the field is now always editable, at any point, regardless of selection state. The Start button (`canStart = maxAvailable > 0 && ...`) is still what actually gates starting the quiz, so this doesn't let you start with a bogus count; it just stops the input itself from ever appearing broken. Also softened the onBlur clamp so that with no selection yet (`maxAvailable === 0`) it only enforces a minimum of 1, not an artificial max of 1 — so a typed value like "25" survives until a topic is actually picked, at which point the existing clamp-down effect (only shrinks the value if it now exceeds the real max) takes over correctly. Added a small hint line under the field ("Pehle upar selection karo, max yahan dikhega") for when max is still unknown.

## 2026-07-20 (deployed bug) — sql.js WASM 404 broke DB init (and therefore "Finish Quiz")

User hit "Quiz Khatam Karo" on the deployed Render site and nothing happened; DevTools console showed `sql-wasm-browser.wasm` 404ing, sql.js falling back to ArrayBuffer instantiation, that also failing, and an uncaught `RuntimeError: Aborted(both async and sync fetching of the wasm failed)`.

**Root cause:** `sql.js`'s `package.json` has a conditional export — `"browser": "./dist/sql-wasm-browser.js"` vs `"default": "./dist/sql-wasm.js"`. Vite's browser build resolves the `browser` condition, so the actual bundled code calls for `sql-wasm-browser.wasm` at runtime — but only `sql-wasm.wasm` had been manually copied into `public/` earlier (the wrong variant), so the real request 404'd. Since `saveAttempt()` (called from `Quiz.jsx`'s `handleSubmit`) awaits `getDb()` which awaits `initSqlJs(...)`, that promise never resolved — so the button didn't just fail to look right, it silently never finished its click handler. Same root cause explained both the WASM console errors and the seemingly-dead "Finish Quiz" button; wasn't two separate bugs.

**Fix:** stopped hand-copying a single wasm file and instead added `scripts/copy-sqljs-wasm.mjs`, wired up as `"postinstall"` in `package.json` — every `npm install` (including the one `RUN npm install` does inside the Docker build) now copies **every non-debug `.wasm` variant** (`sql-wasm.wasm` AND `sql-wasm-browser.wasm`) from `node_modules/sql.js/dist/` into `public/`. This makes it resolution-proof: whichever variant Vite happens to pick (dev vs. prod, or if sql.js's export conditions change in a future version) will already be present, instead of relying on knowing in advance which one is "the right one."

**Also clarified for the user:** History is saved for **every quiz mode** (Topic-wise, Unit-wise, Multi-Unit, Custom, and Practice Sets) — not Practice Sets only. `saveAttempt()` is called unconditionally from `Quiz.jsx`'s `handleSubmit` regardless of `state.mode`, so this was already correct; it just hadn't been visible before because the DB was silently failing to initialize.

## 2026-07-20 (Docker build failure #2) — postinstall fired before source was copied

The `postinstall` hook from the previous fix broke the Docker build itself: `Error: Cannot find module '/app/scripts/copy-sqljs-wasm.mjs'`. Cause: the Dockerfile copies only `package.json`/`package-lock.json` first (for layer-caching), runs `npm install` (which fires `postinstall` immediately), and only *then* runs `COPY . .` to bring in the rest of the source — so at the moment `postinstall` ran, `scripts/` didn't exist in the image yet.

**Fix:** renamed the hook from `postinstall` to `prebuild` (and added `predev` for local convenience) — npm's `pre<script>` convention runs it automatically right before `npm run build` / `npm run dev`, both of which only get invoked after `COPY . .` has already happened (in Docker) or after a normal git clone (locally). This sidesteps the install-vs-source-copy ordering problem entirely instead of fighting the Dockerfile's layer order. Verified locally by deleting `public/*.wasm` and confirming `npm run build` regenerates them via the `prebuild` step before `vite build` runs.

## 2026-07-20 (evening) — Complete syllabus swap: Lab Assistant (Science) exam replaces ITI Electronic Mechanic

**The ask:** Full data migration to a different exam: **Lab Assistant (Science)** instead of **ITI Electronic Mechanic / Radio & TV**. New syllabus: 3 subjects (Chemistry, Physics, Mathematics), not 16 trade units. 8,000 questions target (not 5,100). 50 practice sets (not 30). Difficulty: 11th/12th board level + GATE + JEE Mains mix (not pure ITI-level).

**What changed:**
- **Exam scope:** 27 units across 3 subjects (12 Chemistry + 7 Physics + 8 Mathematics), ~100 topics total (vs. 16 trade units + 3 general subjects / 19 groups / 170 topics before). Each topic: 80 questions (vs. 30).
- **Difficulty tier:** explicit 40%/40%/20% split (board/GATE/JEE Mains per topic) with PYQ web-search calibration. Difficulty increases substantially (GATE-level mechanics, calculus, kinetics). No more purely ITI-focused conceptual questions.
- **Numerical explanations:** a new strict requirement: every numerical/calculation question must show the full step-by-step worked solution (formula → substitution → steps → answer) in the explanation. This is crucial for 80-question topics where depth per question matters more.
- **Practice Set composition:** locked per-subject draw (60% Chemistry / 20% Physics / 20% Maths per set) because question bank is structured by subject ratio. Old practice sets drew uniformly random; new ones enforce the 60/20/20 split to match the exam's weighting.
- **Question bank:** migration from hardcoded manifest of 19 units to manifest of 27 units. All 170 ITI topic files deleted; 100 new Science topic files (structure: `Chemistry_Unit1_*/`, `Physics_Unit2_*/`, `Maths_Unit3_*/` instead of `Unit1_Analog.../`, `General_Chemistry/`). Files tagged with `subject` field for weighted sampling.
- **Generation process:** 32 parallel agents launched to generate 8,000 questions. Hit Anthropic session limit after ~1 file out of 100 completed; remaining 99 files + regeneration of the 1 partial file pending session-limit reset at 8:20pm IST.

**Code updates completed:**
- `GENERATION_SPEC.md`: Rule 0 (Hindi + English) unchanged; Rule 3b added (step-by-step numericals); Rule 5 added (difficulty mix); Rule 5b added (PYQ calibration without copying); question count per file changed 30 → 80.
- `public/questions/manifest.json`: full rebuild, 27 units / 100 topics / Chemistry+Physics+Maths subject split.
- `public/questions/` folder structure: deleted 170 ITI folders, created 27 new subject+unit folders.
- `src/data/questionBank.js`: QUESTIONS_PER_TOPIC = 80; added `sampleQuestionsBySubject()` and `preparePracticeSetQuestions()` for fixed 60/20/20 composition.
- `src/pages/Quiz.jsx`: updated to use `preparePracticeSetQuestions()` for practice-set mode (fixed 60/20/20).
- `src/pages/PracticeSets.jsx`: 50 sets (vs. 30), updated descriptive text.
- `src/App.jsx`: header text updated to "Lab Assistant (Science) Quiz".
- `src/pages/Home.jsx`: exam name, stats (100 topics / 8,000 questions) updated.
- `CLAUDE.md`: full rewrite to reflect new exam scope, 80 Q/topic, difficulty tiers, numerical-explanation requirement, 60/20/20 practice-set composition.
- `scripts/merge-questions.mjs`: now tags questions with `subject` field for sampling logic.

**Blockers:**
- **Session limit hit (resets 8:20pm IST):** 99/100 topic files still missing. 1 file partially done (2/80 questions). All app-code changes can be verified to compile once questions are done; no content-dependent code path is broken. Plan: after 8:20pm reset, re-launch generation agents for the 99 missing files + finish the partial file. Expected time-to-complete: ~1-2 hours parallel.

**Not yet done (pending content generation + verification):**
- Validate 100 JSON files (question count, structure, language adherence).
- Regenerate `all-questions.json` via merge script.
- Verify app compiles (`npm run build`).

## 2026-07-28 — Question bank fully completed (all 100 topics), placeholder content eliminated

Continuation of the previous entry's blocker: after several session-limit resets, wave-based parallel agent generation completed all 100 topic files (60 Chemistry + 20 Physics + 20 Mathematics). Along the way, an audit found that **73/100 topics contained placeholder/template content** (generic "विकल्प A: ... से संबंधित सही उत्तर" filler text) rather than real questions — not just the 1 partially-done file mentioned earlier. Recovery process used repeatedly across the day: re-audit actual files on disk (parse every topic file, check for the placeholder pattern, wrong question count, or skewed `correctIndex` distribution), then re-launch agents **only for files still broken** — never redo files that already validated. Several batches of this cycle were needed as agents kept hitting session/weekly API limits mid-generation.

A recurring secondary bug during this cleanup: many regenerated files came out with a **skewed `correctIndex` distribution** (e.g. 80/0/0/0, or all answers landing on option A) instead of the required even 20/20/20/20 split — traced to agents writing content with the correct answer always drafted first, without cycling position deliberately. Fixed with a small deterministic rebalancing script: for each question needing to move, swap the option at its current correct index with the option at the target index (`i % 4`), which relocates the correct answer without altering any option/explanation text. Applied repeatedly across dozens of files.

Final state, fully verified 2026-07-28: **all 100 topics present, valid JSON, Devanagari Hindi, exactly 80 questions each, exact 20/20/20/20 `correctIndex` distribution — 8,000 questions total.** `all-questions.json` regenerated, `npm run build` passes.

## 2026-08-02 — Practice Sets redesigned to fixed, non-overlapping content

**The ask:** user wanted Practice Sets to stop being "draw 100 fresh random questions every time" (the original 2026-07-20 design, see above) and instead be **fixed** — no question repeats across the 50 sets, and each set's identity is stable/permanent so it can be "completed" and tracked. This directly reversed the earlier documented decision ("don't reintroduce fixed pre-baked sets without re-confirming with the user") — the user did re-confirm, explicitly.

**What changed:**
- New one-time script `scripts/generate-practice-sets.mjs`: seeded/deterministic (mulberry32, seed=42) shuffle of the 8,000-question pool split by subject, sliced into 50×(60 Chem + 20 Phys + 20 Math) chunks with zero overlap (5,000 of 8,000 questions used; the rest simply unused). Output committed to `public/questions/practice-sets.json` as **question IDs only** (not full question objects) — smaller file, and immune to drift if a topic file's question text is edited later (the ID→content lookup happens at load time against the current `all-questions.json`).
- New `src/data/practiceSets.js`: `buildPracticeSetQuestions(setNumber)` looks up a set's 100 IDs, shuffles order + each question's options fresh every play (feels non-stale even though content is fixed). A separate `loadPracticeSetForExport(setNumber)` returns the same 100 questions in stable (unshuffled) order, added later for PDF export consistency.
- `attempts` table gained a nullable `set_number INTEGER` column (migrated via an idempotent `ALTER TABLE ... ADD COLUMN` check in `sqlite.js`, since `CREATE TABLE IF NOT EXISTS` doesn't add columns to an already-existing persisted table). Existing pre-migration history rows just have `set_number = NULL` forever — acceptable, no backfill attempted or possible (old snapshots don't correspond to any of the new fixed sets).
- "Completed" badge: `getCompletedPracticeSetNumbers()` in `historyService.js` (`SELECT DISTINCT set_number ... WHERE mode='practiceset'`) — a green ✓ shown on `PracticeSets.jsx`'s grid for any set with ≥1 submitted attempt. Per user's explicit answer: **submitting counts as complete regardless of score**, and retrying doesn't un-complete a set — it just adds another history row (multiple retries, multiple history entries, exactly as the original History design already supported).
- Retry model decision: kept the existing snapshot-based retry (`previousAttemptId` → reshuffle the previous attempt's saved question snapshot) rather than switching to re-fetch-by-set-number. Reasoning: the snapshot approach is immune to `practice-sets.json` ever being regenerated with a different seed/composition later — an old attempt's retry stays self-contained.
- **Bug fix, unrelated to the fixed-sets work but found while touching this code:** `History.jsx`'s Retry button didn't set `previousAttemptId` (only `Review.jsx`'s did), so retrying a practice-set attempt from the History list — as opposed to from its Review page — silently did a fresh random draw instead of reshuffling the same set. Fixed to match `Review.jsx`'s behavior.

## 2026-08-02 — Back button on every page + mobile responsiveness pass

Added a shared `BackButton` component (`src/components/BackButton.jsx`, `navigate(-1)` with a Home fallback) to every page except Home (Setup, PracticeSets, Quiz, Review, History). Also revisited mobile responsiveness: `PracticeSets.jsx`'s set-picker grid changed from `grid-cols-4` (mobile) to `grid-cols-3`, since 4 columns made buttons too cramped on narrow phones (320-375px); scales up through `sm:5 → md:6 → lg:8` on larger screens.

## 2026-08-02 — No-repeat question tracking for Topic/Unit/Multi-Unit/Custom modes

**The ask:** user wanted every quiz across these 4 modes to avoid repeating questions the user has already seen, within the same exact scope, until the scope's pool is exhausted — then cycle. Clarified via follow-up questions: tracking is **siloed per mode** (Topic-wise tracking for topic X is independent of Custom-mode tracking that happens to select only topic X, even though the underlying question pool is identical) and **per exact selection** (order-independent — selecting units A+B is the same scope as B+A). On exhaustion (or when too few unseen questions remain to satisfy the requested count), the scope's tracking resets and the cycle restarts, per the user's explicit choice.

**Implementation:** new `src/db/seenTracker.js`, storing seen-IDs in a **plain idb-keyval key** (`quizAppSeenTracker`), deliberately NOT a new sql.js table — this is disposable/resettable cursor state, not permanent audit history, and doesn't belong in the `attempts` table's export/import cycle. `buildScopeKey(mode, topicRefs)` derives a deterministic key (e.g. `topic::ionic_bonding`, `multiunit::chem_u1,chem_u2`) by sorting the relevant ID field (topicId for topic/custom modes, unitId for unit/multiunit modes) before joining — this guarantees order-independence and per-mode siloing in one function. `sampleSeenAware()` excludes seen IDs from the draw unless doing so would leave fewer than the requested count (or the scope is fully exhausted), in which case it resets that scope's tracking first. Defensively filters stored seen-IDs against the *current* pool before deciding exhaustion, so a topic file edited later (fewer questions) can't wrongly under- or over-count. Wired into `Quiz.jsx`: the scope key used for a quiz is remembered in a ref, and `markSeen()` is called after `saveAttempt()` on submit. Practice Sets are completely untouched (different code path, gated by the existing `mode === 'practiceset'` branch).

## 2026-08-02 — Duplicate-question bug found and fixed in 5 topic files

While answering a user question about how many *unique* questions exist per topic, a scan (`question.trim()` text-equality across each topic's 80 questions) revealed that **5 topics had only 10 genuinely distinct questions**, each repeated 8 times with reordered options and different IDs to pad out to 80: `atomic_structure_models`, `wave_mechanical_model`, `quantum_numbers_orbitals` (Chemistry Unit 1), `solutions_concentration`, `vapour_pressure_raoults_law` (Chemistry Unit 2) — all from the earliest generation batch (2026-07-20/21). This slipped past all earlier verification because those checks validated question *count* and JSON *validity*, but never checked for duplicate *question text*.

**Fix:** for each of the 5 files, kept questions 1–10 (fixing a couple of pre-existing math bugs found along the way — e.g. one explanation's own calculation didn't match its marked `correctIndex`), and replaced questions 11–80 with 70 brand-new, genuinely distinct questions covering different sub-concepts/numericals within the same topic. Re-verified all 100 topics (not just these 5) for duplicate text — confirmed 100/100 now have 80 genuinely unique questions each, with the required 20/20/20/20 `correctIndex` distribution intact. **Lesson for future audits:** always check for exact-duplicate question text specifically — count and JSON-validity checks alone can miss this class of bug.

## 2026-08-02 — Two separate local repos: this one (Kundan Bhaiya's) and a parallel one (Pallawi Di's)

Noting for future sessions: there is a **second, separate local checkout** of a near-identical quiz app at `C:\Users\ACER\Downloads\quiz-ITI`, belonging to a different person (Pallawi Di), with its own GitHub remote (`github.com/Prabhat9801/quiz-ITI.git` — note: different from this repo's remote, `github.com/Prabhat9801/kundan_quiz.git`). The two are not the same repo and must not be conflated when committing/pushing — always check the current working directory before any git action. Pallawi's repo has diverged in places (e.g. it was built around 30 topics/170-questions ITI-trade content originally, then later also added fixed Practice Sets + a PDF export feature — see next entry) — don't assume feature parity or identical file structure between the two without checking.

## 2026-08-02 — PDF export ported from Pallawi Di's repo

**The ask:** port the Practice Set / attempt-review PDF export feature that exists in Pallawi Di's repo into this one.

**What was ported (from `C:\Users\ACER\Downloads\quiz-ITI`, verbatim except one addition):**
- `jspdf` (`^4.2.1`) added as a dependency.
- `public/fonts/NotoSansDevanagari.ttf` copied over, plus the `@font-face` block in `index.css` (also added `font-family: "Noto Sans Devanagari"` to the existing `.quiz-text` rule, matching Pallawi's version, so on-screen quiz text uses the same self-hosted font as the PDF renderer for visual consistency).
- `src/pdf/practiceSetPdf.js` copied as-is — fully self-contained aside from the `jspdf` import; no adaptation needed since Kundan's question/attempt data shapes (`{question, options[4], correctIndex, explanation}` and `attempt.questions` with `userAnswer`) already matched Pallawi's exactly.
- **Why canvas-rendered, not native PDF text (carried over from Pallawi's design):** jsPDF's built-in text rendering doesn't correctly shape Devanagari (conjunct consonants, matra reordering). Each page is drawn to an offscreen `<canvas>` first (using the browser's own text-shaping engine via the self-hosted font), then embedded into the PDF as a JPEG image. Trade-off, accepted: **the PDF text is a raster image, not selectable/searchable/copyable.**
- `PracticeSets.jsx`: added a "PDF Download" section (2 buttons — Worksheet PDF, Answer Key PDF) inside each set's existing config panel, calling `loadPracticeSetForExport(setNumber)` (a new addition — see below) then the corresponding `downloadPracticeSet*Pdf` function.
- `Review.jsx`: added a "📄 Download PDF" button next to Retry/Home, calling `downloadAttemptReviewPdf(attempt.scope_label, attempt.questions)` — works for any mode's completed attempt, not just Practice Sets, since it's driven by the already-saved history snapshot.
- **One addition beyond a straight port:** `src/data/practiceSets.js` gained `loadPracticeSetForExport(setNumber)`, returning a fixed set's 100 questions in **stable (unshuffled) order** — needed because Kundan's existing `buildPracticeSetQuestions()` (used for on-screen play) always shuffles question order + options fresh per call, which would make every PDF download of "Set N" produce a different-looking worksheet. Pallawi's repo didn't need an equivalent function because her practice sets were pre-shuffled once at generation time and read back verbatim for both play and PDF; Kundan's design shuffles at *read* time instead, so the export path needed its own stable loader.

Verified: `npm run build` succeeds (bundle size grew — jsPDF pulls in `html2canvas`/`purify` as sub-dependencies — flagged as a pre-existing size-warning, not a functional issue), font copies correctly into `dist/fonts/`.
- Test in browser (though code is correct, want to confirm no missed imports / type errors).

## 2026-12-23 — Syllabus-coverage quality pass (branch feature/syllabus-coverage-quality)

**Scope (verified against manifest and topic files):** 27 units (Chemistry chem_u1–u12, Physics phy_u1–u7, Mathematics math_u1–u8), **101 topics**, **11,579 questions**: Chemistry 6,972 (61 topics), Physics 2,301 (20), Mathematics 2,306 (20). 8,029 are original `_qN` questions and 3,550 are new `_nN` questions.

**Why:** the earlier bank had answer-position skew, correct options that were giveaways by being the longest, explanations that referred to option letters, and some wrong answer keys. Coverage was also thin for many syllabus topics. This pass added questions and fixed quality issues together.

**Quality rules adopted (apply to new and fixed questions):**
- Exactly 4 options per question.
- The correct option must not be the strictly longest option. Target ≤25% of a topic's questions, most topics ≤10%. Fix by lengthening distractors or shortening the correct option.
- Correct-answer position spread of 22–28% per index. This cannot hold for small topic counts, so it is aimed at the whole bank.
- No option letters or ordinals (A/B/C/D, "पहला विकल्प") in explanations.
- Devanagari Hindi with English technical terms for new questions. Technical terms are not translated.
- Numericals recomputed, with step-by-step solutions in explanations.
- Factual errors in existing questions fixed by patch.

**Merge method:** new questions use `_nN` ids. Re-merging replaces existing `_nN` questions and keeps `_qN` questions. Patches are applied to `_qN` ids by id. `public/questions/all-questions.json` is regenerated with `node scripts/merge-questions.mjs` after any topic change. The staging and merge script is kept in the scratch directory, not in the repo.

**Maths:** 20 topics received new questions (26–45 each). The distinct-angle limit was reached for these topics, so they fall short of the 80–140 target. Accepted for now; more angles would need a new source.

**Measured result (not yet at target):** the correct option is strictly longest in 35.3% of all questions (target ≤25%). Answer positions are 24–27% per index overall. One question (`electrolytic_conduction`, `chem_electrolytic_conduction_q53`) has 2 options and still needs fixing.

**Status at time of writing:**
- Fix pass applied to all topics with staged output, except `laser_properties_applications` and `optical_fiber`. Both are pending: their fixed output is staged but not merged.
- Physics and Chemistry: most topics have the fix pass applied.
- Known open items: `nucleophilic_addition_reactions` is NOT merged (new stems duplicate existing `_q81`–`_q142`; the file still holds 62 `_n` questions from an earlier merge; decision pending). Chemistry Unit 1 mixes Devanagari and Latin Hinglish (style decision pending). Some replaced questions have tags that no longer match content (rename pending). Some existing `_q` questions still have wrong answer keys and garbled text. Physics and Maths topics are below count targets.
- Unit Practice Sets: added on this branch (being ported in the same session). `public/questions/unit-practice-sets/index.json` and `scripts/generate-unit-practice-sets.mjs` exist at time of writing. Per-unit completeness not re-verified in this docs pass. The directory was not present at an earlier check in the same session.

**Git:** work is on `feature/syllabus-coverage-quality` (HEAD before this docs update: `712ee88`). This entry's doc edits are uncommitted; the coordinator commits them. Nothing has been merged to `main`.

## 2026-12-24 — Devanagari Hindi language pass (Kundan bhaiya's request)

**Requirement (relayed from Kundan bhaiya):** question, options and explanation should be Devanagari Hindi. Technical terms (transistor, forward bias, pH, Nernst equation, H2SO4, mA) stay in English inside the Hindi sentence and are not translated. Some plain English words are acceptable; full 100% Hindi is not required. Roman-script Hinglish ("mein", "hai", "hota", "kya", "aur", "ke", "ka") is not acceptable.

**Measured before the pass:** about 2,730 questions across 75 topics had Roman-script Hinglish or English in the stem, options or explanation. Note: an earlier count of 7,105 was run against the wrong repo (quiz-ITI) and must be ignored.

**What was done:** the flagged questions were rewritten topic by topic (subagents wrote patch files; a validator then applied them). Each patch keeps the question id and correctIndex. Explanations no longer refer to options by letter or position. Where an original keyed answer or number was wrong, the stem or option text was changed so the keyed option is correct (the correctIndex was not changed). A second round fixed the remaining Roman Hindi words.

**Result:** 11,584 questions (unchanged count). 0 duplicate ids, 0 option sets with duplicates, 0 stems without Devanagari, answer-index shares 24.7–25.2%. The correct option is strictly the longest in 527 questions (about 4.5%). 3 math explanations still have a formula token `ye^(...)` that the Hinglish check flags; this is a math notation, not Hinglish. Counts updated: Chemistry 6,968, Physics 2,319, Maths 2,297.

**Known items to spot-check (answers or numbers were changed in the rewrite):** lpg_cng_biogas, ionic_bonding, covalent_coordinate_bonding, water_treatment_softening, edta_hardness_method, electrolytic_conduction, Chemistry Unit2 molecular mass / vant Hoff, and Physics units_measurement_errors q64 (0.55 g, 2 m, 0.011 kJ; the percentage error looks inconsistent and still needs a check).

**Merge method:** patches were applied by id; the merge script is kept in the scratchpad (not in the repo). `node scripts/merge-questions.mjs` and `node scripts/generate-unit-practice-sets.mjs` were re-run after the change.

## 2026-12-24 (later) — Reduce English; actual Hindi with only technical terms in English

**Request:** the bank was still too English-heavy. Sentences, options and explanations should be actual Hindi (Devanagari); only technical terms (and formulas, units, acronyms) stay in English.

**Measured (heuristic: share of plain 3+ letter Latin words per question, all-caps acronyms excluded; technical terms are counted, so the number is an upper bound):**
- Before: 1,960 questions at 40%+ English words; 7,167 at 25%+.
- After the pass: 221 questions at 40%+; 5,805 in the 25–40% band; 1,348 below 10%; 4,210 in 10–25%.

**What was done:** the 1,960 most English-heavy questions were rewritten (question, options, explanation) by parallel subagents; patches were validated by the same script as before (ids, correctIndex, 4 unique options, no Roman Hindi, no option references, correct option not strictly the longest) and applied by id. A fix for the Chemistry CNG question (`chem_lpg_cng_biogas_q2`) was applied by swapping options 0 and 1 (the old key pointed at "Compressed Nitrogen Gas").

**Known problems to audit (pre-existing, not caused by this pass):** some questions have garbled or factually wrong options (example: strong electrolyte molar conductivity trend). Some rewritten sentences may have small Hindi gender or case slips. Physics `newtons_laws_momentum` q38, q56, q63, q66, q71 had numbers changed so the keyed option is correct. The remaining 221 high-English questions are mostly formula or chemical-name options.

## 2026-12-24 — Accuracy audit pass

32 agents reviewed all 11,584 questions (per topic) for factual errors, wrong keys, garbled stems/options, option-letter references in explanations. 1,349 fixes proposed, 1,342 applied (96 re-keys, where the keyed answer was wrong). 7 rejected by validator (key changed without REKEY marker: alkane_synthesis q61, covalent_coordinate_bonding q70, le_chateliers_principle q60, circular_rotational_motion q68, work_energy_power q37; option refs: vectors_matrices_determinants q66, q69) and left unchanged. 89 questions were flagged "unsure" by agents and left as is. Post-audit: 0 dup ids, answer shares 25.2/25.1/24.9/24.8%, correct-is-longest 413, build OK. Numbers rewritten by agents (e.g. Physics newtons_laws, viscosity) merit human spot-check.

## 2026-12-24 — Longest-correct-option bias removed

413 questions where the correct option was strictly the longest were rewritten (distractors made more detailed, a few correct options trimmed; correctIndex unchanged). Result: correct-is-longest = 0, answer shares 25.2/25.1/24.9/24.8%, 0 dup ids. Some numeric answers now have mixed number formats among options; spot-check welcome.
