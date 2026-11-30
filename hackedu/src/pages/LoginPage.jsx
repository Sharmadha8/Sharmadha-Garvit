// Login (#/login): "Try the demo" (anonymous sign-in, no account needed), Google, or
// email and password (sign in / create account / reset).
// After sign-in, App's redirect logic sends the user on (profile setup or their destination).
// Demo users get a ready-made demo school profile (see AuthProvider), so they skip setup.
import { useState } from 'react'
import {
  createUserWithEmailAndPassword, GoogleAuthProvider, sendPasswordResetEmail, signInAnonymously, signInWithEmailAndPassword, signInWithPopup,
} from 'firebase/auth'
import { PlayCircle } from 'lucide-react'
import { auth } from '../firebase'
import { friendlyError } from '../auth/friendlyErrors'

export default function LoginPage() {
  const [mode, setMode] = useState('signin') // 'signin' | 'create' | 'reset'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function run(task, describe = friendlyError) {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await task()
    } catch (caught) {
      setError(describe(caught))
    }
    setBusy(false)
  }

  // Demo: anonymous sign-in. If the project hasn't enabled Anonymous sign-in, say exactly that.
  const tryDemo = () => run(() => signInAnonymously(auth), (caught) => (
    ['auth/operation-not-allowed', 'auth/admin-restricted-operation'].includes(caught?.code)
      ? 'The demo isn’t switched on for this project yet. In Firebase → Authentication → Sign-in method, enable Anonymous.'
      : friendlyError(caught)))

  const continueWithGoogle = () => run(() => signInWithPopup(auth, new GoogleAuthProvider()))

  function submit(event) {
    event.preventDefault()
    // Check the obvious things here, so the message is clear and no request is wasted.
    if (!email.trim()) return setError('Enter your email address.')
    if (mode !== 'reset' && !password) return setError('Enter your password.')
    if (mode === 'reset') {
      run(async () => {
        try {
          await sendPasswordResetEmail(auth, email.trim())
        } catch (error) {
          // "No such account" must look the same as success, so emails can't be probed.
          // Other problems (bad email format, network) are still shown.
          if (error?.code !== 'auth/user-not-found' && error?.code !== 'auth/invalid-credential') throw error
        }
        setNotice('If there’s an account for that email, a reset link is on its way.')
      })
      return
    }
    run(() => (mode === 'create'
      ? createUserWithEmailAndPassword(auth, email.trim(), password)
      : signInWithEmailAndPassword(auth, email.trim(), password)))
  }

  const heading = { signin: 'Sign in', create: 'Create an account', reset: 'Reset your password' }[mode]

  return (
    <main className="auth-page">
      <div className="auth-card">
        <h1>{heading}</h1>
        <p className="auth-lead">Sign in to use the Transition Tracker and the Exchange. The globe and country reports stay open to everyone.</p>

        {mode !== 'reset' && (
          <>
            <button type="button" className="demo-btn" onClick={tryDemo} disabled={busy}>
              <PlayCircle size={22} strokeWidth={1.5} aria-hidden="true" />
              <span>
                <strong>Try the demo</strong>
                <small>No account needed. You’ll be a demo school in Maputo, Mozambique, with a sample class.</small>
              </span>
            </button>
            <p className="auth-divider"><span>or sign in</span></p>
            <button type="button" className="google-btn" onClick={continueWithGoogle} disabled={busy}>
              <span className="google-mark" aria-hidden="true">G</span>
              Continue with Google
            </button>
            <p className="auth-divider"><span>or use email</span></p>
          </>
        )}

        <form onSubmit={submit} className="auth-form" noValidate>
          <div className="form-field">
            <label htmlFor="login-email">Email</label>
            <input id="login-email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
          </div>
          {mode !== 'reset' && (
            <div className="form-field">
              <label htmlFor="login-password">Password</label>
              <input id="login-password" type="password" autoComplete={mode === 'create' ? 'new-password' : 'current-password'}
                value={password} onChange={(event) => setPassword(event.target.value)} required />
              {mode === 'create' && <span className="field-hint">At least 6 characters.</span>}
            </div>
          )}

          {error && <p className="auth-error" role="alert">{error}</p>}
          {notice && <p className="auth-notice" role="status">{notice}</p>}

          <button type="submit" className="panel-btn is-primary auth-submit" disabled={busy}>
            {busy ? 'Please wait…' : mode === 'create' ? 'Create account' : mode === 'reset' ? 'Send reset link' : 'Sign in'}
          </button>
        </form>

        <div className="auth-switch">
          {mode === 'signin' && (
            <>
              <button type="button" className="link-btn" onClick={() => setMode('create')}>New here? Create an account</button>
              <button type="button" className="link-btn" onClick={() => setMode('reset')}>Forgot password?</button>
            </>
          )}
          {mode !== 'signin' && (
            <button type="button" className="link-btn" onClick={() => setMode('signin')}>Back to sign in</button>
          )}
        </div>
      </div>
    </main>
  )
}
