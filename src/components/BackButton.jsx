import { useNavigate } from 'react-router-dom'

/** Consistent back-navigation control for every page except Home. */
export default function BackButton({ fallback = '/' }) {
  const navigate = useNavigate()

  function handleBack() {
    if (window.history.length > 1) navigate(-1)
    else navigate(fallback)
  }

  return (
    <button
      type="button"
      onClick={handleBack}
      className="mb-3 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-indigo-700 active:bg-slate-200 -ml-1"
    >
      <span aria-hidden="true">←</span> Back
    </button>
  )
}
