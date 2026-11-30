// Send a request (or offer): an editable message, a quantity (at most what both sides can do)
// and the contact note you choose to share. No chat: the other side accepts or declines.
import { useState } from 'react'
import ConfirmDialog from '../ConfirmDialog'
import { itemLabel } from '../../exchange/config'
import { requestLimit } from '../../exchange/exchangeApi'

export default function RequestDialog({ mine, theirs, myOrg, contactNote, busy, onSend, onCancel }) {
  const { max } = requestLimit(mine, theirs)
  const item = itemLabel(mine.item).toLowerCase()
  const isRequest = mine.type === 'need'
  const [quantity, setQuantity] = useState(String(max))
  const [message, setMessage] = useState(isRequest
    ? `Hello, we're ${myOrg}. We'd like to reuse ${max} ${item} for our students. Could we collect them?`
    : `Hello, we're ${myOrg}. We have ${max} spare ${item} you could reuse. Would you like them?`)
  const [contact, setContact] = useState(contactNote ?? '')
  const [error, setError] = useState('')

  function send() {
    const value = Number(quantity)
    if (!Number.isInteger(value) || value < 1 || value > max) return setError(`Choose a number from 1 to ${max}.`)
    onSend({ quantity: value, message, fromContact: contact })
  }

  return (
    <ConfirmDialog title={isRequest ? `Request ${item} from ${theirs.ownerOrg}` : `Offer ${item} to ${theirs.ownerOrg}`} onCancel={onCancel}
      actions={[{ label: busy ? 'Sending…' : isRequest ? 'Send request' : 'Send offer', primary: true, onClick: send }]}>
      <div className="request-form">
        <div className="form-field">
          <label htmlFor="request-quantity">How many? (up to {max})</label>
          <input id="request-quantity" inputMode="numeric" value={quantity} onChange={(event) => { setQuantity(event.target.value); setError('') }}
            aria-invalid={Boolean(error)} aria-describedby={error ? 'request-quantity-error' : 'request-quantity-hint'} />
          {error ? <span className="field-error" id="request-quantity-error">{error}</span>
            : <span className="field-hint" id="request-quantity-hint">These are held for you until they answer.</span>}
        </div>
        <div className="form-field">
          <label htmlFor="request-message">Message</label>
          <textarea id="request-message" rows={3} maxLength={500} value={message} onChange={(event) => setMessage(event.target.value)} />
        </div>
        <div className="form-field">
          <label htmlFor="request-contact">Your contact note</label>
          <input id="request-contact" maxLength={300} value={contact} onChange={(event) => setContact(event.target.value)} placeholder="e.g. Ask for Ms. Ana at the school office, weekday afternoons" />
          <span className="field-hint">Shown once they accept. Add a phone number or email only if you want to.</span>
        </div>
      </div>
    </ConfirmDialog>
  )
}
