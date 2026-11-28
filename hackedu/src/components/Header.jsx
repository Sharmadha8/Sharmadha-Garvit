// Top bar: wordmark on the left, two (placeholder) buttons on the right.
import { Globe, Search } from 'lucide-react'

export default function Header() {
  return (
    <header className="header">
      <a className="wordmark" href="#/">
        <Globe size={20} strokeWidth={1.5} aria-hidden="true" />
        EcoScope
      </a>

      <nav className="header-actions">
        {/* Placeholder: will open the data notes */}
        <button type="button" className="text-btn">
          About the data
        </button>
        {/* Placeholder: will open a country search */}
        <button type="button" className="outline-btn">
          <Search size={16} strokeWidth={1.5} aria-hidden="true" />
          Find a country
        </button>
      </nav>
    </header>
  )
}
