// Watches the signed-in user and their profile, and shares both through AuthContext.
// `loading` stays true until we know the user AND whether their profile exists,
// so pages don't flash the wrong screen while Firebase starts up.
// Demo mode: an anonymous user with no profile gets the demo school profile created here,
// so it works the same after a refresh or if the first attempt was interrupted.
import { useEffect, useMemo, useState } from 'react'
import { onAuthStateChanged } from 'firebase/auth'
import { doc, onSnapshot } from 'firebase/firestore'
import { auth, db, firebaseReady } from '../firebase'
import { createDemoAccount } from '../profile/profileApi'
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
      const latest = { public: undefined, private: undefined }
      let creatingDemo = false
      const fail = (error) => setState((current) => ({ ...current, user, loading: false, error }))
      const answer = (part, data) => {
        latest[part] = data
        const bothAnswered = latest.public !== undefined && latest.private !== undefined
        const needsDemo = bothAnswered && user.isAnonymous && !latest.public
        if (needsDemo && !creatingDemo) {
          creatingDemo = true
          createDemoAccount(user).catch(fail)
        }
        setState((current) => ({
          ...current, user, publicProfile: latest.public ?? null, privateInfo: latest.private ?? null,
          loading: !bothAnswered || needsDemo,
        }))
      }

      setState({ user, publicProfile: null, privateInfo: null, loading: true, error: null })
      stopProfile = onSnapshot(doc(db, 'users', user.uid),
        (snapshot) => answer('public', snapshot.exists() ? snapshot.data() : null), fail)
      stopPrivate = onSnapshot(doc(db, 'users', user.uid, 'private', 'info'),
        (snapshot) => answer('private', snapshot.exists() ? snapshot.data() : null), fail)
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
    const isDemo = Boolean(user?.isAnonymous || publicProfile?.isDemo)
    return { user, profile, hasProfile, isDemo, loading, error }
  }, [state])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
