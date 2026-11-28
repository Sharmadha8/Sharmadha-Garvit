// App: loads the data once, holds the shared state (layer, rotation,
// selected country) and lays out the page around the globe.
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

// Latest world out-of-school total from world.json, e.g. { total, year }.
function latestWorldTotal(world) {
  const points = (world?.out_of_school_world ?? []).filter((p) => p.total != null)
  return points.length ? points.reduce((a, b) => (b.year > a.year ? b : a)) : null
}

export default function App() {
  // Data from /public/data (or the backend, see api/countries.js)
  const [data, setData] = useState(null) // { countries, features, world }
  const [error, setError] = useState(null)

  // UI state
  const [activeLayer, setActiveLayer] = useState(DEFAULT_LAYER)
  const [playing, setPlaying] = useState(true) // idle rotation on/off
  const [selectedCountry, setSelectedCountry] = useState(null) // ISO3 code
  const globeRef = useRef(null) // zoomIn / zoomOut / reset from GlobeView

  // Load everything once, in parallel.
  useEffect(() => {
    let cancelled = false
    Promise.all([getCountries(), getCountryShapes(), getWorld().catch(() => null)])
      .then(([countries, features, world]) => {
        if (!cancelled) setData({ countries, features, world })
      })
      .catch((err) => {
        console.error(err)
        if (!cancelled) setError(err)
      })
    return () => {
      cancelled = true
    }
  }, [])

  // Country rows by ISO3 code, for quick lookup on the globe.
  const countriesByCode = useMemo(() => new Map((data?.countries ?? []).map((c) => [c.code, c])), [data])

  // Called when a country on the globe is clicked.
  const onCountrySelect = useCallback((code) => {
    // TODO (team): use selectedCountry to open the country report
    setSelectedCountry(code)
  }, [])

  return (
    <div className="app">
      <Header />

      {/* data-selected shows the clicked country in DevTools until the report exists */}
      <main className="stage" data-selected={selectedCountry ?? undefined}>
        {/* The globe fills the stage, shifted right of centre (see .globe-wrap in App.css) */}
        {error ? (
          <p className="status">Could not load data</p>
        ) : !data ? (
          <p className="status">Loading the globe…</p>
        ) : (
          <GlobeView
            ref={globeRef}
            features={data.features}
            countriesByCode={countriesByCode}
            activeLayer={activeLayer}
            playing={playing}
            onCountrySelect={onCountrySelect}
          />
        )}

        <Intro worldTotal={latestWorldTotal(data?.world)} />

        <GlobeControls
          playing={playing}
          onTogglePlay={() => setPlaying((p) => !p)}
          onZoomIn={() => globeRef.current?.zoomIn()}
          onZoomOut={() => globeRef.current?.zoomOut()}
          onReset={() => globeRef.current?.reset()}
        />

        <LayerDock activeLayer={activeLayer} onChange={setActiveLayer} />

        {/* TODO (team): country report goes here, e.g.
            {selectedCountry && <CountryReport code={selectedCountry} onClose={() => setSelectedCountry(null)} />} */}
      </main>
    </div>
  )
}
