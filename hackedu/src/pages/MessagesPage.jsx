// Messages (#/messages, #/messages?c=<conversation id>).
// Left: my conversations (other organisation, item, last message, time, unread badge).
// Right: the open thread, live, with a send box. On narrow screens: list first, then the
// thread with a Back button. The donor can "Offer items" to create a match from here.
import { useEffect, useRef, useState } from 'react'
import { doc, getDoc } from 'firebase/firestore'
import { ArrowLeft, Gift, Send } from 'lucide-react'
import { db } from '../firebase'
import { useAuth } from '../auth/authContext'
import { friendlyError } from '../auth/friendlyErrors'
import { useConversations } from '../messages/conversationsContext'
import { listenToMessages, markRead, MAX_MESSAGE_LENGTH, sendMessage } from '../messages/messagesApi'
import { createMatch, isExchangeError } from '../exchange/exchangeApi'
import { availableQuantity, offerQuantity } from '../exchange/matching'
import { itemLabel } from '../exchange/config'
import ConfirmDialog from '../components/exchange/ConfirmDialog'
import { OFFLINE_WRITE_MESSAGE, settleWithin } from '../exchange/offline'
import { navigate } from '../useHashRoute'

const timeFormat = new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
const when = (timestamp) => (timestamp?.toDate ? timeFormat.format(timestamp.toDate()) : 'Sending…')
const otherUid = (conversation, me) => conversation.participantUids.find((uid) => uid !== me)

function Thread({ conversation, me, myOrg, onBack }) {
  const [messages, setMessages] = useState(null)
  const [error, setError] = useState(null)
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [offer, setOffer] = useState(null) // { need, spare } when the donor can offer
  const [confirmOffer, setConfirmOffer] = useState(false)
  const [notice, setNotice] = useState('')
  const end = useRef(null)
  const other = otherUid(conversation, me)

  // Live messages for this thread.
  useEffect(() => listenToMessages(conversation.id, setMessages, setError), [conversation.id])

  // Reading the thread clears my unread count (also when new messages arrive while it's open).
  const unread = conversation.unreadBy?.[me] ?? 0
  useEffect(() => { if (unread > 0) markRead(conversation, me).catch(() => {}) }, [unread, conversation, me])

  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }) }, [messages])

  // "Offer items" shows for the spare's owner while both listings can still match.
  useEffect(() => {
    let cancelled = false
    if (!conversation.needId || !conversation.spareId) return undefined
    Promise.all([getDoc(doc(db, 'listings', conversation.needId)), getDoc(doc(db, 'listings', conversation.spareId))])
      .then(([needSnap, spareSnap]) => {
        if (cancelled || !needSnap.exists() || !spareSnap.exists()) return
        const need = { id: needSnap.id, ...needSnap.data() }
        const spare = { id: spareSnap.id, ...spareSnap.data() }
        const canOffer = spare.ownerUid === me && need.status === 'open' && spare.status === 'open' && offerQuantity(need, spare) > 0
        setOffer(canOffer ? { need, spare } : null)
      })
      .catch(() => {})
    return () => { cancelled = true }
  }, [conversation.needId, conversation.spareId, me, notice])

  async function send(event) {
    event.preventDefault()
    if (!text.trim()) return
    setSending(true)
    try {
      const result = await settleWithin(sendMessage({ conversation, me, text }))
      setText('')
      setNotice(result.timedOut ? `Your message is waiting to send. ${OFFLINE_WRITE_MESSAGE}` : '')
    } catch (sendError) {
      setNotice(friendlyError(sendError))
    }
    setSending(false)
  }

  async function makeOffer() {
    setConfirmOffer(false)
    try {
      const match = await createMatch({ needId: offer.need.id, spareId: offer.spare.id, uid: me })
      const item = itemLabel(match.item).toLowerCase()
      await sendMessage({ conversation, me, text: `${myOrg} offered ${match.quantity} ${item}. Please mark it transferred in Matches after the handover.` })
      setNotice(`Offered ${match.quantity} ${item}. It's reserved until one of you marks it transferred or cancels.`)
    } catch (offerError) {
      setNotice(isExchangeError(offerError) ? offerError.message : friendlyError(offerError))
    }
  }

  return (
    <section className="thread" aria-label={`Conversation with ${conversation.participantOrgs?.[other] ?? 'organisation'}`}>
      <header className="thread-header">
        <button type="button" className="icon-btn thread-back" onClick={onBack} aria-label="Back to conversations">
          <ArrowLeft size={18} strokeWidth={1.5} aria-hidden="true" />
        </button>
        <div>
          <h2>{conversation.participantOrgs?.[other] ?? 'Organisation'}</h2>
          <p className="match-meta">About {itemLabel(conversation.item).toLowerCase()}</p>
        </div>
        {offer && (
          <button type="button" className="panel-btn is-primary" onClick={() => setConfirmOffer(true)}>
            <Gift size={15} strokeWidth={1.5} aria-hidden="true" /> Offer items
          </button>
        )}
      </header>

      {notice && <p className="toast" role="status">{notice}</p>}
      <ol className="thread-messages" aria-live="polite">
        {error && <li className="auth-error">{friendlyError(error)}</li>}
        {!messages && !error && <li className="empty">Loading messages…</li>}
        {messages?.map((message) => (
          <li key={message.id} className={message.senderUid === me ? 'bubble is-mine' : 'bubble'}>
            <p>{message.text}</p>
            <span>{when(message.createdAt)}</span>
          </li>
        ))}
        <li ref={end} aria-hidden="true" />
      </ol>

      <form className="ask-form thread-form" onSubmit={send}>
        <label htmlFor="thread-input" className="visually-hidden">Write a message</label>
        <input id="thread-input" value={text} maxLength={MAX_MESSAGE_LENGTH} placeholder="Write a message"
          onChange={(event) => setText(event.target.value)} />
        <button type="submit" className="icon-btn ask-send" aria-label="Send message" disabled={sending || !text.trim()}>
          <Send size={16} strokeWidth={1.5} aria-hidden="true" />
        </button>
      </form>
      <p className="panel-note">No emails or phone numbers are shared unless you type them in.</p>

      {confirmOffer && offer && (
        <ConfirmDialog title="Offer these items?" onCancel={() => setConfirmOffer(false)}
          actions={[{ label: `Reserve ${offerQuantity(offer.need, offer.spare)}`, primary: true, onClick: makeOffer }]}>
          <p>
            Reserve <strong>{offerQuantity(offer.need, offer.spare)} {itemLabel(offer.spare.item).toLowerCase()}</strong> of your
            {' '}{availableQuantity(offer.spare)} available for {offer.need.ownerOrg}.
          </p>
        </ConfirmDialog>
      )}
    </section>
  )
}

export default function MessagesPage({ params }) {
  const { user, profile } = useAuth()
  const { conversations, loading, error } = useConversations()
  const openId = params?.get('c') ?? null
  const open = conversations.find((conversation) => conversation.id === openId) ?? null
  const me = user.uid
  const openConversation = (id) => navigate(id ? `#/messages?c=${encodeURIComponent(id)}` : '#/messages')

  return (
    <main className="messages-page">
      <div className={open ? 'messages-layout has-thread' : 'messages-layout'}>
        <section className="conversation-list" aria-labelledby="messages-title">
          <h1 id="messages-title">Messages</h1>
          {error && <p className="auth-error" role="alert">{friendlyError(error)}</p>}
          {loading && <p className="empty" role="status">Loading conversations…</p>}
          {!loading && !error && conversations.length === 0 && (
            <p className="empty">No conversations yet. Use “Contact” on a listing in the Exchange to start one.</p>
          )}
          <ul>
            {conversations.map((conversation) => {
              const unread = conversation.unreadBy?.[me] ?? 0
              return (
                <li key={conversation.id}>
                  <button type="button" className={conversation.id === openId ? 'conversation is-open' : 'conversation'}
                    aria-current={conversation.id === openId ? 'true' : undefined} onClick={() => openConversation(conversation.id)}>
                    <span className="conversation-top">
                      <strong>{conversation.participantOrgs?.[otherUid(conversation, me)] ?? 'Organisation'}</strong>
                      <span className="conversation-time">{when(conversation.lastMessageAt)}</span>
                    </span>
                    <span className="conversation-item">{itemLabel(conversation.item)}</span>
                    <span className="conversation-last">
                      {conversation.lastMessage}
                      {unread > 0 && <span className="badge" aria-label={`${unread} unread`}>{unread}</span>}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </section>

        {open ? (
          <Thread key={open.id} conversation={open} me={me} myOrg={profile.orgName} onBack={() => openConversation(null)} />
        ) : (
          <section className="thread thread-empty" aria-hidden={conversations.length === 0}>
            <p className="empty">{openId && !loading ? 'That conversation isn’t available.' : 'Choose a conversation.'}</p>
          </section>
        )}
      </div>
    </main>
  )
}
