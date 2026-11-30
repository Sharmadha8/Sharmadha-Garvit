// App: loads the data once, holds shared state (layer, dialogs) and picks the page for the route.
// A country report lives at #/country/CODE over the Explore page: the camera flies to the
// country first, then the report (and its blurred backdrop) appears. Direct links and Back work.
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import './App.css'
import { getCountryShapes } from './api/geo'
import { getAnalysis, getCountryStats, getFindings } from './api/data'
import { buildLayerContext, DEFAULT_LAYER } from './config/layers'
import Header from './components/Header'
import Intro from './components/Intro'
import GlobeControls from './components/GlobeControls'
import LayerDock from './components/LayerDock'
import LiteMap from './components/LiteMap'
import BiggestDrops from './components/BiggestDrops'
import KeyFindings from './components/KeyFindings'
import CountryReport from './components/CountryReport'
import { CountrySearch, HowWeAnalyzed } from './components/ExploreDialog'
import Skeleton from './components/Skeleton'
import LoginPage from './pages/LoginPage'
import ProfilePage from './pages/ProfilePage'
import AccountGate from './auth/AccountGate'
import { useAuth } from './auth/authContext'
import { useAuthRedirects } from './auth/useAuthRedirects'
import { firebaseReady } from './firebase'
import { countryLink, navigate, useHashRoute } from './useHashRoute'

// The 3D globe (three.js) loads only on screens that show it: phones and browsers without
// WebGL get the flat map and never download it. Tracker and Exchange load only when opened.
const loadGlobe = () => import('./components/GlobeView')
const GlobeView = lazy(loadGlobe)
const TrackerPage = lazy(() => import('./pages/TrackerPage'))
const ResourceExchange = lazy(() => import('./pages/ResourceExchange'))
const pageSkeleton = <main className="tracker-page"><Skeleton label="Loading the page…" /></main>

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
// Where the globe will be shown, start downloading it now, alongside the data.
if (hasWebGL && !window.matchMedia(NARROW).matches) loadGlobe()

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
  // Tracker, Exchange and Profile need an account; this sends people to login or setup and back.
  useAuthRedirects(route, hash)

  // Load everything once: map shapes, latest figures, models and findings.
  useEffect(() => {
    let cancelled = false
    Promise.all([getCountryShapes(), getCountryStats(), getAnalysis(), getFindings()])
      .then(([features, stats, analysis, findings]) => {
        if (!cancelled) setData({ features, stats, analysis, findings })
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

  // Report buttons (Open Tracker, Find materials …) leave the report for another page.
  const leaveReport = useCallback((target) => {
    openedInApp.current = false
    navigate(target)
  }, [])

  const onGlobeReady = useCallback(() => setGlobeReady(true), [])
  const explore = route === 'globe' || route === 'country'

  return (
    <div className="app">
      <Header route={route} onSearch={() => setDialog('search')} onAbout={() => setDialog('about')} />

      {route === 'tracker' && <AccountGate><Suspense fallback={pageSkeleton}><TrackerPage params={routeParams} /></Suspense></AccountGate>}
      {route === 'exchange' && <AccountGate><Suspense fallback={pageSkeleton}><ResourceExchange params={routeParams} /></Suspense></AccountGate>}
      {route === 'login' && (
        firebaseReady && !authLoading && !user ? <LoginPage /> : <AccountGate needsProfile={false}><p className="page-status">Signing you in…</p></AccountGate>
      )}
      {route === 'profileSetup' && <AccountGate needsProfile={false}><ProfilePage key="setup" mode="setup" /></AccountGate>}
      {route === 'profile' && <AccountGate><ProfilePage key="edit" mode="edit" /></AccountGate>}

      {explore && (
        <main className="explore-page">
          <section className={lite ? 'stage is-lite' : 'stage'} aria-label="World map">
            {error && <p className="status">Could not load education data. Check your connection and refresh.</p>}
            {!error && !data && <p className="status" role="status">Loading the globe…</p>}
            {data && !lite && (
              <Suspense fallback={null}>
                <GlobeView ref={globeRef} features={data.features} layerContext={layerContext} activeLayer={activeLayer}
                  selectedCode={countryCode} onCountrySelect={selectCountry} onReady={onGlobeReady} />
              </Suspense>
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
        <CountryReport key={`${reportCode}-${visit}`} code={reportCode}
          country={layerContext.statsByCode.get(reportCode)} shape={shapesByCode.get(reportCode)}
          type={layerContext.types[layerContext.typeByCode[reportCode]] ?? null}
          outlook={layerContext.outlookByCode[reportCode] ?? null}
          forecastError={data.analysis.outlook.backtest.mae}
          onClose={closeReport} onNavigate={leaveReport} />
      )}
      {dialog === 'search' && <CountrySearch countries={data?.stats ?? []} onSelect={selectCountry} onClose={() => setDialog(null)} />}
      {dialog === 'about' && <HowWeAnalyzed analysis={data?.analysis} findings={data?.findings} onClose={() => setDialog(null)} />}
    </div>
  )
}
