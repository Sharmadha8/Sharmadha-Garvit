// Firestore keeps writes queued while offline instead of failing, so a "Posting…" button could
// wait forever. settleWithin() lets the UI say something useful after a few seconds.
// The write is not cancelled: Firestore still sends it when the connection comes back.
export const OFFLINE_WRITE_MESSAGE = 'No connection right now. It will be sent when you’re back online (keep this tab open).'

export function settleWithin(promise, ms = 10000) {
  let timer
  const timeout = new Promise((resolve) => { timer = setTimeout(() => resolve({ timedOut: true }), ms) })
  return Promise.race([promise.then((value) => ({ value })), timeout]).finally(() => clearTimeout(timer))
}
