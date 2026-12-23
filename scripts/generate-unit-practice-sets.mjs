// Generates FIXED "Unit Practice Sets" for every unit in public/questions/manifest.json
// (Chemistry, Physics and Mathematics units alike) — one set of questions per group of whole
// topics within a single unit, packed to ~100 questions per set (a topic is never split across
// two sets). Playing all of a unit's sets covers every question that exists for every topic in
// that unit.
//
// Sets are deterministic: no randomness, they simply read whatever is currently in each topic
// file, in manifest order. Re-run this whenever a topic file changes:
//   node scripts/generate-unit-practice-sets.mjs
//
// Output:
//   public/questions/unit-practice-sets/index.json
//   public/questions/unit-practice-sets/<unitId>/set-NN.json
import { readFile, writeFile, mkdir, rm } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const questionsDir = path.join(__dirname, '..', 'public', 'questions')
const outDir = path.join(questionsDir, 'unit-practice-sets')

const SET_SIZE = 100

async function loadTopicPool(unit, topic) {
  const filePath = path.join(questionsDir, unit.folder, topic.file)
  const data = JSON.parse(await readFile(filePath, 'utf-8'))
  const questions = data.questions.map((q) => ({
    ...q,
    unitId: unit.id,
    unitName: unit.name,
    topicId: topic.id,
    topicName: topic.name,
  }))
  return { topicId: topic.id, topicName: topic.name, questions }
}

/**
 * Greedily packs whole topic pools (in manifest order) into sets of about SET_SIZE questions.
 * A topic is NEVER split across sets. A topic whose pool alone exceeds SET_SIZE becomes its own
 * set (so that set may be larger than SET_SIZE) rather than being cut in two.
 */
function packIntoSets(topicPools) {
  const sets = []
  let current = { topics: [], questions: [] }

  function flush() {
    if (current.questions.length > 0) {
      sets.push(current)
      current = { topics: [], questions: [] }
    }
  }

  for (const pool of topicPools) {
    if (pool.questions.length > SET_SIZE) {
      flush()
      sets.push({
        topics: [{ topicId: pool.topicId, topicName: pool.topicName }],
        questions: [...pool.questions],
      })
      continue
    }
    if (current.questions.length + pool.questions.length > SET_SIZE) flush()
    current.topics.push({ topicId: pool.topicId, topicName: pool.topicName })
    current.questions.push(...pool.questions)
  }
  flush()
  return sets
}

async function main() {
  const manifest = JSON.parse(await readFile(path.join(questionsDir, 'manifest.json'), 'utf-8'))

  await rm(outDir, { recursive: true, force: true })
  await mkdir(outDir, { recursive: true })

  const indexUnits = []

  for (const unit of manifest.units) {
    const unitDir = path.join(outDir, unit.id)
    await mkdir(unitDir, { recursive: true })

    const topicPools = []
    for (const topic of unit.topics) {
      topicPools.push(await loadTopicPool(unit, topic))
    }

    const sets = packIntoSets(topicPools)

    // Guard: no question id may appear twice within a unit.
    const seenIds = new Set()
    for (const pool of topicPools) {
      for (const q of pool.questions) {
        if (seenIds.has(q.id)) throw new Error(`Duplicate question id ${q.id} in unit ${unit.id}`)
        seenIds.add(q.id)
      }
    }

    const setIndex = []
    for (let i = 0; i < sets.length; i++) {
      const setNumber = i + 1
      const fileName = `set-${String(setNumber).padStart(2, '0')}.json`
      const payload = {
        unitId: unit.id,
        unitName: unit.name,
        setNumber,
        topics: sets[i].topics,
        questions: sets[i].questions,
      }
      await writeFile(path.join(unitDir, fileName), JSON.stringify(payload), 'utf-8')
      setIndex.push({
        setNumber,
        file: fileName,
        questionCount: sets[i].questions.length,
        topics: sets[i].topics,
      })
    }

    const totalQuestions = topicPools.reduce((sum, p) => sum + p.questions.length, 0)
    const setQuestionSum = setIndex.reduce((sum, s) => sum + s.questionCount, 0)
    if (setQuestionSum !== totalQuestions) {
      throw new Error(`Unit ${unit.id}: sets hold ${setQuestionSum} questions, expected ${totalQuestions}`)
    }

    indexUnits.push({
      unitId: unit.id,
      subject: unit.subject,
      unitName: unit.name,
      folder: unit.folder,
      totalQuestions,
      totalSets: setIndex.length,
      sets: setIndex,
    })

    console.log(`${unit.id} (${unit.name}): ${totalQuestions} questions -> ${setIndex.length} sets`)
  }

  await writeFile(
    path.join(outDir, 'index.json'),
    JSON.stringify({ questionsPerSet: SET_SIZE, units: indexUnits }),
    'utf-8'
  )

  console.log(`\nGenerated Unit Practice Sets -> ${outDir}`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
