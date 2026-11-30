// In-app messaging between two organisations about one listing.
// conversations/{id}: participants, last message, unread counts per user.
// conversations/{id}/messages/{id}: { senderUid, text, createdAt }.
// No emails or phone numbers are exchanged unless people type them in.
import {
  collection, doc, increment, onSnapshot, orderBy, query, runTransaction, serverTimestamp, updateDoc, writeBatch,
} from 'firebase/firestore'
import { db as appDb } from '../firebase.js'

export const MAX_MESSAGE_LENGTH = 1000
const preview = (text) => (text.length > 140 ? text.slice(0, 137) + '…' : text)

// One conversation per pair of users per listing, so contacting again reuses it.
export function conversationId(listingId, uidA, uidB) {
  return `${listingId}__${[uidA, uidB].sort().join('__')}`
}

// Open (or reuse) a conversation and send the first message, in one transaction.
//   listing: the other organisation's listing being contacted about
//   needId / spareId: the need and spare involved (lets the donor "Offer items" later)
export function startConversation({ me, myOrg, listing, needId, spareId, text, db = appDb }) {
  const other = listing.ownerUid
  const id = conversationId(listing.id, me, other)
  const convRef = doc(db, 'conversations', id)
  const clean = text.trim().slice(0, MAX_MESSAGE_LENGTH)

  return runTransaction(db, async (tx) => {
    const existing = await tx.get(convRef)
    if (existing.exists()) {
      tx.update(convRef, {
        lastMessage: preview(clean), lastMessageAt: serverTimestamp(), lastSenderUid: me,
        [`unreadBy.${other}`]: increment(1),
      })
    } else {
      tx.set(convRef, {
        participantUids: [me, other],
        participantOrgs: { [me]: myOrg, [other]: listing.ownerOrg },
        listingId: listing.id,
        needId, spareId,
        item: listing.item,
        lastMessage: preview(clean),
        lastMessageAt: serverTimestamp(),
        lastSenderUid: me,
        unreadBy: { [me]: 0, [other]: 1 },
        createdAt: serverTimestamp(),
      })
    }
    tx.set(doc(collection(convRef, 'messages')), { senderUid: me, text: clean, createdAt: serverTimestamp() })
    return id
  })
}

// Send a message in an existing conversation and bump the other person's unread count.
export async function sendMessage({ conversation, me, text, db = appDb }) {
  const other = conversation.participantUids.find((uid) => uid !== me)
  const convRef = doc(db, 'conversations', conversation.id)
  const clean = text.trim().slice(0, MAX_MESSAGE_LENGTH)
  const batch = writeBatch(db)
  batch.set(doc(collection(convRef, 'messages')), { senderUid: me, text: clean, createdAt: serverTimestamp() })
  batch.update(convRef, {
    lastMessage: preview(clean), lastMessageAt: serverTimestamp(), lastSenderUid: me,
    [`unreadBy.${other}`]: increment(1),
  })
  await batch.commit()
}

// Opening a thread clears my unread count for it.
export function markRead(conversation, me, db = appDb) {
  if (!conversation?.unreadBy?.[me]) return Promise.resolve()
  return updateDoc(doc(db, 'conversations', conversation.id), { [`unreadBy.${me}`]: 0 })
}

// Live messages of one conversation, oldest first.
export function listenToMessages(conversationIdValue, onChange, onError, db = appDb) {
  const q = query(collection(db, 'conversations', conversationIdValue, 'messages'), orderBy('createdAt', 'asc'))
  return onSnapshot(q, (snapshot) => onChange(snapshot.docs.map((d) => ({ id: d.id, ...d.data() }))), onError)
}
