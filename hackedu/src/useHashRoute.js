// Tiny hash router: "#/" is the globe, "#/exchange" is the Resource Exchange.
// Hash links work with refresh, direct links, and the browser's back/forward buttons.
import { useEffect, useState } from 'react'

export const ROUTES = { globe: '#/', exchange: '#/exchange' }

function routeFromHash() {
  return window.location.hash.startsWith('#/exchange') ? 'exchange' : 'globe'
}

export function useHashRoute() {
  const [route, setRoute] = useState(routeFromHash)

  useEffect(() => {
    const update = () => setRoute(routeFromHash())
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])

  return route
}

export function goTo(route) {
  window.location.hash = ROUTES[route]
}
