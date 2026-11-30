// Save the destination through login. sessionStorage lasts until the tab closes.
import { ROLE_HOME } from '../profile/options'

const KEY = 'ecoscope-return-to'

export function rememberDestination(hash){
  // Never remember the login or setup pages themselves.
  if(!hash || hash.startsWith('#/login') || hash.startsWith('#/setup') || hash.startsWith('#/profile/setup')) {
    return
  }
  try{
    sessionStorage.setItem(KEY, hash)
  } catch {
    // Some browsers block storage. The default page still works.
  }
}

// Read and clear the saved destination. With none saved, schools land on the Tracker
// and donors on the Exchange.
export function takeDestination(role){
  let hash = null
  try{
    hash = sessionStorage.getItem(KEY)
    sessionStorage.removeItem(KEY)
  } catch { /* storage blocked */ }
  if(hash){
    return hash
  }
  return ROLE_HOME[role] || '#/tracker'
}
