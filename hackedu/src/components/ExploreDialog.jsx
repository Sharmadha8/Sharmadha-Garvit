import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { WorldCharts } from './AnalysisCharts'

function ExploreDialog({ title, children, onClose, wide = false }) {
  const dialog = useRef(null)

  useEffect(() => {
    const element = dialog.current
    element.showModal()
    // showModal() focuses the first button (the close X). Move focus to the field marked
    // data-autofocus instead, so keyboard users can type straight away.
    element.querySelector('[data-autofocus]')?.focus()
    return () => element.close()
  }, [])

  return (
    <dialog className={wide ? 'explore-dialog trends-dialog' : 'explore-dialog'} ref={dialog} aria-labelledby="dialog-title"
      onCancel={(event) => { event.preventDefault(); onClose() }}>
      <header className="explore-dialog-header">
        <h2 id="dialog-title">{title}</h2>
        <button type="button" className="icon-btn" aria-label="Close dialog" onClick={onClose}><X size={18} /></button>
      </header>
      {children}
    </dialog>
  )
}

export function CountrySearch({ countries, onSelect, onClose }) {
  const [query, setQuery] = useState('')
  const term = query.trim().toLowerCase()
  const matches = countries
    .filter((country) => country.name.toLowerCase().includes(term) || country.code.toLowerCase() === term)
    .slice(0, 12)

  function submit(event) {
    event.preventDefault()
    if (matches.length) onSelect(matches[0].code)
  }

  return (
    <ExploreDialog title="Find a country" onClose={onClose}>
      <form onSubmit={submit}>
        <input className="country-query" aria-label="Search by country name or code"
          placeholder="Country name or code" value={query} onChange={(event) => setQuery(event.target.value)} data-autofocus />
      </form>
      <div className="country-matches">
        {matches.map((country) => (
          <button type="button" key={country.code} onClick={() => onSelect(country.code)}>
            <span>{country.name}</span><span>{country.code}</span>
          </button>
        ))}
        {!matches.length && <p>No countries found.</p>}
      </div>
    </ExploreDialog>
  )
}

export function DataNotes({ onClose }) {
  return (
    <ExploreDialog title="About the data" onClose={onClose}>
      <div className="data-notes">
        <p>Each number comes from one of four education datasets. Its year tells you when it was measured. A grey country is missing a number for the layer you picked.</p>
        <p>The retention gap compares the share enrolled in primary and secondary school in the same year. The out-of-school layer counts learners, so larger countries can have higher totals.</p>
        <p>The worldwide count comes from the World series. Country boundaries come from Natural Earth.</p>
      </div>
    </ExploreDialog>
  )
}

export function WorldTrends({ world, onClose }) {
  return (
    <ExploreDialog title="World trends" onClose={onClose} wide>
      <WorldCharts world={world} />
    </ExploreDialog>
  )
}
