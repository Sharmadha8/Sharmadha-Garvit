// Requests I received and sent, live. Actions depend on the step:
//   received + waiting  → Accept (choose a contact note) / Decline
//   sent + waiting      → Cancel
//   accepted            → both orgs' contact notes, "Mark as given", Cancel
//   given / declined / cancelled → a short status line
import { CheckCircle2, Handshake, X } from 'lucide-react'
import { itemLabel } from '../../exchange/config'

const STATUS = { pending: 'Waiting for an answer', accepted: 'Accepted', given: 'Given', declined: 'Declined', cancelled: 'Cancelled' }

function RequestCard({ request, incoming, onAccept, onDecline, onCancel, onGiven }) {
  const other = incoming ? request.fromOrg : request.toOrg
  const theirContact = incoming ? request.fromContact : request.toContact
  const myContact = incoming ? request.toContact : request.fromContact
  const what = `${request.quantity} ${itemLabel(request.item).toLowerCase()}`

  return (
    <li className={`request-card report-glass is-${request.status}`}>
      <div className="request-head">
        <p className="match-org">{incoming ? `${other} → you` : `You → ${other}`}: {what}</p>
        <span className={`status-pill is-${request.status}`}>{STATUS[request.status]}</span>
      </div>
      {request.message && <p className="request-message">“{request.message}”</p>}

      {request.status === 'accepted' && (
        <div className="contact-box">
          <p><strong>{other}</strong>: {theirContact || 'No contact note shared.'}</p>
          <p className="field-hint">You shared: {myContact || 'no contact note'}</p>
        </div>
      )}
      {request.status === 'given' && (
        <p className="summary-empty">{what} reused{request.replacedPurchase ? ' instead of buying new' : ''}.</p>
      )}

      <div className="panel-actions">
        {incoming && request.status === 'pending' && (
          <>
            <button type="button" className="panel-btn is-primary" onClick={() => onAccept(request)}><Handshake size={15} strokeWidth={1.5} aria-hidden="true" /> Accept</button>
            <button type="button" className="panel-btn" onClick={() => onDecline(request)}><X size={15} strokeWidth={1.5} aria-hidden="true" /> Decline</button>
          </>
        )}
        {request.status === 'accepted' && (
          <button type="button" className="panel-btn is-primary" onClick={() => onGiven(request)}><CheckCircle2 size={15} strokeWidth={1.5} aria-hidden="true" /> Mark as given</button>
        )}
        {((!incoming && request.status === 'pending') || request.status === 'accepted') && (
          <button type="button" className="panel-btn" onClick={() => onCancel(request)}>Cancel request</button>
        )}
      </div>
    </li>
  )
}

export default function RequestsList({ incoming, outgoing, ...actions }) {
  if (!incoming.length && !outgoing.length) {
    return <p className="summary-empty">No requests yet. Find a match and press Request or Offer.</p>
  }
  return (
    <div className="requests">
      {incoming.length > 0 && (
        <section aria-labelledby="incoming-title">
          <h3 id="incoming-title">Received</h3>
          <ul className="match-list">{incoming.map((r) => <RequestCard key={r.id} request={r} incoming {...actions} />)}</ul>
        </section>
      )}
      {outgoing.length > 0 && (
        <section aria-labelledby="outgoing-title">
          <h3 id="outgoing-title">Sent</h3>
          <ul className="match-list">{outgoing.map((r) => <RequestCard key={r.id} request={r} incoming={false} {...actions} />)}</ul>
        </section>
      )}
    </div>
  )
}
