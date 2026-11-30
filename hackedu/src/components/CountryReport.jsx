// Country report (#/country/CODE): a full-screen glass overlay over the blurred globe.
// Top: region, name, type and outlook badges, and one sentence from the data.
// Cards: enrolment, access, learning, gender, 2030 outlook; then trends, the AI action plan,
// and the Retention / Sustainability panels. Every figure shows its year.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowLeft, ChevronDown, GraduationCap, Leaf } from 'lucide-react'
import { formatValue, OUTLOOK_INFO } from '../config/layers'
import { getCountrySeries } from '../api/data'
import { summarySentence } from '../report/summary'
import { CountryTrends } from './AnalysisCharts'
import OutlookCard from './OutlookCard'
import ActionPlan from './ActionPlan'
import RetentionPanel from './RetentionPanel'
import SustainabilityPanel from './SustainabilityPanel'

// One figure: label, value, year (with an "Older data" tag before 2010) and an explanation.
// Ratios pass format={ratio} so 0.998 shows as "1.00", not "1".
const ratio = (value) => (value == null ? 'No data' : value.toFixed(2))

function Metric({ label, figure, unit, format, children }){
  return (
    <div className="report-metric">
      <div className="report-metric-label">
        <h4>{label}</h4>
        {figure && <span>{figure.year}{figure.isStale && <span className="stale-tag">Older data</span>}</span>}
      </div>
      <strong>{format ? format(figure?.value) : formatValue(figure?.value, unit)}</strong>
      {children}
    </div>
  )
}

function EnrolmentBar({ label, rate }){
  return (
    <div className="report-enrolment">
      <span>{label}</span>
      <div aria-hidden="true"><i style={{ width: Math.max(0, Math.min(100, rate)) + '%' }} /></div>
      <strong>{formatValue(rate, '%')}</strong>
    </div>
  )
}

export default function CountryReport({ code, country, shape, type, outlook, forecastError, onClose, onNavigate }){
  const dialog = useRef(null)
  const heading = useRef(null)
  const name = country?.name ?? shape?.__name ?? code
  const { gap, outOfSchool, noSchoolingPct, learningYears, girlsPerBoySecondary, girlsPerBoyTertiary } = country ?? {}
  const [panel, setPanel] = useState(null) // 'retention' | 'sustainability' | null
  const [series, setSeries] = useState({ data: null, error: false })

  // Open as a modal (focus moves to the heading) before paint, so charts inside measure a visible box.
  // Then load this country's yearly series.
  useLayoutEffect(() => {
    const element = dialog.current
    element.showModal()
    heading.current?.focus({ preventScroll: true })
    return () => element.close()
  }, [])
  useEffect(() => {
    let cancelled = false
    getCountrySeries(code)
      .then((data) => { if(!cancelled) {
        setSeries({ data, error: false })
      } })
      .catch(() => { if(!cancelled) {
        setSeries({ data: null, error: true })
      } })
    return () => { cancelled = true }
  }, [code])

  const togglePanel = (id) => setPanel((current) => (current === id ? null : id))
  const inputs = { country, name, type, outlook }

  return (
    <dialog className="country-report" ref={dialog} aria-labelledby="report-title"
      onCancel={(event) => { event.preventDefault(); onClose() }}
      onClick={(event) => { if(event.target === event.currentTarget) {
        onClose()
      } }}>
      <div className="report-content">
        <header className="report-header">
          <div>
            {shape?.__region && <p className="report-region">{shape.__region}</p>}
            <h2 id="report-title" ref={heading} tabIndex={-1}>{name}</h2>
            <div className="report-badges">
              {type
                ? <span className={`badge-pill is-type-${type.id}`} title={type.meaning}>{type.emoji} {type.label}</span>
                : <span className="badge-pill">Not enough data to classify</span>}
              {outlook
                ? <span className={`badge-pill is-${outlook.status}`}>{OUTLOOK_INFO[outlook.status].emoji} {OUTLOOK_INFO[outlook.status].label}</span>
                : <span className="badge-pill">2030 outlook: not enough data</span>}
            </div>
            {type && outlook && <p className="report-badge-note">Type compares the latest figures with other countries; the outlook follows the trend to 2030.</p>}
            <p className="report-summary">{summarySentence(country, name)}</p>
          </div>
          <button type="button" className="report-back" onClick={onClose}>
            <ArrowLeft size={16} aria-hidden="true" />
            Back to globe
          </button>
        </header>

        {!country && <p className="report-empty">These datasets have no education figures for {name}. Try a neighbouring country, or see “How we analyzed this” for the data gaps.</p>}

        <div className="report-grid">
          <section className="report-glass report-enrolment-card" aria-labelledby="report-enrolment-title">
            <h3 id="report-enrolment-title">Enrolment: primary vs secondary</h3>
            <Metric label="Drop from primary to secondary" figure={gap} unit=" points">
              {gap ? (
                <>
                  <div className="report-bars">
                    <EnrolmentBar label="Primary" rate={gap.primary} />
                    <EnrolmentBar label="Secondary" rate={gap.secondary} />
                  </div>
                  <p className="report-rank">Rank {gap.rank} of {gap.of} · largest first</p>
                  <p>Both bars are from {gap.year}, on the same 0–100% scale. This compares two age groups in the same year; true dropout would need tracking the same students over time.</p>
                </>
              ) : <p>No data. The drop needs primary and secondary enrolment from the same year.</p>}
            </Metric>
          </section>

          <section className="report-glass" aria-labelledby="report-access-title">
            <h3 id="report-access-title">Access to school</h3>
            <Metric label="Out of school" figure={outOfSchool} unit=" children">
              {outOfSchool && <p className="report-breakdown">{formatValue(outOfSchool.girls)} girls · {formatValue(outOfSchool.boys)} boys</p>}
              <p>Children and young people of primary and secondary school age who aren’t in school.</p>
            </Metric>
            <Metric label="No formal schooling" figure={noSchoolingPct} unit="%">
              <p>Share of the whole population that never went to school.</p>
            </Metric>
            <p className="report-caveat">These cover different groups: school-age children, and the whole population.</p>
          </section>

          <section className="report-glass" aria-labelledby="report-learning-title">
            <h3 id="report-learning-title">Learning</h3>
            <Metric label="Learning-adjusted years" figure={learningYears} unit=" years">
              {learningYears && <p className="report-rank">Rank {learningYears.rank} of {learningYears.of} · highest first</p>}
              <p>How many years of school children get, counting only what they actually learn. Fewer years means school is teaching less than it should.</p>
            </Metric>
          </section>

          <section className="report-glass" aria-labelledby="report-gender-title">
            <h3 id="report-gender-title">Gender</h3>
            <Metric label="Girls per boy in secondary" figure={girlsPerBoySecondary} format={ratio} />
            <Metric label="Women per man in university" figure={girlsPerBoyTertiary} format={ratio} />
            <p className="report-caveat">1 = equal. Below 1 = girls behind. Above 1 = boys behind.</p>
          </section>

          <OutlookCard outlook={outlook} series={series.data} forecastError={forecastError} />
        </div>

        <CountryTrends series={series.data} error={series.error} />
        <p className="report-note">Each figure shows its reporting year. Years can differ across measures.</p>

        {country && <ActionPlan code={code} inputs={inputs} onNavigate={onNavigate} />}

        {/* Two buttons, side by side (stacked on narrow screens). Each opens its panel below. */}
        <div className="report-actions">
          <button type="button" className={panel === 'retention' ? 'report-action is-open' : 'report-action'}
            aria-expanded={panel === 'retention'} aria-controls="panel-retention" onClick={() => togglePanel('retention')}>
            <GraduationCap size={18} strokeWidth={1.5} aria-hidden="true" />
            <span>Retention</span>
            <ChevronDown className="report-action-arrow" size={16} strokeWidth={1.5} aria-hidden="true" />
          </button>
          <button type="button" className={panel === 'sustainability' ? 'report-action is-open' : 'report-action'}
            aria-expanded={panel === 'sustainability'} aria-controls="panel-sustainability" onClick={() => togglePanel('sustainability')}>
            <Leaf size={18} strokeWidth={1.5} aria-hidden="true" />
            <span>Sustainability</span>
            <ChevronDown className="report-action-arrow" size={16} strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>

        {panel === 'retention' && (
          <section id="panel-retention" className="report-glass report-panel" aria-labelledby="panel-retention-title">
            <p className="panel-tag">Planning suggestion</p>
            <h3 id="panel-retention-title">Why students might leave school</h3>
            <RetentionPanel country={country} name={name} type={type} outlook={outlook} onNavigate={onNavigate} />
          </section>
        )}
        {panel === 'sustainability' && (
          <section id="panel-sustainability" className="report-glass report-panel" aria-labelledby="panel-sustainability-title">
            <p className="panel-tag">Planning suggestion</p>
            <h3 id="panel-sustainability-title">Reuse activities and supplies</h3>
            <SustainabilityPanel country={country} onNavigate={onNavigate} />
          </section>
        )}
      </div>
    </dialog>
  )
}
