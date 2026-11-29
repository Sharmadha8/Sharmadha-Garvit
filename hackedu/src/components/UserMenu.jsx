// Header account control. Signed out: a "Sign in" link. Signed in: an initials button
// that opens a small menu (Profile, Messages with unread badge, Sign out).
import { useEffect, useRef, useState } from 'react'
import { signOut } from 'firebase/auth'
import { LogIn } from 'lucide-react'
import { auth, firebaseReady } from '../firebase'
import { useAuth } from '../auth/authContext'
import { useConversations } from '../messages/conversationsContext'

function initialsOf(name) {
  const words = (name ?? '').trim().split(/\s+/).filter(Boolean)
  return (words.length > 1 ? words[0][0] + words.at(-1)[0] : words[0]?.slice(0, 2) ?? '?').toUpperCase()
}

export default function UserMenu() {
  const { user, profile, loading } = useAuth()
  const { unreadTotal: unread } = useConversations()
  const [open, setOpen] = useState(false)
  const wrap = useRef(null)

  // Close on outside click or Escape.
  useEffect(() => {
    if (!open) return
    const onClick = (event) => { if (!wrap.current?.contains(event.target)) setOpen(false) }
    const onKey = (event) => { if (event.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', onClick)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onClick)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  if (!firebaseReady || loading) return null
  if (!user) {
    return (
      <a className="text-btn" href="#/login" aria-label="Sign in">
        <LogIn size={16} strokeWidth={1.5} aria-hidden="true" className="header-btn-icon" />
        <span className="header-btn-text">Sign in</span>
      </a>
    )
  }

  const name = profile?.displayName || user.displayName || user.email
  const close = () => setOpen(false)

  return (
    <div className="user-menu" ref={wrap}>
      <button type="button" className="avatar-btn" aria-haspopup="true" aria-expanded={open}
        aria-label={`Account menu for ${name}${unread ? `, ${unread} unread messages` : ''}`} onClick={() => setOpen((value) => !value)}>
        {initialsOf(name)}
        {unread > 0 && <span className="badge-dot" aria-hidden="true">{unread > 9 ? '9+' : unread}</span>}
      </button>
      {open && (
        <div className="user-menu-panel">
          <p className="user-menu-name">{name}</p>
          {profile?.orgName && <p className="user-menu-org">{profile.orgName}</p>}
          <a href="#/profile" onClick={close}>Profile</a>
          <a href="#/messages" onClick={close}>
            Messages {unread > 0 && <span className="badge">{unread}</span>}
          </a>
          <button type="button" onClick={() => { close(); signOut(auth); window.location.hash = '#/' }}>Sign out</button>
        </div>
      )}
    </div>
  )
}
