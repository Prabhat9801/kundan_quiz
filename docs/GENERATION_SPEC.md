# Question Generation Spec (STRICT — follow exactly)

> **2026-07-20 revision:** this spec now targets the **Lab Assistant (Science)** exam (Chemistry / Physics / Mathematics), replacing the earlier ITI Electronic Mechanic trade spec. Difficulty spread, question count/topic, and the PYQ-research + step-by-step-numerical rules below are new/changed — everything else carries over unchanged.

## Output format
Each topic = ONE JSON file. The file is a JSON object:

```json
{
  "unit": "chem_u1",
  "unitName": "Atomic Structure and Chemical Bonding",
  "topic": "hybridization_geometry",
  "topicName": "Hybridization and Molecular Geometry",
  "questions": [
    {
      "id": "chem_hybridization_geometry_q1",
      "question": "CH4 molecule me carbon atom ka hybridization state kya hota hai aur uske corresponding molecular geometry kya hai?",
      "options": [
        "sp3, tetrahedral",
        "sp2, trigonal planar",
        "sp, linear",
        "sp3d, trigonal bipyramidal"
      ],
      "correctIndex": 0,
      "explanation": "Carbon apne 4 valence electrons se 4 sigma bonds banata hai (4 H atoms ke saath), isliye ek s aur teen p orbitals mix hokar 4 equivalent sp3 hybrid orbitals banate hain jo tetrahedral geometry (109.5° bond angle) deta hai. Option B (sp2) 3 bonds + 1 pi bond wale system (jaise BF3/ethylene) ke liye hota hai, option C (sp) sirf 2 sigma bonds wale linear molecules (jaise CO2) ke liye hota hai, aur option D (sp3d) 5 bonding pairs wale molecules (jaise PCl5) ke liye hota hai — CH4 me na extra pi bond hai na extra lone pair/bond, isliye ye teen options fit nahi karte."
    }
  ]
}
```

## Rules

0. **LANGUAGE (MOST IMPORTANT):** Write the `question`, all `options`, and the `explanation` in **Devanagari Hindi** (proper हिंदी sentences), but keep ALL technical terms in **English** embedded inside the Hindi sentence — e.g. hybridization, electrolyte, capacitor, Reynolds number, eigenvalue, differential equation, oxidation. Do NOT translate technical terms into Hindi. Element/compound names stay in English with standard symbols/formulas — e.g. Sodium (Na), CaCO3, H2SO4. For Maths/Physics/Chemistry numericals: keep numbers, units and formulas as-is (English/standard notation), only write the sentence wording in Hindi. Options that are pure technical phrases/numbers/formulas can stay in English; connecting words in Hindi.

1. Exactly 4 options per question. `correctIndex` is 0-3 (the index of the correct option).

2. Vary the position of the correct answer across questions (do NOT always put it at index 0). Spread correct answers roughly evenly across 0,1,2,3.

3. `explanation` MUST explain (a) why the correct option is right AND (b) briefly why the other options are wrong/what they actually refer to.

   **3b. Numerical questions — step-by-step solution (applies whenever the question involves a calculation: Physics numericals, Maths problems, Chemistry numericals like pH/pOH, colligative properties, electrochemistry Nernst/Faraday calculations, rate-constant/half-life calculations, etc.):** the `explanation` must show the **full worked solution step by step** — the formula used, values substituted, intermediate arithmetic, and the final answer — not just a one-line justification. After the worked solution, still briefly note why the other three options are wrong (e.g. a common calculation mistake that produces that wrong option, so the distractors feel earned rather than random). These explanations will naturally run longer than conceptual ones — that's expected and correct.

4. `id` format: `<subject>_<topic_id>_q<N>` using subject prefixes **`chem_`**, **`phy_`**, **`math_`** (e.g. `chem_hybridization_geometry_q1`, `phy_photoelectric_effect_q7`, `math_limits_continuity_q15`).

5. **Difficulty — mixed spread across THREE levels within every topic file, not a single fixed difficulty:**
   - **~40% at 11th/12th board level (NCERT+):** solid conceptual/applied board-exam-style questions — accurate, non-trivial, but standard board difficulty.
   - **~40% at GATE exam level:** multi-concept, applied, numerical-heavy — GATE-style means combining two related formulas/ideas is fine, but stay strictly within this topic's syllabus scope.
   - **~20% JEE Mains style (NOT JEE Advanced):** sharper single-concept numericals with tighter option spacing/distractors. Do NOT push into JEE Advanced territory — no multi-correct options, no assertion-reason format, no heavily-integrated multi-topic problems.
   - Numericals should be a substantial share overall, especially for Physics and Mathematics, and for numerical-heavy Chemistry topics (equilibrium, kinetics, electrochemistry, solutions, gas laws).
   - Avoid trivial one-liners and avoid trick/ambiguous wording. No duplicate questions within a file.

   **5b. Research real PYQs before writing (NEW):** before generating a topic's questions, search the internet for actual **GATE** and **JEE Mains** previous-year questions (and, where useful, 11th/12th board exam questions) on this exact topic. Use these only to calibrate authentic **phrasing style, typical numerical setups, common distractor patterns, and realistic difficulty** — do **NOT** copy any PYQ verbatim (exact wording, exact numbers, or exact option set). Every question in the output must be an original question you wrote, just informed by what real exam questions in this topic actually look like.

6. Questions must be self-contained (no "refer to figure/diagram"). Numerical questions must be solvable from the text (give all needed values/constants inline; e.g. state R, Faraday constant, etc. explicitly if the calculation needs them).

7. Generate **80 questions per topic file** unless told otherwise.

8. Valid JSON only (double quotes, no trailing commas, escape any inner quotes, escape literal newlines inside strings as `\n`). No markdown, no comments inside the JSON file.

9. Keep questions strictly within the topic's scope as described in the syllabus (`docs/syllabus.txt`). No duplicate questions across the 80 in one file — vary the specific numbers/scenarios/angle even when revisiting the same sub-concept.
