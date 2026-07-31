import { get, set } from 'idb-keyval'
import { sampleQuestions } from '../data/questionBank'

const SEEN_KEY = 'quizAppSeenTracker'
let cachePromise = null

async function loadAll() {
  if (!cachePromise) cachePromise = get(SEEN_KEY).then((v) => v ?? {})
  return cachePromise
}

async function saveAll(data) {
  await set(SEEN_KEY, data)
  cachePromise = Promise.resolve(data)
}

/**
 * Deterministic, order-independent scope key for (mode, topicRefs).
 * Siloed per mode; within a mode, keyed on the sorted set of topicIds
 * (topic/custom) or unitIds (unit/multiunit) actually selected.
 * Returns null for practiceset/unknown modes (not tracked).
 */
export function buildScopeKey(mode, topicRefs) {
  if (mode !== 'topic' && mode !== 'unit' && mode !== 'multiunit' && mode !== 'custom') return null
  const idField = mode === 'unit' || mode === 'multiunit' ? 'unitId' : 'topicId'
  const ids = [...new Set((topicRefs ?? []).map((r) => r[idField]))].sort()
  return `${mode}::${ids.join(',')}`
}

/**
 * Samples `count` questions from `pool`, excluding ones already seen for this
 * (mode, topicRefs) scope — unless that would leave fewer than `count` available
 * (or all are seen), in which case seen-tracking for this scope resets and the
 * draw happens from the full pool again.
 */
export async function sampleSeenAware(pool, mode, topicRefs, count) {
  const scopeKey = buildScopeKey(mode, topicRefs)
  if (!scopeKey) return { questions: sampleQuestions(pool, count), scopeKey: null }

  const all = await loadAll()
  const poolIds = new Set(pool.map((q) => q.id))
  // Defensive: ignore seen IDs that no longer exist in the current pool (topic file edited since).
  const seenIds = new Set((all[scopeKey] ?? []).filter((id) => poolIds.has(id)))

  let available = pool.filter((q) => !seenIds.has(q.id))
  if (seenIds.size > 0 && (available.length < count || available.length === 0)) {
    available = pool // exhausted (or not enough left) — cycle restarts
  }

  return { questions: sampleQuestions(available, count), scopeKey }
}

/** Records the given question IDs as seen for this scope. Call after a quiz is submitted. */
export async function markSeen(scopeKey, questionIds) {
  if (!scopeKey) return
  const all = await loadAll()
  const current = new Set((all[scopeKey] ?? []).filter(Boolean))
  for (const id of questionIds) current.add(id)
  all[scopeKey] = [...current]
  await saveAll(all)
}
