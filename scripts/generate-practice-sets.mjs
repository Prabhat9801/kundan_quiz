// Generates public/questions/practice-sets.json: 50 FIXED practice sets, each with
// 100 unique question IDs (60 Chemistry + 20 Physics + 20 Mathematics), zero overlap
// across all 50 sets. Run ONCE (or whenever all-questions.json changes and you want to
// regenerate): `node scripts/generate-practice-sets.mjs`
// Uses a seeded PRNG so re-running with the same seed reproduces the same output.
import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const questionsDir = path.join(__dirname, '..', 'public', 'questions')

const SEED = 42
const TOTAL_SETS = 50
const COMPOSITION = { Chemistry: 60, Physics: 20, Mathematics: 20 }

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

  const rng = makeRng(SEED)
  const idsBySubject = {}
  for (const subject of Object.keys(COMPOSITION)) {
    const ids = allQuestions.filter((q) => q.subject === subject).map((q) => q.id)
    idsBySubject[subject] = seededShuffle(ids, rng)
  }

  const sets = []
  for (let i = 0; i < TOTAL_SETS; i++) {
    const setNumber = i + 1
    const questionIds = []
    for (const [subject, countPerSet] of Object.entries(COMPOSITION)) {
      const start = i * countPerSet
      const chunk = idsBySubject[subject].slice(start, start + countPerSet)
      if (chunk.length !== countPerSet) {
        throw new Error(
          `Set ${setNumber}: expected ${countPerSet} ${subject} ids, got ${chunk.length} (pool too small)`
        )
      }
      questionIds.push(...chunk)
    }
    sets.push({ setNumber, questionIds })
  }

  // Sanity checks: exact composition per set, and zero overlap across all sets.
  const seen = new Set()
  for (const set of sets) {
    if (set.questionIds.length !== 100) {
      throw new Error(`Set ${set.setNumber} has ${set.questionIds.length} ids, expected 100`)
    }
    for (const id of set.questionIds) {
      if (seen.has(id)) throw new Error(`Duplicate id ${id} found in set ${set.setNumber}`)
      seen.add(id)
    }
  }
  if (seen.size !== TOTAL_SETS * 100) {
    throw new Error(`Expected ${TOTAL_SETS * 100} unique ids total, got ${seen.size}`)
  }

  const output = {
    generatedAt: new Date().toISOString(),
    seed: SEED,
    sets,
  }

  const outPath = path.join(questionsDir, 'practice-sets.json')
  await writeFile(outPath, JSON.stringify(output), 'utf-8')
  console.log(
    `Generated ${TOTAL_SETS} practice sets (100 questions each, 60/20/20 Chem/Phys/Math, zero overlap) -> ${outPath}`
  )
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
