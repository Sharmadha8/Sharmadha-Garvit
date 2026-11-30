// Watches the signed-in user and their profile, and shares both through AuthContext.
// `loading` stays true until we know the user AND whether their profile exists,
// so pages don't flash the wrong screen while Firebase starts up.
import { useEffect, useMemo, useState } from 'react'
import { onAuthStateChanged } from 'firebase/auth'
import { doc, onSnapshot } from 'firebase/firestore'
import { auth, db, firebaseReady } from '../firebase'
import { AuthContext } from './authContext'

export default function AuthProvider({ children }) {
  const [state, setState] = useState({ user: null, publicProfile: null, privateInfo: null, loading: firebaseReady, error: null })

  useEffect(() => {
    if (!firebaseReady) return

    let stopProfile = () => {}
    let stopPrivate = () => {}

    const stopAuth = onAuthStateChanged(auth, (user) => {
      stopProfile()
      stopPrivate()
      if (!user) {
        setState({ user: null, publicProfile: null, privateInfo: null, loading: false, error: null })
        return
      }

      // Two live documents: the public profile and the owner-only private details.
      // Wait until both have answered once before saying we're done loading.
      const loaded = { public: false, private: false }
      const answer = (part, patch) => {
        loaded[part] = true
        setState((current) => ({ ...current, ...patch, user, loading: !(loaded.public && loaded.private) }))
      }
      const fail = (error) => setState((current) => ({ ...current, user, loading: false, error }))

      setState({ user, publicProfile: null, privateInfo: null, loading: true, error: null })
      stopProfile = onSnapshot(doc(db, 'users', user.uid),
        (snapshot) => answer('public', { publicProfile: snapshot.exists() ? snapshot.data() : null }), fail)
      stopPrivate = onSnapshot(doc(db, 'users', user.uid, 'private', 'info'),
        (snapshot) => answer('private', { privateInfo: snapshot.exists() ? snapshot.data() : null }), fail)
    })

    return () => {
      stopAuth()
      stopProfile()
      stopPrivate()
    }
  }, [])

  const value = useMemo(() => {
    const { user, publicProfile, privateInfo, loading, error } = state
    // A profile counts as set up once both parts exist and it has a location.
    const hasProfile = Boolean(publicProfile && privateInfo?.lat != null)
    const profile = publicProfile ? { ...publicProfile, private: privateInfo } : null
    return { user, profile, hasProfile, loading, error }
  }, [state])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
