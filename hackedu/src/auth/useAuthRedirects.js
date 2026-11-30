// Send signed-out users to login, then return them to their page.
import { useEffect } from 'react'
import { firebaseReady } from '../firebase'
import { useAuth } from './authContext'
import { rememberDestination, takeDestination } from './destination'

const NEEDS_PROFILE = ['tracker', 'exchange', 'profile']

export function useAuthRedirects(route, hash){
  const { user, profile, hasProfile, loading, error } = useAuth()
  const role = profile?.role

  useEffect(() => {
    if(!firebaseReady || loading || error) {
      return
    }
    const go = (target) => { if(window.location.hash !== target) {
      window.location.replace(target)
    } }

    if(NEEDS_PROFILE.includes(route) || route === 'profileSetup'){
      if(!user){
        rememberDestination(hash)
        go('#/login')
      } else if(route !== 'profileSetup' && !hasProfile){
        rememberDestination(hash)
        go('#/setup')
      } else if(route === 'profileSetup' && hasProfile){
        go(takeDestination(role))
      }
      return
    }

    if(route === 'login' && user) {
      go(hasProfile ? takeDestination(role) : '#/setup')
    }
  }, [route, hash, user, hasProfile, role, loading, error])
}
