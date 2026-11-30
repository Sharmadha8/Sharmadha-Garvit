// App: loads the data once, holds shared state (layer, dialogs) and picks the page for the route.
// A country report lives at #/country/CODE over the Explore page: the camera flies to the
// country first, then the report (and its blurred backdrop) appears. Direct links and Back work.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import './App.css'
import { getCountries } from './api/countries'
import { getCountryShapes } from './api/geo'
import { getAnalysis, getCountryStats, getFindings } from './api/data'
import { buildLayerContext, DEFAULT_LAYER } from './config/layers'
import Header from './components/Header'
import Intro from './components/Intro'
import GlobeView from './components/GlobeView'
import GlobeControls from './components/GlobeControls'
import LayerDock from './components/LayerDock'
import LiteMap from './components/LiteMap'
import BiggestDrops from './components/BiggestDrops'
import KeyFindings from './components/KeyFindings'
import CountryReport from './components/CountryReport'
import { CountrySearch, HowWeAnalyzed } from './components/ExploreDialog'
import ResourceExchange from './pages/ResourceExchange'
import TrackerPage from './pages/TrackerPage'
import LoginPage from './pages/LoginPage'
import ProfilePage from './pages/ProfilePage'
import MessagesPage from './pages/MessagesPage'
import AccountGate from './auth/AccountGate'
import { useAuth } from './auth/authContext'
import { useAuthRedirects } from './auth/useAuthRedirects'
import { firebaseReady } from './firebase'
import { countryLink, exchangeNeedLink, navigate, useHashRoute } from './useHashRoute'
import { itemSlug } from './exchange/config'

// The 3D globe needs WebGL. Without it (or on small screens) Explore shows a flat map instead.
function browserHasWebGL() {
  try {
    const canvas = document.createElement('canvas')
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'))
  } catch {
    return false
  }
}
const hasWebGL = browserHasWebGL()
const NARROW = '(max-width: 699px)'

// True while the screen is narrower than 700px (updates when the window is resized).
function useNarrowScreen() {
  const [narrow, setNarrow] = useState(() => window.matchMedia(NARROW).matches)
  useEffect(() => {
    const query = window.matchMedia(NARROW)
    const update = () => setNarrow(query.matches)
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])
  return narrow
}

export default function App() {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [activeLayer, setActiveLayer] = useState(DEFAULT_LAYER)
  const [dialog, setDialog] = useState(null) // 'search' | 'about' | null
  const [globeReady, setGlobeReady] = useState(false)
  const [revealedVisit, setRevealedVisit] = useState(null) // which visit's report is showing
  const globeRef = useRef(null)
  const openedInApp = useRef(false) // a country opened from inside the app closes with Back
  const { route, params: routeParams, hash, code: routeCode, visit } = useHashRoute()
  const { user, loading: authLoading } = useAuth()
  const narrow = useNarrowScreen()
  const lite = !hasWebGL || narrow
  // Tracker, Exchange, Messages and Profile need an account; this sends people to login or setup and back.
  useAuthRedirects(route, hash)

  // Load everything once: map shapes, latest figures, models and findings.
  // (countries.json is the older shape the country report still reads.)
  useEffect(() => {
    let cancelled = false
    Promise.all([getCountries(), getCountryShapes(), getCountryStats(), getAnalysis(), getFindings()])
      .then(([countries, features, stats, analysis, findings]) => {
        if (!cancelled) setData({ countries, features, stats, analysis, findings })
      })
      .catch((loadError) => { if (!cancelled) setError(loadError) })
    return () => { cancelled = true }
  }, [])

  // Ctrl/Cmd + K opens the country search.
  useEffect(() => {
    function handleKey(event) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setDialog('search')
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [])

  const countriesByCode = useMemo(() => new Map((data?.countries ?? []).map((country) => [country.code, country])), [data])
  const shapesByCode = useMemo(() => new Map((data?.features ?? []).map((shape) => [shape.__code, shape])), [data])
  const layerContext = useMemo(() => (data ? buildLayerContext(data.stats, data.analysis) : null), [data])
  const countryCode = route === 'country' ? routeCode : null

  // Country reveal: fly the camera to the country, THEN show the report.
  // A direct link waits for the globe to be ready (with a fallback so it never hangs).
  useEffect(() => {
    if (!countryCode || !data) return undefined
    const point = shapesByCode.get(countryCode)?.__centroid
    if (!lite && point && !globeReady) {
      const fallback = window.setTimeout(() => setRevealedVisit(visit), 5000)
      return () => window.clearTimeout(fallback)
    }
    const delay = !lite && point ? (globeRef.current?.flyTo(point) ?? 0) : 0
    const timer = window.setTimeout(() => setRevealedVisit(visit), delay)
    return () => window.clearTimeout(timer)
  }, [countryCode, visit, data, lite, globeReady, shapesByCode])
  const reportCode = countryCode && revealedVisit === visit ? countryCode : null

  // Globe click, map tap, search and list links all go through the URL.
  const selectCountry = useCallback((code) => {
    if (!code) return
    setDialog(null)
    openedInApp.current = true
    navigate(countryLink(code))
  }, [])

  // Close the report: Back if we opened it, otherwise go to Explore.
  const closeReport = useCallback(() => {
    if (openedInApp.current) {
      openedInApp.current = false
      window.history.back()
    } else {
      navigate('#/')
    }
  }, [])

  // Report → Exchange with the "I need" form prefilled through the URL, e.g. #/exchange?need=books
  function findResources({ item, quantity }) {
    openedInApp.current = false
    navigate(exchangeNeedLink(itemSlug(item), quantity))
  }

  const onGlobeReady = useCallback(() => setGlobeReady(true), [])
  const explore = route === 'globe' || route === 'country'

  return (
    <div className="app">
      <Header route={route} onSearch={() => setDialog('search')} onAbout={() => setDialog('about')} />

      {route === 'tracker' && <AccountGate><TrackerPage /></AccountGate>}
      {route === 'exchange' && <AccountGate><ResourceExchange params={routeParams} /></AccountGate>}
      {route === 'login' && (
        firebaseReady && !authLoading && !user ? <LoginPage /> : <AccountGate needsProfile={false}><p className="page-status">Signing you in…</p></AccountGate>
      )}
      {route === 'profileSetup' && <AccountGate needsProfile={false}><ProfilePage key="setup" mode="setup" /></AccountGate>}
      {route === 'profile' && <AccountGate><ProfilePage key="edit" mode="edit" /></AccountGate>}
      {route === 'messages' && <AccountGate><MessagesPage params={routeParams} /></AccountGate>}

      {explore && (
        <main className="explore-page">
          <section className={lite ? 'stage is-lite' : 'stage'} aria-label="World map">
            {error && <p className="status">Could not load education data. Check your connection and refresh.</p>}
            {!error && !data && <p className="status" role="status">Loading the globe…</p>}
            {data && !lite && (
              <GlobeView ref={globeRef} features={data.features} layerContext={layerContext} activeLayer={activeLayer}
                selectedCode={countryCode} onCountrySelect={selectCountry} onReady={onGlobeReady} />
            )}
            <Intro stalled={data?.findings.stalledProgress} onMethods={() => setDialog('about')} />
            {data && lite && (
              <LiteMap features={data.features} layerContext={layerContext} activeLayer={activeLayer} onCountrySelect={selectCountry} />
            )}
            {data && !lite && <GlobeControls onReset={() => globeRef.current?.reset()} />}
            {data && (
              <LayerDock activeLayer={activeLayer} layerContext={layerContext} onChange={setActiveLayer}
                hint={lite ? null : 'Drag to orbit · Scroll to zoom · Select a country'} />
            )}
          </section>

          {data && (
            <div className="explore-sections" id="key-findings">
              <BiggestDrops stats={data.stats} />
              <KeyFindings findings={data.findings} stats={data.stats} />
              <button type="button" className="outline-btn methods-btn" onClick={() => setDialog('about')}>How we analyzed this</button>
            </div>
          )}
        </main>
      )}

      {reportCode && (
        <CountryReport key={`${reportCode}-${visit}`} country={countriesByCode.get(reportCode)} shape={shapesByCode.get(reportCode)}
          code={reportCode} onClose={closeReport}
          onShowRetentionLayer={() => { setActiveLayer('drop'); closeReport() }}
          onFindResources={findResources} />
      )}
      {dialog === 'search' && <CountrySearch countries={data?.stats ?? []} onSelect={selectCountry} onClose={() => setDialog(null)} />}
      {dialog === 'about' && <HowWeAnalyzed analysis={data?.analysis} findings={data?.findings} onClose={() => setDialog(null)} />}
    </div>
  )
}
