// All login/profile redirects in one place:
//   Tracker, Exchange, Profile:   signed out → #/login, no profile → #/setup
//   #/setup:              signed out → #/login, profile done → back to the saved destination
//   #/login:                      already signed in → saved destination (or profile setup)
// With no saved destination, schools land on the Tracker and donors on the Exchange.
// The page the user was heading to (with any ?need=… prefill) is saved first and restored after.
// location.replace() keeps these hops out of the browser history, so Back doesn't loop.
import { useEffect } from 'react'
import { firebaseReady } from '../firebase'
import { useAuth } from './authContext'
import { rememberDestination, takeDestination } from './destination'

const NEEDS_PROFILE = ['tracker', 'exchange', 'profile']

export function useAuthRedirects(route, hash) {
  const { user, profile, hasProfile, loading, error } = useAuth()
  const role = profile?.role

  useEffect(() => {
    if (!firebaseReady || loading || error) return
    const go = (target) => { if (window.location.hash !== target) window.location.replace(target) }

    if (NEEDS_PROFILE.includes(route) || route === 'profileSetup') {
      if (!user) {
        rememberDestination(hash)
        go('#/login')
      } else if (route !== 'profileSetup' && !hasProfile) {
        rememberDestination(hash)
        go('#/setup')
      } else if (route === 'profileSetup' && hasProfile) {
        go(takeDestination(role))
      }
      return
    }

    if (route === 'login' && user) go(hasProfile ? takeDestination(role) : '#/setup')
  }, [route, hash, user, hasProfile, role, loading, error])
}
