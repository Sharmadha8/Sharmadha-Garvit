// All login/profile redirects in one place:
//   Exchange, Messages, Profile:  signed out → #/login, no profile → #/profile/setup
//   #/profile/setup:              signed out → #/login, profile done → back to the saved destination
//   #/login:                      already signed in → saved destination (or profile setup)
// The page the user was heading to (with any ?need=… prefill) is saved first and restored after.
// location.replace() keeps these hops out of the browser history, so Back doesn't loop.
import { useEffect } from 'react'
import { firebaseReady } from '../firebase'
import { useAuth } from './authContext'
import { rememberDestination, takeDestination } from './destination'

const NEEDS_PROFILE = ['exchange', 'messages', 'profile']

export function useAuthRedirects(route, hash) {
  const { user, hasProfile, loading, error } = useAuth()

  useEffect(() => {
    if (!firebaseReady || loading || error) return
    const go = (target) => { if (window.location.hash !== target) window.location.replace(target) }

    if (NEEDS_PROFILE.includes(route) || route === 'profileSetup') {
      if (!user) {
        rememberDestination(hash)
        go('#/login')
      } else if (route !== 'profileSetup' && !hasProfile) {
        rememberDestination(hash)
        go('#/profile/setup')
      } else if (route === 'profileSetup' && hasProfile) {
        go(takeDestination())
      }
      return
    }

    if (route === 'login' && user) go(hasProfile ? takeDestination() : '#/profile/setup')
  }, [route, hash, user, hasProfile, loading, error])
}
