// Wraps pages that need an account. While sign-in is still resolving (or a redirect is
// about to happen) it shows a short status line instead of flashing the wrong page.
// Without Firebase settings it shows the setup checklist (also printed in the console).
import { firebaseReady, SETUP_CHECKLIST } from '../firebase'
import { useAuth } from './authContext'
import { friendlyError } from './friendlyErrors'

function SetupChecklist() {
  return (
    <main className="auth-page">
      <div className="auth-card">
        <h1>Accounts aren’t set up yet</h1>
        <p className="auth-lead">The globe and country reports work without an account. The Tracker and Exchange need Firebase:</p>
        <ol className="setup-steps">{SETUP_CHECKLIST.map((step) => <li key={step}>{step}</li>)}</ol>
        <a className="panel-btn" href="#/">Back to the globe</a>
      </div>
    </main>
  )
}

export default function AccountGate({ needsProfile = true, children }) {
  const { user, hasProfile, loading, error } = useAuth()

  if (!firebaseReady) return <SetupChecklist />
  if (error) return <p className="page-status" role="alert">{friendlyError(error)}</p>

  const ready = !loading && user && (!needsProfile || hasProfile)
  if (!ready) return <p className="page-status" role="status">Checking your sign-in…</p>
  return children
}
