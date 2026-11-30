// Remembers where the user was heading (including any prefill in the URL, e.g.
// #/exchange?need=learning-kits&qty=12) before a login or profile-setup redirect,
// so we can send them back afterwards.
// sessionStorage: survives the redirect and a refresh, cleared when the tab closes.
import { ROLE_HOME } from '../profile/options'

const KEY = 'ecoscope-return-to'

export function rememberDestination(hash) {
  // Never remember the login or setup pages themselves.
  if (!hash || hash.startsWith('#/login') || hash.startsWith('#/setup') || hash.startsWith('#/profile/setup')) return
  try { sessionStorage.setItem(KEY, hash) } catch { /* storage blocked: fall back to the default */ }
}

// Read and clear the saved destination. With none saved, schools land on the Tracker
// and donors on the Exchange.
export function takeDestination(role) {
  let hash = null
  try {
    hash = sessionStorage.getItem(KEY)
    sessionStorage.removeItem(KEY)
  } catch { /* storage blocked */ }
  return hash || ROLE_HOME[role] || '#/tracker'
}
