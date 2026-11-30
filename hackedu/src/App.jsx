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
import ResourceExchange from './pages/ResourceExchange'
import LoginPage from './pages/LoginPage'
import ProfilePage from './pages/ProfilePage'
import MessagesPage from './pages/MessagesPage'
import AccountGate from './auth/AccountGate'
import { useAuth } from './auth/authContext'
import { useAuthRedirects } from './auth/useAuthRedirects'
import { firebaseReady } from './firebase'
import { exchangeNeedLink, goTo, useHashRoute } from './useHashRoute'
import { itemSlug } from './exchange/config'

// The globe needs WebGL. Without it we still offer search and country reports.
function browserHasWebGL() {
  try {
    const canvas = document.createElement('canvas')
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'))
  } catch {
    return false
  }
}
const hasWebGL = browserHasWebGL()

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
  const { route, params: routeParams, hash } = useHashRoute()
  const { user, loading: authLoading } = useAuth()
  // Exchange, Messages and Profile need an account; this sends people to login or setup and back.
  useAuthRedirects(route, hash)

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

  // Globe click, tap and search all use this. The camera moves first; the
  // report opens after `wait` ms. With no globe (other view, no WebGL) it opens at once.
  const selectCountry = useCallback((code) => {
    if (!code) return
    setDialog(null)
    if (route !== 'globe') goTo('globe')
    const point = shapesByCode.get(code)?.__centroid
    const wait = point && route === 'globe' ? (globeRef.current?.flyTo(point) ?? 0) : 0
    setSelection({ code, wait })
  }, [shapesByCode, route])

  // Report → Resource Exchange: close the report and open the Exchange with the
  // "I need" form prefilled through the URL, e.g. #/exchange?need=books
  function findResources({ item, quantity }) {
    setSelection(null)
    window.location.hash = exchangeNeedLink(itemSlug(item), quantity)
  }

  function resetGlobe() {
    setSelection(null)
    globeRef.current?.reset()
  }

  function openDialog(name) {
    setSelection(null)
    setDialog(name)
  }

  // The report belongs to the globe view; leaving the view (e.g. browser back) hides it.
  const reportCode = route === 'globe' && selection?.wait === 0 ? selection.code : null

  return (
    <div className="app">
      <Header route={route} onSearch={() => openDialog('search')} onAbout={() => openDialog('about')} />

      {route === 'exchange' && (
        <AccountGate><ResourceExchange params={routeParams} /></AccountGate>
      )}
      {route === 'login' && (
        firebaseReady && !authLoading && !user ? <LoginPage /> : <AccountGate needsProfile={false}><p className="page-status">Signing you in…</p></AccountGate>
      )}
      {route === 'profileSetup' && <AccountGate needsProfile={false}><ProfilePage key="setup" mode="setup" /></AccountGate>}
      {route === 'profile' && <AccountGate><ProfilePage key="edit" mode="edit" /></AccountGate>}
      {route === 'messages' && <AccountGate><MessagesPage params={routeParams} /></AccountGate>}
      {route === 'globe' && (
        <main className="stage">
          {error && <p className="status">Could not load education data.</p>}
          {!error && !data && <p className="status">Loading the globe…</p>}
          {data && !hasWebGL && (
            <div className="status no-webgl">
              <p>This browser can’t show the 3D globe (WebGL is unavailable).</p>
              <p>You can still search for a country and open its report.</p>
              <button type="button" className="outline-btn" onClick={() => openDialog('search')}>Find a country</button>
            </div>
          )}
          {data && hasWebGL && (
            <GlobeView
              ref={globeRef} features={data.features} countriesByCode={countriesByCode}
              activeLayer={activeLayer} selectedCode={selection?.code}
              onCountrySelect={selectCountry}
            />
          )}

          <Intro worldTotal={latestWorldTotal(data?.world)} onTrends={() => openDialog('trends')} />
          {hasWebGL && <GlobeControls onReset={resetGlobe} />}
          {hasWebGL && <LayerDock activeLayer={activeLayer} onChange={setActiveLayer} />}
        </main>
      )}

      {reportCode && (
        <CountryReport key={reportCode} country={countriesByCode.get(reportCode)} shape={shapesByCode.get(reportCode)}
          code={reportCode} onClose={() => setSelection(null)}
          onShowRetentionLayer={() => { setActiveLayer('retention'); setSelection(null) }}
          onFindResources={findResources} />
      )}
      {dialog === 'search' && <CountrySearch countries={data?.countries ?? []} onSelect={selectCountry} onClose={() => setDialog(null)} />}
      {dialog === 'trends' && <WorldTrends world={data?.world} onClose={() => setDialog(null)} />}
      {dialog === 'about' && <DataNotes onClose={() => setDialog(null)} />}
    </div>
  )
}
