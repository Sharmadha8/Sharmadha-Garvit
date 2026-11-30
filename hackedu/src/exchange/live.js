// Live Firestore subscriptions for the Exchange page. Each returns an unsubscribe function.
// Queries use one equality filter each (no composite index needed); sorting happens here.
import { collection, doc, onSnapshot, query, where } from 'firebase/firestore'
import { db } from '../firebase'

// A just-written document has no server time yet; keep it at the top.
const newestFirst = (list) => list.sort((a, b) => (b.createdAt?.seconds ?? Infinity) - (a.createdAt?.seconds ?? Infinity))
const rows = (snapshot) => snapshot.docs.map((d) => ({ id: d.id, ...d.data() }))

export function watchMyListings(uid, onData, onError) {
  return onSnapshot(query(collection(db, 'listings'), where('ownerUid', '==', uid)), (s) => onData(newestFirst(rows(s))), onError)
}

// Requests I received and sent: two queries, delivered together as { incoming, outgoing }.
export function watchRequests(uid, onData, onError) {
  const latest = { incoming: null, outgoing: null }
  const emit = () => { if (latest.incoming && latest.outgoing) onData({ ...latest }) }
  const stopIn = onSnapshot(query(collection(db, 'requests'), where('toUid', '==', uid)),
    (s) => { latest.incoming = newestFirst(rows(s)); emit() }, onError)
  const stopOut = onSnapshot(query(collection(db, 'requests'), where('fromUid', '==', uid)),
    (s) => { latest.outgoing = newestFirst(rows(s)); emit() }, onError)
  return () => { stopIn(); stopOut() }
}

// The reuse counter (stats/global). Missing document = nothing reused yet.
export function watchStats(onData, onError) {
  return onSnapshot(doc(db, 'stats', 'global'),
    (s) => onData(s.exists() ? s.data() : { itemsReusedTotal: 0, itemsReusedInsteadOfBought: 0 }), onError)
}
