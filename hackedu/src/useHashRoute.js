// Tiny hash router.
//   "#/"                                   → Explore (the globe)
//   "#/country/MOZ"                        → a country report over the globe
//   "#/tracker"                            → the Transition Tracker (schools)
//   "#/exchange"                           → the Resource Exchange
//   "#/exchange?need=learning-kits&qty=12" → the Exchange with the "I need" form prefilled
//   "#/login", "#/setup", "#/profile" → account pages
// Hash links work with refresh, direct links, and the browser's back/forward buttons.
// Because the prefill lives in the URL, it can be saved and restored around a login redirect.
import { useEffect, useMemo, useState } from 'react'

export const ROUTES = { globe: '#/', tracker: '#/tracker', exchange: '#/exchange' }

// Paths and the route name each one maps to. Anything else is the globe.
const PATHS = [
  ['/country', 'country'],
  ['/tracker', 'tracker'],
  ['/exchange', 'exchange'],
  ['/login', 'login'],
  ['/setup', 'profileSetup'],
  ['/profile/setup', 'profileSetup'], // older links
  ['/profile', 'profile'],
]

// "#/exchange?need=books" → { route: 'exchange', params: URLSearchParams, code: null }
// "#/country/moz"        → { route: 'country', params, code: 'MOZ' }
export function parseHash(hash){
  const [path, query = ''] = hash.replace(/^#/, '').split('?')
  let route = 'globe'
  for(const [prefix, name] of PATHS){
    if(path === prefix || path.startsWith(prefix + '/')){
      route = name
      break
    }
  }

  let code = null
  if(route === 'country'){
    code = decodeURIComponent(path.split('/')[2] ?? '').toUpperCase() || null
    if(!code){
      route = 'globe'
    }
  }

  return { route, params: new URLSearchParams(query), code }
}

export const countryLink = (code) => `#/country/${encodeURIComponent(code)}`

// `visit` goes up on every navigation, so reopening the same country counts as a new visit
// (the camera flies again before the report appears).
export function useHashRoute(){
  const [location, setLocation] = useState(() => ({ hash: window.location.hash, visit: 0 }))

  useEffect(() => {
    const update = () => setLocation((current) => ({ hash: window.location.hash, visit: current.visit + 1 }))
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])

  return useMemo(() => ({ ...parseHash(location.hash), hash: location.hash, visit: location.visit }), [location])
}

export function goTo(route){
  window.location.hash = ROUTES[route]
}

// Go to any hash, e.g. navigate('#/exchange?need=books').
export function navigate(hash){
  window.location.hash = hash
}

// Link to the Exchange with the "I need" form prefilled, e.g. exchangeNeedLink('learning-kits', 12).
export function exchangeNeedLink(itemSlug, quantity){
  const params = new URLSearchParams({ need: itemSlug })
  if(quantity) {
    params.set('qty', String(quantity))
  }
  return `${ROUTES.exchange}?${params}`
}
