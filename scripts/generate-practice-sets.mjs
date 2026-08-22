// Generates public/questions/practice-sets.json: a set of FIXED practice sets, each with a
// fixed list of unique question IDs, zero overlap across all sets.
//
// DELIBERATE DEVIATION from kundan_quiz: that app has a fixed 8,000-question bank, so it hardcodes
// exactly 50 sets of 100 questions (60/20/20 Chemistry/Physics/Maths). This app's bank is much
// smaller and still growing (other agents/scripts add topic files over time), so the set COUNT
// and SIZE here are computed dynamically from however many questions currently exist in
// all-questions.json, rather than hardcoded. If the bank is too small for even one full set,
// this script writes an empty `sets: []` (PracticeSets.jsx degrades gracefully for that case)
// instead of throwing.
//
// Run (or re-run) whenever all-questions.json changes and you want practice sets regenerated:
// `node scripts/generate-practice-sets.mjs`
// Uses a seeded PRNG so re-running with the same seed reproduces the same output.
import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const questionsDir = path.join(__dirname, '..', 'public', 'questions')

const SEED = 42
const QUESTIONS_PER_SET = 50
const MAX_SETS = 40 // sanity cap even if the bank eventually grows very large

// mulberry32 seeded PRNG
function makeRng(seed) {
  let a = seed
  return function rng() {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function seededShuffle(arr, rng) {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

async function main() {
  const raw = await readFile(path.join(questionsDir, 'all-questions.json'), 'utf-8')
  const allQuestions = JSON.parse(raw)

  const totalSets = Math.min(MAX_SETS, Math.floor(allQuestions.length / QUESTIONS_PER_SET))

  if (totalSets === 0) {
    const output = { generatedAt: new Date().toISOString(), seed: SEED, questionsPerSet: QUESTIONS_PER_SET, sets: [] }
    await writeFile(path.join(questionsDir, 'practice-sets.json'), JSON.stringify(output), 'utf-8')
    console.log(
      `Only ${allQuestions.length} questions available (need >= ${QUESTIONS_PER_SET} for one set) - wrote 0 practice sets.`
    )
    return
  }

  const rng = makeRng(SEED)
  const shuffledIds = seededShuffle(allQuestions.map((q) => q.id), rng)

  const sets = []
  for (let i = 0; i < totalSets; i++) {
    const setNumber = i + 1
    const start = i * QUESTIONS_PER_SET
    const questionIds = shuffledIds.slice(start, start + QUESTIONS_PER_SET)
    sets.push({ setNumber, questionIds })
  }

  // Sanity checks: exact size per set, and zero overlap across all sets.
  const seen = new Set()
  for (const set of sets) {
    if (set.questionIds.length !== QUESTIONS_PER_SET) {
      throw new Error(`Set ${set.setNumber} has ${set.questionIds.length} ids, expected ${QUESTIONS_PER_SET}`)
    }
    for (const id of set.questionIds) {
      if (seen.has(id)) throw new Error(`Duplicate id ${id} found in set ${set.setNumber}`)
      seen.add(id)
    }
  }

  const output = {
    generatedAt: new Date().toISOString(),
    seed: SEED,
    questionsPerSet: QUESTIONS_PER_SET,
    sets,
  }

  const outPath = path.join(questionsDir, 'practice-sets.json')
  await writeFile(outPath, JSON.stringify(output), 'utf-8')
  console.log(
    `Generated ${totalSets} practice sets (${QUESTIONS_PER_SET} questions each, zero overlap) from ${allQuestions.length} total questions -> ${outPath}`
  )
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
