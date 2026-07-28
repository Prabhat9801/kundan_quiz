import { loadAllQuestions, shuffle, shuffleQuestionOptions } from './questionBank'

let manifestPromise = null

/** The 50 fixed practice sets (each 100 question IDs), generated once by scripts/generate-practice-sets.mjs. */
function loadPracticeSetsManifest() {
  if (!manifestPromise) {
    manifestPromise = fetch('/questions/practice-sets.json').then((r) => r.json())
  }
  return manifestPromise
}

/**
 * Builds a quiz-ready question list for a fixed practice set: looks up its 100 question
 * IDs against the full question pool, shuffles their order, and shuffles each question's options.
 */
export async function buildPracticeSetQuestions(setNumber) {
  const [manifest, pool] = await Promise.all([loadPracticeSetsManifest(), loadAllQuestions()])
  const set = manifest.sets.find((s) => s.setNumber === setNumber)
  if (!set) throw new Error(`Practice set ${setNumber} not found`)

  const byId = new Map(pool.map((q) => [q.id, q]))
  const questions = set.questionIds
    .map((id) => byId.get(id))
    .filter(Boolean)

  return shuffle(questions).map(shuffleQuestionOptions)
}
