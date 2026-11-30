// My listings, live. Each can search for matches again or be closed when nothing is reserved.
import { useEffect, useState } from 'react'
import { collection, onSnapshot, query, where } from 'firebase/firestore'
import { db } from '../../firebase'
import { conditionLabel, itemLabel } from '../../exchange/config'
import { friendlyError } from '../../auth/friendlyErrors'

const STATUS = { open: 'Open', fulfilled: 'Fulfilled', closed: 'Closed' }
// A just-posted listing has no server time yet; keep it at the top.
const sortNewestFirst = (list) => list.sort((a, b) => (b.createdAt?.seconds ?? Infinity) - (a.createdAt?.seconds ?? Infinity))

export default function MyListings({ uid, onFindMatches, onClose }) {
  const [state, setState] = useState({ listings: null, error: null })

  useEffect(() => {
    // One equality filter (no composite index needed); newest first is sorted here.
    const q = query(collection(db, 'listings'), where('ownerUid', '==', uid))
    return onSnapshot(q,
      (snapshot) => setState({ listings: sortNewestFirst(snapshot.docs.map((d) => ({ id: d.id, ...d.data() }))), error: null }),
      (error) => setState({ listings: [], error }))
  }, [uid])

  if (state.error) return <p className="auth-error" role="alert">{friendlyError(state.error)}</p>
  if (!state.listings) return <p className="empty" role="status">Loading your listings…</p>
  if (!state.listings.length) return <p className="empty">You haven’t posted anything yet. Use “I need” or “I have spare”.</p>

  return (
    <ul className="match-list">
      {state.listings.map((listing) => (
        <li key={listing.id}>
          <div>
            <p className="match-donor">
              {listing.type === 'need' ? 'Need' : 'Spare'}: {listing.quantity} {itemLabel(listing.item).toLowerCase()}
              <span className={`status-pill is-${listing.status}`}>{STATUS[listing.status]}</span>
            </p>
            <p className="match-meta">
              {listing.quantityReserved > 0 && `${listing.quantityReserved} reserved in pending matches · `}
              {listing.type === 'spare' ? conditionLabel(listing.condition) : listing.acceptsNeedsRepair ? 'Accepts repairs' : 'No repairs'}
              {' · '}{listing.locationLabel}
            </p>
          </div>
          <span />
          {listing.status === 'open' && (
            <div className="match-actions">
              <button type="button" className="panel-btn" onClick={() => onFindMatches(listing)}>Find matches</button>
              <button type="button" className="panel-btn" onClick={() => onClose(listing)} disabled={listing.quantityReserved > 0}
                title={listing.quantityReserved > 0 ? 'Finish or cancel pending matches first' : undefined}>Close</button>
            </div>
          )}
        </li>
      ))}
    </ul>
  )
}
