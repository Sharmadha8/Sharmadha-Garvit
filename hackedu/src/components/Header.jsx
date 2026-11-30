// Header: wordmark + tagline, the three views as tabs, search, data notes and the account menu.
// On narrow screens the tabs and buttons fold into a "Menu" panel.
import { useEffect, useState } from 'react'
import { Globe, Info, Menu, Search, X } from 'lucide-react'
import { ROUTES } from '../useHashRoute'
import UserMenu from './UserMenu'

const TABS = [
  { route: 'globe', label: 'Explore', href: ROUTES.globe },
  { route: 'tracker', label: 'Tracker', href: ROUTES.tracker },
  { route: 'exchange', label: 'Exchange', href: ROUTES.exchange },
]

export default function Header({ route, onSearch, onAbout }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const activeTab = route === 'country' ? 'globe' : route

  // Close the mobile menu after navigating or pressing Escape.
  useEffect(() => {
    if (!menuOpen) return undefined
    const onKey = (event) => { if (event.key === 'Escape') setMenuOpen(false) }
    const onHash = () => setMenuOpen(false)
    window.addEventListener('keydown', onKey)
    window.addEventListener('hashchange', onHash)
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('hashchange', onHash) }
  }, [menuOpen])

  const run = (action) => () => { setMenuOpen(false); action() }

  return (
    <header className="header">
      <div className="header-left">
        <a className="wordmark" href={ROUTES.globe}>
          <Globe size={20} strokeWidth={1.5} aria-hidden="true" />
          <span className="wordmark-text">
            EcoScope
            <span className="wordmark-tagline">Find where children drop out, and keep them in school.</span>
          </span>
        </a>
      </div>

      <div className={menuOpen ? 'header-nav is-open' : 'header-nav'} id="header-nav">
        <nav className="header-tabs" aria-label="Views">
          {TABS.map((tab) => (
            <a key={tab.route} className={activeTab === tab.route ? 'header-tab is-active' : 'header-tab'} href={tab.href}
              aria-current={activeTab === tab.route ? 'page' : undefined}>
              {tab.label}
            </a>
          ))}
        </nav>
        <div className="header-actions">
          <button type="button" className="outline-btn" onClick={run(onSearch)}>
            <Search size={16} strokeWidth={1.5} aria-hidden="true" />
            Find a country
          </button>
          <button type="button" className="text-btn" onClick={run(onAbout)}>
            <Info size={16} strokeWidth={1.5} aria-hidden="true" />
            About the data
          </button>
        </div>
      </div>

      <div className="header-right">
        <UserMenu />
        <button type="button" className="icon-btn header-menu-btn" aria-expanded={menuOpen} aria-controls="header-nav"
          aria-label={menuOpen ? 'Close menu' : 'Open menu'} onClick={() => setMenuOpen((open) => !open)}>
          {menuOpen ? <X size={20} strokeWidth={1.5} aria-hidden="true" /> : <Menu size={20} strokeWidth={1.5} aria-hidden="true" />}
        </button>
      </div>
    </header>
  )
}
