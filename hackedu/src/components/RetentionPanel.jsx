// Retention panel inside the report: the primary-to-secondary gap in detail.
import { Map as MapIcon } from 'lucide-react'
import { fmt } from '../ask/countryFacts'

export default function RetentionPanel({ country, onShowOnGlobe }) {
  const gap = country?.primary_minus_secondary_pts

  return (
    <div className="report-panel-body">
      {gap ? (
        <>
          <dl className="panel-figures">
            <div><dt>Primary net enrolment</dt><dd>{fmt.number(gap.primary)}%</dd></div>
            <div><dt>Secondary net enrolment</dt><dd>{fmt.number(gap.secondary)}%</dd></div>
            <div><dt>Gap</dt><dd>{fmt.number(gap.value)} pp</dd></div>
            <div><dt>Year</dt><dd className="mono">{gap.year}</dd></div>
          </dl>
          <p>
            In {gap.year}, {fmt.number(gap.primary)}% of primary-age children in {country.name} were enrolled in primary school
            and {fmt.number(gap.secondary)}% of secondary-age young people were enrolled in secondary school. The difference
            is {fmt.number(gap.value)} percentage points.
          </p>
          {gap.rank && <p className="report-rank">Rank {gap.rank} of {gap.of} reporting countries · largest gap first</p>}
          <p className="report-caveat">
            This compares two different age groups in the same year. It is not a dropout rate: measuring real dropout would
            need tracking the same students over time.
          </p>
        </>
      ) : (
        <p>No data. A gap needs primary and secondary enrolment rates for girls and boys from the same year.</p>
      )}
      <button type="button" className="panel-btn" onClick={onShowOnGlobe}>
        <MapIcon size={16} strokeWidth={1.5} aria-hidden="true" />
        Show on globe
      </button>
    </div>
  )
}
