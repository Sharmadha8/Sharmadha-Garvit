// Remembers where the user was heading (including any prefill in the URL) before a
// login or profile-setup redirect, so we can send them back afterwards.
// sessionStorage: survives the redirect and a refresh, cleared when the tab closes.
const KEY = 'ecoscope-return-to'
const DEFAULT_DESTINATION = '#/exchange'

export function rememberDestination(hash) {
  // Never remember the login or setup pages themselves.
  if (!hash || hash.startsWith('#/login') || hash.startsWith('#/setup') || hash.startsWith('#/profile/setup')) return
  try { sessionStorage.setItem(KEY, hash) } catch { /* storage blocked: fall back to the default */ }
}

// Read and clear the saved destination.
export function takeDestination() {
  let hash = null
  try {
    hash = sessionStorage.getItem(KEY)
    sessionStorage.removeItem(KEY)
  } catch { /* storage blocked */ }
  return hash || DEFAULT_DESTINATION
}
