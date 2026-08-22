import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getCompletedPracticeSetNumbers } from '../db/historyService'
import { loadPracticeSetForExport, loadPracticeSetsManifest } from '../data/practiceSets'
import { downloadPracticeSetWorksheetPdf, downloadPracticeSetAnswersPdf } from '../pdf/practiceSetPdf'
import BackButton from '../components/BackButton.jsx'

export default function PracticeSets() {
  const navigate = useNavigate()
  const [openSet, setOpenSet] = useState(null)
  const [timerEnabled, setTimerEnabled] = useState(true)
  const [timerMinutes, setTimerMinutes] = useState('60')
  const [completedSets, setCompletedSets] = useState(new Set())
  const [pdfBusy, setPdfBusy] = useState(null)
  const [setsManifest, setSetsManifest] = useState(null)

  useEffect(() => {
    getCompletedPracticeSetNumbers().then(setCompletedSets)
    loadPracticeSetsManifest().then(setSetsManifest)
  }, [])

  async function handleDownload(setNumber, variant) {
    const key = `${setNumber}-${variant}`
    setPdfBusy(key)
    try {
      const questions = await loadPracticeSetForExport(setNumber)
      if (variant === 'worksheet') {
        await downloadPracticeSetWorksheetPdf(setNumber, questions)
      } else {
        await downloadPracticeSetAnswersPdf(setNumber, questions)
      }
    } finally {
      setPdfBusy(null)
    }
  }

  function handleStart(setNumber, questionCount) {
    const minutes = Math.max(1, Number(timerMinutes) || 1)
    navigate('/quiz', {
      state: {
        mode: 'practiceset',
        setNumber,
        topicRefs: [],
        questionCount,
        timerSeconds: timerEnabled ? minutes * 60 : null,
        scopeLabel: `Practice Set ${setNumber}`,
        isExam: true,
      },
    })
  }

  if (!setsManifest) {
    return (
      <div>
        <BackButton />
        <p className="text-slate-600">Load ho raha hai…</p>
      </div>
    )
  }

  const sets = setsManifest.sets ?? []
  const questionsPerSet = setsManifest.questionsPerSet ?? 50

  if (sets.length === 0) {
    return (
      <div>
        <BackButton />
        <h1 className="text-xl font-bold mb-2">Practice Sets</h1>
        <p className="text-slate-600">
          Abhi practice sets ke liye kaafi questions nahi hain. Jab bank me aur topics/questions
          add ho jayenge, `node scripts/generate-practice-sets.mjs` re-run karne ke baad sets yahan
          dikhne lagenge. Tab tak Topic-wise / Unit-wise / Multi-Unit / Custom modes use karo.
        </p>
      </div>
    )
  }

  return (
    <div>
      <BackButton />
      <h1 className="text-xl font-bold mb-1">Practice Sets (1–{sets.length})</h1>
      <p className="text-sm text-slate-600 mb-4">
        Har set fixed hai — {questionsPerSet} questions, koi do sets me repeat nahi hote. Ek baar
        submit karne ke baad set "Completed" dikhega — retry se same set fir se mil jayega,
        options/order shuffle ho ke.
      </p>

      <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-8 gap-2 sm:gap-3">
        {sets.map((s) => (
          <button
            key={s.setNumber}
            type="button"
            onClick={() => setOpenSet(openSet === s.setNumber ? null : s.setNumber)}
            className={`relative rounded-lg border p-2.5 sm:p-3 text-center text-sm sm:text-base font-semibold transition ${
              openSet === s.setNumber
                ? 'border-indigo-500 bg-indigo-50 text-indigo-700'
                : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-300'
            }`}
          >
            {completedSets.has(s.setNumber) && (
              <span className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-green-500 text-[10px] font-bold text-white">
                ✓
              </span>
            )}
            Set {s.setNumber}
          </button>
        ))}
      </div>

      {openSet && (
        <div className="mt-5 max-w-sm rounded-lg border border-slate-200 bg-white p-4 space-y-4">
          <h2 className="font-semibold text-slate-900">Practice Set {openSet} — {questionsPerSet} questions</h2>

          <div>
            <label className="flex items-center gap-2 mb-2">
              <input
                type="checkbox"
                checked={timerEnabled}
                onChange={(e) => setTimerEnabled(e.target.checked)}
                className="h-4 w-4"
              />
              <span className="text-sm font-medium text-slate-700">Timer set karo</span>
            </label>
            {timerEnabled && (
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  value={timerMinutes}
                  onChange={(e) => setTimerMinutes(e.target.value)}
                  onBlur={() => setTimerMinutes(String(Math.max(1, Number(timerMinutes) || 1)))}
                  className="w-full sm:w-28 rounded-lg border border-slate-300 p-2.5 text-base"
                />
                <span className="text-sm text-slate-500">minutes</span>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => handleStart(openSet, questionsPerSet)}
            className="w-full rounded-lg bg-indigo-600 py-2.5 font-semibold text-white transition hover:bg-indigo-700"
          >
            Set {openSet} Shuru Karo
          </button>

          <div className="border-t border-slate-200 pt-3 space-y-2">
            <p className="text-xs font-medium text-slate-500">PDF Download</p>
            <button
              type="button"
              onClick={() => handleDownload(openSet, 'worksheet')}
              disabled={pdfBusy === `${openSet}-worksheet`}
              className="w-full rounded-lg border border-slate-300 py-2 text-sm font-medium text-slate-700 transition hover:border-indigo-300 disabled:opacity-50"
            >
              {pdfBusy === `${openSet}-worksheet` ? 'PDF ban raha hai…' : '📄 Worksheet PDF (sirf questions)'}
            </button>
            <button
              type="button"
              onClick={() => handleDownload(openSet, 'answers')}
              disabled={pdfBusy === `${openSet}-answers`}
              className="w-full rounded-lg border border-slate-300 py-2 text-sm font-medium text-slate-700 transition hover:border-indigo-300 disabled:opacity-50"
            >
              {pdfBusy === `${openSet}-answers` ? 'PDF ban raha hai…' : '📄 Answer Key PDF (jawab + explanation)'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
