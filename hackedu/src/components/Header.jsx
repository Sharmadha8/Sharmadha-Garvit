// Header: wordmark, the two views as tabs, then search and the data notes.
// On narrow screens the two action buttons shrink to icons (they keep aria-labels).
import { Globe, Info, Search } from 'lucide-react'
import { ROUTES } from '../useHashRoute'
import UserMenu from './UserMenu'

export default function Header({ route, onSearch, onAbout }) {
  return (
    <header className="header">
      <div className="header-left">
        <a className="wordmark" href={ROUTES.globe}>
          <Globe size={20} strokeWidth={1.5} aria-hidden="true" />
          EcoScope
        </a>

        <nav className="header-tabs" aria-label="Views">
          <a className={route === 'globe' ? 'header-tab is-active' : 'header-tab'} href={ROUTES.globe}
            aria-current={route === 'globe' ? 'page' : undefined}>
            Globe
          </a>
          <a className={route === 'exchange' ? 'header-tab is-active' : 'header-tab'} href={ROUTES.exchange}
            aria-current={route === 'exchange' ? 'page' : undefined}>
            Resource Exchange
          </a>
        </nav>
      </div>

      <div className="header-actions">
        <button type="button" className="outline-btn" onClick={onSearch} aria-label="Find a country">
          <Search size={16} strokeWidth={1.5} aria-hidden="true" />
          <span className="header-btn-text">Find a country</span>
        </button>
        <button type="button" className="text-btn" onClick={onAbout} aria-label="About the data">
          <Info size={16} strokeWidth={1.5} aria-hidden="true" className="header-btn-icon" />
          <span className="header-btn-text">About the data</span>
        </button>
        <UserMenu />
      </div>
    </header>
  )
}
