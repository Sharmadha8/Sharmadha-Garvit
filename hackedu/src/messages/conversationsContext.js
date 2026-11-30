// Live list of my conversations and my total unread count.
// ConversationsProvider fills it in; the header badge and Messages page read it.
import { createContext, useContext } from 'react'

export const ConversationsContext = createContext({ conversations: [], unreadTotal: 0, loading: false, error: null })

export function useConversations() {
  return useContext(ConversationsContext)
}
