// Shared auth state: { user, profile, hasProfile, loading, error }.
// AuthProvider fills it in; any component reads it with useAuth().
import { createContext, useContext } from 'react'

export const AuthContext = createContext({ user: null, profile: null, hasProfile: false, loading: false, error: null })

export function useAuth() {
  return useContext(AuthContext)
}
