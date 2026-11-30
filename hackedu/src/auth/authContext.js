// Shared auth state: { user, profile, hasProfile, isDemo, loading, error }.
// AuthProvider fills it in; any component reads it with useAuth().
import { createContext, useContext } from 'react'

export const AuthContext = createContext({ user: null, profile: null, hasProfile: false, isDemo: false, loading: false, error: null })

export function useAuth() {
  return useContext(AuthContext)
}
