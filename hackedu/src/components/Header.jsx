// The header opens search and explains where the data came from.
import { Globe, Search } from 'lucide-react'

export default function Header({ onSearch, onAbout }) {
  return (
    <header className="header">
      <a className="wordmark" href="#/">
        <Globe size={20} strokeWidth={1.5} aria-hidden="true" />
        EcoScope
      </a>

      <nav className="header-actions">
        <button type="button" className="text-btn" onClick={onAbout}>
          About the data
        </button>
        <button type="button" className="outline-btn" onClick={onSearch}>
          <Search size={16} strokeWidth={1.5} aria-hidden="true" />
          Find a country
        </button>
      </nav>
    </header>
  )
}
