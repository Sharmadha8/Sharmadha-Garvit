// "Biggest drops": the 10 largest primary→secondary drops, using only figures from 2010 or later
// (older figures are left out of this list so 1980s data doesn't top it). Click to open a country.
import { ChevronRight } from 'lucide-react'
import { countryLink } from '../useHashRoute'

const number = new Intl.NumberFormat('en', { maximumFractionDigits: 1 })

export default function BiggestDrops({ stats }) {
  const withGap = stats.filter((country) => country.gap)
  const recent = withGap.filter((country) => !country.gap.isStale).sort((a, b) => b.gap.value - a.gap.value)
  const hidden = withGap.length - recent.length

  return (
    <section className="explore-card biggest-drops" aria-labelledby="drops-title">
      <h2 id="drops-title">Biggest drops</h2>
      <p className="explore-card-note">Percentage points between primary and secondary enrolment, same year.</p>
      <ol>
        {recent.slice(0, 10).map((country) => (
          <li key={country.code}>
            <a href={countryLink(country.code)}>
              <span className="drop-name">{country.name}</span>
              <span className="drop-value">{number.format(country.gap.value)} pts</span>
              <span className="drop-year">{country.gap.year}</span>
              <ChevronRight size={16} strokeWidth={1.5} aria-hidden="true" />
            </a>
          </li>
        ))}
      </ol>
      <p className="explore-card-note">Figures from 2010 or later. {hidden} countries with only older figures are not listed.</p>
    </section>
  )
}
