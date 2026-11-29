// My matches (as the school or the donor), live, newest first.
// Pending matches can be marked transferred or cancelled by either side.
import { useEffect, useState } from 'react'
import { collection, onSnapshot, orderBy, query, where } from 'firebase/firestore'
import { Check, X } from 'lucide-react'
import { db } from '../../firebase'
import { itemLabel } from '../../exchange/config'
import { friendlyError } from '../../auth/friendlyErrors'

const STATUS = { pending: 'Pending', transferred: 'Transferred', cancelled: 'Cancelled' }

export default function MatchesList({ uid, onComplete, onCancel }) {
  const [asSchool, setAsSchool] = useState(null)
  const [asDonor, setAsDonor] = useState(null)
  const [error, setError] = useState(null)

  // Two queries (I'm the need owner / I'm the spare owner), merged below.
  useEffect(() => {
    const listen = (field, set) => onSnapshot(
      query(collection(db, 'matches'), where(field, '==', uid), orderBy('createdAt', 'desc')),
      (snapshot) => set(snapshot.docs.map((d) => ({ id: d.id, ...d.data() }))),
      setError,
    )
    const stopA = listen('needOwnerUid', setAsSchool)
    const stopB = listen('spareOwnerUid', setAsDonor)
    return () => { stopA(); stopB() }
  }, [uid])

  if (error) return <p className="auth-error" role="alert">{friendlyError(error)}</p>
  if (!asSchool || !asDonor) return <p className="empty" role="status">Loading your matches…</p>
  const matches = [...asSchool, ...asDonor].sort((a, b) => (b.createdAt?.seconds ?? Infinity) - (a.createdAt?.seconds ?? Infinity))
  if (!matches.length) return <p className="empty">No matches yet. Request or offer items from your search results or a conversation.</p>

  return (
    <ul className="match-list">
      {matches.map((match) => (
        <li key={match.id}>
          <div>
            <p className="match-donor">
              {match.quantity} {itemLabel(match.item).toLowerCase()}
              <span className={`status-pill is-${match.status}`}>{STATUS[match.status]}</span>
            </p>
            <p className="match-meta">
              From {match.spareOrg} to {match.needOrg}
              {match.status === 'transferred' && (match.replacedPurchase ? ' · replaced a planned purchase' : ' · did not replace a purchase')}
            </p>
          </div>
          <span />
          {match.status === 'pending' && (
            <div className="match-actions">
              <button type="button" className="panel-btn is-primary" onClick={() => onComplete(match)}>
                <Check size={15} strokeWidth={1.5} aria-hidden="true" /> Mark transferred
              </button>
              <button type="button" className="panel-btn" onClick={() => onCancel(match)}>
                <X size={15} strokeWidth={1.5} aria-hidden="true" /> Cancel
              </button>
            </div>
          )}
        </li>
      ))}
    </ul>
  )
}
