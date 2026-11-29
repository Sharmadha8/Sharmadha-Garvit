import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ChevronDown, GraduationCap, Leaf } from 'lucide-react'
import { formatValue } from '../config/layers'
import { CountryTrends } from './AnalysisCharts'
import RetentionPanel from './RetentionPanel'
import SustainabilityPanel from './SustainabilityPanel'
import { summarySentence } from '../report/summary'

function Metric({ label, value, unit, year, children }) {
  return (
    <div className="report-metric">
      <div className="report-metric-label">
        <h4>{label}</h4>
        {year != null && <span>{year}</span>}
      </div>
      <strong>{formatValue(value, unit)}</strong>
      {children}
    </div>
  )
}

function EnrolmentBar({ label, rate }) {
  const width = Math.max(0, Math.min(100, rate))

  return (
    <div className="report-enrolment">
      <span>{label}</span>
      <div aria-hidden="true"><i style={{ width: width + '%' }} /></div>
      <strong>{formatValue(rate, '%')}</strong>
    </div>
  )
}

export default function CountryReport({ country, shape, code, onClose, onShowRetentionLayer, onFindResources }) {
  const dialog = useRef(null)
  const heading = useRef(null)
  const learning = country?.learning_adjusted_years
  const noSchooling = country?.no_formal_education_pct
  const gap = country?.primary_minus_secondary_pts
  const outOfSchool = country?.out_of_school
  const girls = country?.secondary_girls_per_boy
  // The gap stores the primary and secondary rates from its own year, so the bars always match it.
  const sameYear = gap?.value != null && gap.primary != null && gap.secondary != null
  const name = country?.name ?? shape?.__name ?? code
  // Which panel is open under the two buttons: 'retention', 'sustainability' or null.
  const [panel, setPanel] = useState(null)
  // The buttons are a disclosure: focus stays on the button that was pressed.
  const togglePanel = (id) => setPanel((current) => (current === id ? null : id))
  // A link inside one panel that opens the other ("Plan it in Sustainability") moves
  // focus to the new panel's heading, so keyboard and screen-reader users land there.
  const panelHeading = useRef(null)
  const focusPanelOnOpen = useRef(false)
  function switchToPanel(id) {
    focusPanelOnOpen.current = true
    setPanel(id)
  }
  useEffect(() => {
    if (!focusPanelOnOpen.current || !panel) return
    focusPanelOnOpen.current = false
    panelHeading.current?.focus()
  }, [panel])

  useEffect(() => {
    const element = dialog.current
    element.showModal()
    heading.current?.focus({ preventScroll: true })
    return () => element.close()
  }, [])

  return (
    <dialog className="country-report" ref={dialog} aria-labelledby="report-title"
      onCancel={(event) => { event.preventDefault(); onClose() }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <div className="report-content">
        <header className="report-header">
          <div>
            {shape?.__region && <p className="report-region">{shape.__region}</p>}
            <h2 id="report-title" ref={heading} tabIndex={-1}>{name}</h2>
            <p className="report-summary">{summarySentence(country, name)}</p>
          </div>
          <button type="button" className="report-back" onClick={onClose}>
            <ArrowLeft size={16} aria-hidden="true" />
            Back to globe
          </button>
        </header>

        <div className="report-grid">
          <section className="report-glass report-enrolment-card" aria-labelledby="report-enrolment-title">
            <h3 id="report-enrolment-title">Enrolment by school level</h3>
            <Metric label="Primary-to-secondary gap" value={gap?.value} unit=" pp" year={gap?.year}>
              {sameYear ? (
                <>
                  <div className="report-bars">
                    <EnrolmentBar label="Primary" rate={gap.primary} />
                    <EnrolmentBar label="Secondary" rate={gap.secondary} />
                  </div>
                  <p>The bars show the share enrolled at each level in {gap.year}, on the same 0–100% scale. The gap is the difference between those rates, in percentage points.</p>
                  {gap.rank && <p className="report-rank">Rank {gap.rank} of {gap.of} reporting countries · largest first</p>}
                  <p className="report-caveat">This compares two age groups in the same year. Measuring real dropout would need tracking the same students over time.</p>
                </>
              ) : <p>No data. A gap needs primary and secondary enrolment figures from the same year.</p>}
            </Metric>
          </section>

          <section className="report-glass" aria-labelledby="report-access-title">
            <h3 id="report-access-title">Access to school</h3>
            <Metric label="Out of school" value={outOfSchool?.total} year={outOfSchool?.year}>
              <p>School-age children and young people outside formal schooling.</p>
              {outOfSchool?.girls != null && outOfSchool?.boys != null && (
                <p className="report-breakdown">{formatValue(outOfSchool.girls)} girls · {formatValue(outOfSchool.boys)} boys</p>
              )}
            </Metric>
            <Metric label="No formal schooling" value={noSchooling?.value} unit="%" year={noSchooling?.year}>
              <p>Share of the whole population that received no formal education.</p>
            </Metric>
            <p className="report-caveat">These two measures cover different populations: school-age children and youth, and the whole population.</p>
          </section>

          <section className="report-glass" aria-labelledby="report-learning-title">
            <h3 id="report-learning-title">Learning and parity</h3>
            <Metric label="Learning-adjusted schooling" value={learning?.value} unit=" years" year={learning?.year}>
              <p>Estimated years of school, adjusted for how much students learned.</p>
              {learning?.rank && <p className="report-rank">Rank {learning.rank} of {learning.of} · highest first</p>}
            </Metric>
            <Metric label="Girls in secondary" value={girls?.value} year={girls?.year}>
              <p>A ratio of 1 means equal enrolment rates. Below 1 means girls enrol at a lower rate.</p>
            </Metric>
          </section>
        </div>

        <CountryTrends code={code} />

        {/* Two buttons, half width each (stacked on narrow screens). Each expands its panel below. */}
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
            <h3 id="panel-retention-title" ref={panelHeading} tabIndex={-1}>Why are kids leaving, and what can help?</h3>
            <RetentionPanel country={country} name={name} onFindItem={onFindResources}
              onOpenPanel={switchToPanel} onShowOnGlobe={onShowRetentionLayer} />
          </section>
        )}
        {panel === 'sustainability' && (
          <section id="panel-sustainability" className="report-glass report-panel" aria-labelledby="panel-sustainability-title">
            <p className="panel-tag">Planning suggestion</p>
            <h3 id="panel-sustainability-title" ref={panelHeading} tabIndex={-1}>Plan a reuse lesson and source materials.</h3>
            <SustainabilityPanel country={country} name={name} onFindResources={onFindResources} />
          </section>
        )}

        <p className="report-note">Each figure shows its reporting year. Years can differ across measures.</p>
      </div>
    </dialog>
  )
}
