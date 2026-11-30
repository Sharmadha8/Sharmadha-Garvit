// Wraps pages that need an account. While sign-in is still resolving (or a redirect is
// about to happen) it shows a short status line instead of flashing the wrong page.
import { firebaseReady } from '../firebase'
import { useAuth } from './authContext'
import { friendlyError } from './friendlyErrors'

export default function AccountGate({ needsProfile = true, children }) {
  const { user, hasProfile, loading, error } = useAuth()

  if (!firebaseReady) {
    return <p className="page-status">The Resource Exchange needs the Firebase settings in hackedu/.env. See the README.</p>
  }
  if (error) return <p className="page-status" role="alert">{friendlyError(error)}</p>

  const ready = !loading && user && (!needsProfile || hasProfile)
  if (!ready) return <p className="page-status" role="status">Checking your sign-in…</p>
  return children
}
