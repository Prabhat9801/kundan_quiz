import { qurl } from './qurl'
/** Number of questions in a topic, read from manifest.json (kept current by scripts/merge-questions.mjs). */
export function topicQuestionCount(topic) {
  return topic?.count ?? 0
}

let manifestPromise = null
let allQuestionsPromise = null
const topicFileCache = new Map()

export function loadManifest() {
  if (!manifestPromise) {
    manifestPromise = fetch(qurl('/questions/manifest.json')).then((r) => r.json())
  }
  return manifestPromise
}

export async function getUnits() {
  const manifest = await loadManifest()
  return manifest.units
}

export async function getUnitById(unitId) {
  const units = await getUnits()
  return units.find((u) => u.id === unitId) ?? null
}

/** Full pool of all 8,000 questions, each tagged with unitId/unitName/topicId/topicName/subject. Cached after first fetch. */
export function loadAllQuestions() {
  if (!allQuestionsPromise) {
    allQuestionsPromise = fetch(qurl('/questions/all-questions.json')).then((r) => r.json())
  }
  return allQuestionsPromise
}

/**
 * Samples questions from `pool` with a fixed per-subject composition, e.g. { Chemistry: 60, Physics: 20, Mathematics: 20 }.
 * Each subject is sampled independently from its own slice of the pool, then the result is shuffled together.
 * Used by Practice Sets, where every set must be 60 Chemistry + 20 Physics + 20 Mathematics regardless of topic selection.
 */
export function sampleQuestionsBySubject(pool, subjectCounts) {
  const bySubject = new Map()
  for (const q of pool) {
    if (!bySubject.has(q.subject)) bySubject.set(q.subject, [])
    bySubject.get(q.subject).push(q)
  }
  const picked = []
  for (const [subject, count] of Object.entries(subjectCounts)) {
    picked.push(...sampleQuestions(bySubject.get(subject) ?? [], count))
  }
  return shuffle(picked)
}

/** Loads one topic's 30 questions, tagged with unit/topic metadata. Cached per file. */
export async function loadTopicQuestions(unit, topic) {
  const cacheKey = `${unit.folder}/${topic.file}`
  if (topicFileCache.has(cacheKey)) return topicFileCache.get(cacheKey)

  const data = await fetch(qurl(`/questions/${unit.folder}/${topic.file}`)).then((r) => r.json())
  const tagged = data.questions.map((q) => ({
    ...q,
    unitId: unit.id,
    unitName: unit.name,
    topicId: topic.id,
    topicName: topic.name,
  }))
  topicFileCache.set(cacheKey, tagged)
  return tagged
}

/**
 * Loads and merges questions for a list of topic refs.
 * @param {Array<{unitId, unitName, folder, topicId, topicName, file}>} topicRefs
 */
export async function loadQuestionsForTopics(topicRefs) {
  const groups = await Promise.all(
    topicRefs.map((ref) =>
      loadTopicQuestions(
        { id: ref.unitId, name: ref.unitName, folder: ref.folder },
        { id: ref.topicId, name: ref.topicName, file: ref.file }
      )
    )
  )
  return groups.flat()
}

export function shuffle(array) {
  const result = [...array]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

/** Picks `count` random questions from `pool` (or all of it, shuffled, if pool is smaller). */
export function sampleQuestions(pool, count) {
  return shuffle(pool).slice(0, Math.min(count, pool.length))
}

/** Returns a copy of the question with its options shuffled and correctIndex remapped. */
export function shuffleQuestionOptions(question) {
  const order = shuffle([0, 1, 2, 3])
  const options = order.map((i) => question.options[i])
  const correctIndex = order.indexOf(question.correctIndex)
  return { ...question, options, correctIndex }
}

/** Prepares a quiz-ready set: sample `count` questions, then shuffle each one's option order. */
export function prepareQuizQuestions(pool, count) {
  return sampleQuestions(pool, count).map(shuffleQuestionOptions)
}

/**
 * For Practice Set retry: takes saved questions from history and:
 * 1. Shuffles their order (questions appear in different sequence)
 * 2. Re-shuffles each question's options (different option positions)
 * 3. Remaps correctIndex for new option order
 */
export function reshufflePracticeSetQuestionsForRetry(savedQuestions) {
  // First, shuffle the order of questions
  const reshuffledOrder = shuffle(savedQuestions)

  // Then re-shuffle each question's options
  return reshuffledOrder.map(shuffleQuestionOptions)
}

/** Shuffles a fixed set's question order and each question's options (for a quiz run). */
export function prepareFixedQuizQuestions(questions) {
  return shuffle(questions).map(shuffleQuestionOptions)
}

let unitPracticeSetsIndexPromise = null
const unitPracticeSetCache = new Map()

/**
 * Loads the Unit Practice Sets index — for every unit in the manifest (all subjects), the list of
 * its FIXED sets (see scripts/generate-unit-practice-sets.mjs), each labelled with its topics.
 */
export function loadUnitPracticeSetsIndex() {
  if (!unitPracticeSetsIndexPromise) {
    unitPracticeSetsIndexPromise = fetch(qurl('/questions/unit-practice-sets/index.json')).then((r) => r.json())
  }
  return unitPracticeSetsIndexPromise
}

/** Loads one FIXED Unit Practice Set by unit id + set number. Cached per set. */
export async function loadUnitPracticeSet(unitId, setNumber) {
  const fileName = `set-${String(setNumber).padStart(2, '0')}.json`
  const cacheKey = `${unitId}/${fileName}`
  if (unitPracticeSetCache.has(cacheKey)) return unitPracticeSetCache.get(cacheKey)

  const data = await fetch(qurl(`/questions/unit-practice-sets/${unitId}/${fileName}`)).then((r) => r.json())
  unitPracticeSetCache.set(cacheKey, data)
  return data
}
