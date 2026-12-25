import { qurl } from './qurl'
import { loadAllQuestions, shuffle, shuffleQuestionOptions } from './questionBank'

let manifestPromise = null

/** The 50 fixed practice sets (each 100 question IDs), generated once by scripts/generate-practice-sets.mjs. */
function loadPracticeSetsManifest() {
  if (!manifestPromise) {
    manifestPromise = fetch(qurl('/questions/practice-sets.json')).then((r) => r.json())
  }
  return manifestPromise
}

/** Looks up a fixed practice set's 100 questions against the full pool, in their stored (stable) order. */
async function loadPracticeSetQuestionsStable(setNumber) {
  const [manifest, pool] = await Promise.all([loadPracticeSetsManifest(), loadAllQuestions()])
  const set = manifest.sets.find((s) => s.setNumber === setNumber)
  if (!set) throw new Error(`Practice set ${setNumber} not found`)

  const byId = new Map(pool.map((q) => [q.id, q]))
  return set.questionIds.map((id) => byId.get(id)).filter(Boolean)
}

/**
 * Builds a quiz-ready question list for a fixed practice set: looks up its 100 question
 * IDs against the full question pool, shuffles their order, and shuffles each question's options.
 */
export async function buildPracticeSetQuestions(setNumber) {
  const questions = await loadPracticeSetQuestionsStable(setNumber)
  return shuffle(questions).map(shuffleQuestionOptions)
}

/** Same 100 questions as buildPracticeSetQuestions, but in stable order/options — for PDF export,
 * where every download of "Set N" should produce an identical worksheet. */
export async function loadPracticeSetForExport(setNumber) {
  return loadPracticeSetQuestionsStable(setNumber)
}
