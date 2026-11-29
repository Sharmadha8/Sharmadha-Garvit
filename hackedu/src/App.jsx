import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import './App.css'
import { getCountries, getWorld } from './api/countries'
import { getCountryShapes } from './api/geo'
import { DEFAULT_LAYER } from './config/layers'
import Header from './components/Header'
import Intro from './components/Intro'
import GlobeView from './components/GlobeView'
import GlobeControls from './components/GlobeControls'
import LayerDock from './components/LayerDock'
import CountryReport from './components/CountryReport'
import { CountrySearch, DataNotes, WorldTrends } from './components/ExploreDialog'

function latestWorldTotal(world) {
  const points = (world?.out_of_school_world ?? []).filter((point) => point.total != null)
  return points.length ? points.reduce((latest, point) => point.year > latest.year ? point : latest) : null
}

export default function App() {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [activeLayer, setActiveLayer] = useState(DEFAULT_LAYER)
  const [selection, setSelection] = useState(null)
  const [dialog, setDialog] = useState(null)
  const globeRef = useRef(null)

  // Load the map and both data files once. The world headline can be absent.
  useEffect(() => {
    let cancelled = false
    Promise.all([getCountries(), getCountryShapes(), getWorld().catch(() => null)])
      .then(([countries, features, world]) => {
        if (!cancelled) setData({ countries, features, world })
      })
      .catch((error) => {
        if (!cancelled) setError(error)
      })
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    function handleKey(event) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setSelection(null)
        setDialog('search')
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [])

  useEffect(() => {
    if (!selection?.wait) return

    // Let the camera arrive before the report blurs the scene.
    const timer = window.setTimeout(() => {
      setSelection((current) => current === selection ? { code: selection.code, wait: 0 } : current)
    }, selection.wait)
    return () => window.clearTimeout(timer)
  }, [selection])

  // The same ISO code links a CSV country to a shape and its report.
  const countriesByCode = useMemo(() => new Map((data?.countries ?? []).map((country) => [country.code, country])), [data])
  const shapesByCode = useMemo(() => new Map((data?.features ?? []).map((shape) => [shape.__code, shape])), [data])

  const selectCountry = useCallback((code) => {
    if (!code) return
    setDialog(null)
    const point = shapesByCode.get(code)?.__centroid
    const wait = point ? (globeRef.current?.flyTo(point) ?? 0) : 0
    setSelection({ code, wait })
  }, [shapesByCode])

  function resetGlobe() {
    setSelection(null)
    globeRef.current?.reset()
  }

  function openDialog(name) {
    setSelection(null)
    setDialog(name)
  }

  const reportCode = selection?.wait === 0 ? selection.code : null

  return (
    <div className="app">
      <Header onSearch={() => openDialog('search')} onAbout={() => openDialog('about')} />

      <main className="stage">
        {error && <p className="status">Could not load education data.</p>}
        {!error && !data && <p className="status">Loading the globe…</p>}
        {data && (
          <GlobeView
            ref={globeRef} features={data.features} countriesByCode={countriesByCode}
            activeLayer={activeLayer} selectedCode={selection?.code}
            onCountrySelect={selectCountry}
          />
        )}

        <Intro worldTotal={latestWorldTotal(data?.world)} onTrends={() => openDialog('trends')} />
        <GlobeControls onReset={resetGlobe} />
        <LayerDock activeLayer={activeLayer} onChange={setActiveLayer} />
      </main>

      {reportCode && (
        <CountryReport key={reportCode} country={countriesByCode.get(reportCode)} shape={shapesByCode.get(reportCode)}
          code={reportCode} onClose={() => setSelection(null)}
          onRetention={() => { setActiveLayer('retention'); setSelection(null) }}
          onSustainability={() => {
            // TODO: open the sustainability view for this country
          }} />
      )}
      {dialog === 'search' && <CountrySearch countries={data?.countries ?? []} onSelect={selectCountry} onClose={() => setDialog(null)} />}
      {dialog === 'trends' && <WorldTrends world={data?.world} onClose={() => setDialog(null)} />}
      {dialog === 'about' && <DataNotes onClose={() => setDialog(null)} />}
    </div>
  )
}
