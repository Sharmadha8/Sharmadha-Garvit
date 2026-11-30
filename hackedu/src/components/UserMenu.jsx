// Header account control. Signed out: a "Sign in" link. Signed in: an initials button
// that opens a small menu (Profile, Sign out). Demo accounts show a "Demo data" badge.
import { useEffect, useRef, useState } from 'react'
import { signOut } from 'firebase/auth'
import { LogIn } from 'lucide-react'
import { auth, firebaseReady } from '../firebase'
import { useAuth } from '../auth/authContext'

function initialsOf(name){
  const words = (name ?? '').trim().split(/\s+/).filter(Boolean)
  return (words.length > 1 ? words[0][0] + words.at(-1)[0] : words[0]?.slice(0, 2) ?? '?').toUpperCase()
}

export default function UserMenu(){
  const { user, profile, isDemo, loading } = useAuth()
  const [open, setOpen] = useState(false)
  const wrap = useRef(null)

  // Close on outside click or Escape.
  useEffect(() => {
    if(!open) {
      return
    }
    const onClick = (event) => { if(!wrap.current?.contains(event.target)) {
      setOpen(false)
    } }
    const onKey = (event) => { if(event.key === 'Escape') {
      setOpen(false)
    } }
    document.addEventListener('mousedown', onClick)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onClick)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  if(!firebaseReady || loading) {
    return null
  }
  if(!user){
    return (
      <a className="text-btn" href="#/login" aria-label="Sign in">
        <LogIn size={16} strokeWidth={1.5} aria-hidden="true" className="header-btn-icon" />
        <span className="header-btn-text">Sign in</span>
      </a>
    )
  }

  const name = profile?.private?.displayName || user.displayName || user.email || 'Demo user'
  const close = () => setOpen(false)

  return (
    <div className="user-menu" ref={wrap}>
      {isDemo && <span className="demo-badge" title="You’re using a demo account with fictional data.">Demo data</span>}
      <button type="button" className="avatar-btn" aria-haspopup="true" aria-expanded={open}
        aria-label={`Account menu for ${name}`} onClick={() => setOpen((value) => !value)}>
        {initialsOf(name)}
      </button>
      {open && (
        <div className="user-menu-panel">
          <p className="user-menu-name">{name}</p>
          {profile?.orgName && <p className="user-menu-org">{profile.orgName}</p>}
          <a href="#/profile" onClick={close}>Profile</a>
          <button type="button" onClick={() => { close(); signOut(auth); window.location.hash = '#/' }}>
            {isDemo ? 'Sign out (ends the demo)' : 'Sign out'}
          </button>
        </div>
      )}
    </div>
  )
}
