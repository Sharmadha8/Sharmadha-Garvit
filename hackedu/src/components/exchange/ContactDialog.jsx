// Write the first message to another organisation. The text is prefilled and editable.
import { useEffect, useRef, useState } from 'react'
import { MAX_MESSAGE_LENGTH } from '../../messages/messagesApi'

export default function ContactDialog({ listing, defaultText, busy, onSend, onCancel }) {
  const dialog = useRef(null)
  const [text, setText] = useState(defaultText)

  useEffect(() => {
    const element = dialog.current
    element.showModal()
    element.querySelector('textarea')?.focus()
    return () => element.close()
  }, [])

  return (
    <dialog className="explore-dialog confirm-dialog" ref={dialog} aria-labelledby="contact-title"
      onCancel={(event) => { event.preventDefault(); onCancel() }}>
      <h2 id="contact-title">Message {listing.ownerOrg}</h2>
      <form onSubmit={(event) => { event.preventDefault(); if (text.trim()) onSend(text) }}>
        <div className="form-field">
          <label htmlFor="contact-text">Message</label>
          <textarea id="contact-text" rows={4} maxLength={MAX_MESSAGE_LENGTH} value={text} onChange={(event) => setText(event.target.value)} />
        </div>
        <p className="panel-note">Only your organisation name is shared. Emails and phone numbers stay private unless you type them in.</p>
        <div className="confirm-actions">
          <button type="button" className="panel-btn" onClick={onCancel}>Cancel</button>
          <button type="submit" className="panel-btn is-primary" disabled={busy || !text.trim()}>{busy ? 'Sending…' : 'Send message'}</button>
        </div>
      </form>
    </dialog>
  )
}
