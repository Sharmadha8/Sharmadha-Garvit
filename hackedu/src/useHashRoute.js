// Tiny hash router.
//   "#/"                                  → the globe
//   "#/exchange"                          → the Resource Exchange
//   "#/exchange?need=learning-kits&qty=12" → the Exchange with the "I need" form prefilled
//   "#/login", "#/profile/setup", "#/profile", "#/messages" → account pages
// Hash links work with refresh, direct links, and the browser's back/forward buttons.
// Because the prefill lives in the URL, it can be saved and restored around a login redirect.
import { useEffect, useMemo, useState } from 'react'

export const ROUTES = { globe: '#/', exchange: '#/exchange' }

// Paths and the route name each one maps to. Anything else is the globe.
const PATHS = [
  ['/exchange', 'exchange'],
  ['/login', 'login'],
  ['/profile/setup', 'profileSetup'],
  ['/profile', 'profile'],
  ['/messages', 'messages'],
]

// "#/exchange?need=books" → { route: 'exchange', params: URLSearchParams }
export function parseHash(hash) {
  const [path, query = ''] = hash.replace(/^#/, '').split('?')
  const route = PATHS.find(([prefix]) => path === prefix || path.startsWith(prefix + '/'))?.[1] ?? 'globe'
  return { route, params: new URLSearchParams(query) }
}

export function useHashRoute() {
  const [hash, setHash] = useState(() => window.location.hash)

  useEffect(() => {
    const update = () => setHash(window.location.hash)
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])

  return useMemo(() => ({ ...parseHash(hash), hash }), [hash])
}

export function goTo(route) {
  window.location.hash = ROUTES[route]
}

// Go to any hash, e.g. navigate('#/messages?c=abc').
export function navigate(hash) {
  window.location.hash = hash
}

// Link to the Exchange with the "I need" form prefilled, e.g. exchangeNeedLink('learning-kits', 12).
export function exchangeNeedLink(itemSlug, quantity) {
  const params = new URLSearchParams({ need: itemSlug })
  if (quantity) params.set('qty', String(quantity))
  return `${ROUTES.exchange}?${params}`
}
