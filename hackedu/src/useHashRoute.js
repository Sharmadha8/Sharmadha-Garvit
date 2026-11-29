// Tiny hash router.
//   "#/"                                  → the globe
//   "#/exchange"                          → the Resource Exchange
//   "#/exchange?need=learning-kits&qty=12" → the Exchange with the "I need" form prefilled
// Hash links work with refresh, direct links, and the browser's back/forward buttons.
// Because the prefill lives in the URL, it can be saved and restored around a login redirect.
import { useEffect, useMemo, useState } from 'react'

export const ROUTES = { globe: '#/', exchange: '#/exchange' }

// "#/exchange?need=books" → { route: 'exchange', params: URLSearchParams }
export function parseHash(hash) {
  const [path, query = ''] = hash.replace(/^#/, '').split('?')
  const route = path.startsWith('/exchange') ? 'exchange' : 'globe'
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

// Link to the Exchange with the "I need" form prefilled, e.g. exchangeNeedLink('learning-kits', 12).
export function exchangeNeedLink(itemSlug, quantity) {
  const params = new URLSearchParams({ need: itemSlug })
  if (quantity) params.set('qty', String(quantity))
  return `${ROUTES.exchange}?${params}`
}
