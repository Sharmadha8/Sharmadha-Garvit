// My matches (as the school or the donor), live, newest first.
// Pending matches can be marked transferred or cancelled by either side.
import { useEffect, useState } from 'react'
import { collection, onSnapshot, query, where } from 'firebase/firestore'
import { Check, X } from 'lucide-react'
import { db } from '../../firebase'
import { itemLabel } from '../../exchange/config'
import { friendlyError } from '../../auth/friendlyErrors'
import { placeholderMatches, SHOW_PLACEHOLDER_MATCHES } from '../../exchange/placeholderMatches'

const STATUS = { pending: 'Pending', transferred: 'Transferred', cancelled: 'Cancelled' }

export default function MatchesList({ uid, myOrg, onComplete, onCancel }) {
  const [asSchool, setAsSchool] = useState(null)
  const [asDonor, setAsDonor] = useState(null)
  const [error, setError] = useState(null)

  // Two queries (I'm the need owner / I'm the spare owner), merged below.
  useEffect(() => {
    const listen = (field, set) => onSnapshot(
      // One equality filter (no composite index needed); sorted newest first below.
      query(collection(db, 'matches'), where(field, '==', uid)),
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
  const emptyText = 'No matches yet. Request or offer items from your search results or a conversation.'
  if (!matches.length && !SHOW_PLACEHOLDER_MATCHES) return <p className="empty">{emptyText}</p>

  // TEMPORARY for the tech demo: example matches while there are no real ones (see placeholderMatches.js).
  if (!matches.length) {
    return (
      <>
        <p className="empty">{emptyText}</p>
        <p className="placeholder-note">Examples of what matches look like (placeholders for the demo, not real listings):</p>
        <ul className="match-list is-placeholder">
          {placeholderMatches(myOrg).map((match) => (
            <li key={match.id}>
              <div>
                <p className="match-donor">
                  {match.quantity} {itemLabel(match.item).toLowerCase()}
                  <span className={`status-pill is-${match.status}`}>{STATUS[match.status]}</span>
                  <span className="status-pill is-example">Example</span>
                </p>
                <p className="match-meta">
                  From {match.spareOrg} to {match.needOrg}
                  {match.status === 'transferred' && (match.replacedPurchase ? ' · replaced a planned purchase' : ' · did not replace a purchase')}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </>
    )
  }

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
