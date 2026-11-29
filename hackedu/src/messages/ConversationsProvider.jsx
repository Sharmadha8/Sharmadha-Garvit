// Listens to the signed-in user's conversations (newest first) and adds up unread messages.
import { useEffect, useMemo, useState } from 'react'
import { collection, onSnapshot, query, where } from 'firebase/firestore'
import { db } from '../firebase'
import { useAuth } from '../auth/authContext'
import { ConversationsContext } from './conversationsContext'

export default function ConversationsProvider({ children }) {
  const { user, hasProfile } = useAuth()
  const uid = hasProfile ? user?.uid : null
  const [state, setState] = useState({ uid: null, conversations: [], error: null })

  useEffect(() => {
    if (!uid) return undefined
    // One array-contains filter (no composite index needed); newest first is sorted here.
    const q = query(collection(db, 'conversations'), where('participantUids', 'array-contains', uid))
    return onSnapshot(q,
      (snapshot) => setState({
        uid,
        conversations: snapshot.docs.map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (b.lastMessageAt?.seconds ?? Infinity) - (a.lastMessageAt?.seconds ?? Infinity)),
        error: null,
      }),
      (error) => setState({ uid, conversations: [], error }))
  }, [uid])

  const value = useMemo(() => {
    // Ignore a list that belongs to a previous user (e.g. right after signing out).
    const conversations = state.uid === uid ? state.conversations : []
    const unreadTotal = conversations.reduce((sum, conversation) => sum + (conversation.unreadBy?.[uid] ?? 0), 0)
    return { conversations, unreadTotal, loading: Boolean(uid) && state.uid !== uid, error: state.uid === uid ? state.error : null }
  }, [state, uid])

  return <ConversationsContext.Provider value={value}>{children}</ConversationsContext.Provider>
}
